import {
  hashPassword,
  randomHex,
  sha256Hex,
  signHmac,
  timingSafeEqualHex,
} from '../_lib/crypto';
import {
  CONTENT_KEYS,
  ROLE_RANKS,
  USER_ROLES,
  UserRole,
  classifyTrafficSource,
  detectDeviceCategory,
  extractReferrerDomain,
  hasPermission,
  isBotUserAgent,
  isSafeWebhookUrl,
  validateAnalyticsEvent,
  validateContentPayload,
  validateLeadInput,
  validateLeadUpdate,
  validateMediaInput,
} from '../_lib/validation';

export interface Env {
  DB: D1Database;
  SESSION_SECRET?: string;
  ADMIN_SALT?: string;
  ADMIN_HASH?: string;
  WEBHOOK_URL?: string;
}

interface SessionUser {
  id: number;
  username: string;
  display_name: string;
  email: string;
  role: UserRole;
  source: 'db' | 'env';
}

const SESSION_TTL_MS = 8 * 60 * 60 * 1000;
const RATE_WINDOW_MS = 15 * 60 * 1000;

const json = (
  data: unknown,
  status = 200,
  extraHeaders: Record<string, string> = {}
) =>
  Response.json(data, {
    status,
    headers: {
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      ...extraHeaders,
    },
  });

const getClientIp = (req: Request): string =>
  req.headers.get('CF-Connecting-IP') ||
  req.headers.get('X-Forwarded-For')?.split(',')[0]?.trim() ||
  'local';

function checkCsrf(req: Request, url: URL): boolean {
  const origin = req.headers.get('Origin');
  if (origin) {
    try {
      return new URL(origin).origin === url.origin;
    } catch {
      return false;
    }
  }
  return req.headers.get('X-Requested-With') === 'xuanthang-hub';
}

function makeCookie(value: string, maxAgeSec: number): string {
  return `xt_sid=${value}; HttpOnly; Secure; SameSite=Strict; Path=/api; Max-Age=${maxAgeSec}`;
}

function getCookieToken(req: Request): string {
  const raw = req.headers.get('Cookie') || '';
  const match = raw.match(/(?:^|;\s*)xt_sid=([a-f0-9]+)/);
  return match?.[1] || '';
}

const USERNAME_RE = /^[a-z0-9._@+-]{3,60}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function cleanupExpiredHits(env: Env, now: number): Promise<void> {
  await env.DB.prepare('DELETE FROM hits WHERE expires_at > 0 AND expires_at <= ?')
    .bind(now)
    .run()
    .catch(() => {});
}

async function isRateLimited(env: Env, key: string, max: number): Promise<boolean> {
  const now = Date.now();
  const nextExpiry = now + RATE_WINDOW_MS;
  await cleanupExpiredHits(env, now);
  const row = await env.DB.prepare(
    `INSERT INTO hits(k, n, expires_at) VALUES(?, 1, ?)
     ON CONFLICT(k) DO UPDATE SET
       n = CASE WHEN hits.expires_at <= ? THEN 1 ELSE hits.n + 1 END,
       expires_at = CASE WHEN hits.expires_at <= ? THEN excluded.expires_at ELSE hits.expires_at END
     RETURNING n`
  )
    .bind(key, nextExpiry, now, now)
    .first<{ n: number }>();
  return (row?.n ?? 0) > max;
}

async function getLockRemainingSec(env: Env, key: string, max: number): Promise<number> {
  const now = Date.now();
  await cleanupExpiredHits(env, now);
  const row = await env.DB.prepare('SELECT n, expires_at FROM hits WHERE k = ?')
    .bind(key)
    .first<{ n: number; expires_at: number }>();
  if (!row || row.n < max || row.expires_at <= now) return 0;
  return Math.max(1, Math.ceil((row.expires_at - now) / 1000));
}

async function recordFailedAttempt(env: Env, key: string, max: number): Promise<{ count: number; lockedSec: number }> {
  const now = Date.now();
  const nextExpiry = now + RATE_WINDOW_MS;
  await cleanupExpiredHits(env, now);
  const row = await env.DB.prepare(
    `INSERT INTO hits(k, n, expires_at) VALUES(?, 1, ?)
     ON CONFLICT(k) DO UPDATE SET
       n = CASE WHEN hits.expires_at <= ? THEN 1 ELSE hits.n + 1 END,
       expires_at = CASE
         WHEN hits.expires_at <= ? THEN excluded.expires_at
         WHEN hits.n + 1 >= ? THEN excluded.expires_at
         ELSE hits.expires_at
       END
     RETURNING n, expires_at`
  )
    .bind(key, nextExpiry, now, now, max)
    .first<{ n: number; expires_at: number }>();
  const count = row?.n ?? 1;
  const expiresAt = row?.expires_at ?? nextExpiry;
  const lockedSec = count >= max && expiresAt > now ? Math.max(1, Math.ceil((expiresAt - now) / 1000)) : 0;
  return { count, lockedSec };
}

async function clearRateLimit(env: Env, key: string): Promise<void> {
  await env.DB.prepare('DELETE FROM hits WHERE k = ?')
    .bind(key)
    .run()
    .catch(() => {});
}

async function logAudit(
  env: Env,
  user: SessionUser | null,
  action: string,
  target: string,
  detail: string,
  ip: string
): Promise<void> {
  await env.DB.prepare(
    'INSERT INTO audit_logs(user_id, username, action, target, detail, ip) VALUES(?, ?, ?, ?, ?, ?)'
  )
    .bind(
      user?.id && user.id > 0 ? user.id : null,
      user?.username || 'system',
      action.slice(0, 80),
      target.slice(0, 120),
      detail.slice(0, 500),
      ip.slice(0, 64)
    )
    .run()
    .catch(() => {});
}

async function getUserCount(env: Env): Promise<number> {
  // A failed D1 query must never be interpreted as an empty users table.
  // Let the API-level error handler fail closed instead of enabling first-run setup.
  const row = await env.DB.prepare('SELECT COUNT(*) AS c FROM users').first<{ c: number }>();

  if (!row || !Number.isSafeInteger(Number(row.c)) || Number(row.c) < 0) {
    throw new Error('Unable to determine the number of configured users.');
  }

  return Number(row.c);
}

async function getAuthMode(env: Env): Promise<'env' | 'db' | 'setup'> {
  const userCount = await getUserCount(env);
  if (userCount > 0) return 'db';
  if (env.ADMIN_HASH && env.ADMIN_SALT && env.SESSION_SECRET) return 'env';
  return 'setup';
}

async function getPrimarySuperAdminId(env: Env): Promise<number> {
  try {
    const row = await env.DB.prepare(
      "SELECT id FROM users WHERE role = 'super_admin' ORDER BY id ASC LIMIT 1"
    ).first<{ id: number }>();
    return row ? Number(row.id) : 0;
  } catch {
    return 0;
  }
}

async function verifySession(req: Request, env: Env): Promise<SessionUser | null> {
  // Check env-based fallback signed cookie (`s=<exp>.<sig>`)
  const rawCookie = req.headers.get('Cookie') || '';
  if (env.SESSION_SECRET) {
    const mEnv = rawCookie.match(/(?:^|;\s*)s=(\d+)\.([a-f0-9]+)/);
    if (mEnv && Number(mEnv[1]) > Date.now()) {
      const sig = await signHmac(mEnv[1], env.SESSION_SECRET);
      if (timingSafeEqualHex(mEnv[2], sig)) {
        return {
          id: 0,
          username: 'env-admin',
          display_name: 'Quản trị viên (Env)',
          email: '',
          role: 'super_admin',
          source: 'env',
        };
      }
    }
  }

  const token = getCookieToken(req);
  if (!token) return null;
  const tokenHash = await sha256Hex(token);
  const now = Date.now();
  await env.DB.prepare('DELETE FROM sessions WHERE expires_at < ?').bind(now).run().catch(() => {});
  const row = await env.DB.prepare(
    'SELECT u.id, u.username, u.display_name, u.email, u.role, u.active FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ?'
  )
    .bind(tokenHash, now)
    .first<{
      id: number;
      username: string;
      display_name: string;
      email: string;
      role: UserRole;
      active: number;
    }>();

  if (!row || !row.active) return null;
  return {
    id: row.id,
    username: row.username,
    display_name: row.display_name,
    email: row.email || row.username,
    role: row.role,
    source: 'db',
  };
}

async function createDbSession(
  env: Env,
  userId: number,
  ip: string,
  ua: string
): Promise<string> {
  const token = randomHex(32);
  const tokenHash = await sha256Hex(token);
  const expiresAt = Date.now() + SESSION_TTL_MS;
  await env.DB.prepare(
    'INSERT INTO sessions(token_hash, user_id, expires_at, ip, user_agent) VALUES(?, ?, ?, ?, ?)'
  )
    .bind(tokenHash, userId, expiresAt, ip.slice(0, 64), ua.slice(0, 200))
    .run();
  return token;
}

async function getAllContent(env: Env): Promise<Record<string, unknown>> {
  const placeholders = CONTENT_KEYS.map(() => '?').join(', ');
  const { results } = await env.DB.prepare(
    `SELECT k, v FROM content WHERE k IN (${placeholders})`
  )
    .bind(...CONTENT_KEYS)
    .all<{ k: string; v: string }>();
  const out: Record<string, unknown> = {};
  for (const row of results) {
    try {
      out[row.k] = JSON.parse(row.v);
    } catch {
      // ignore corrupted row
    }
  }
  return out;
}

function countMediaUsage(content: Record<string, unknown>, url: string): number {
  const blob = JSON.stringify(content);
  if (!url) return 0;
  return blob.split(url).length - 1;
}

function csvCell(v: unknown): string {
  const s = String(v ?? '').replace(/^[=+\-@\t\r]/, "'$&").replace(/"/g, '""');
  return `"${s}"`;
}

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const fmtDay = (d: Date): string => d.toISOString().slice(0, 10);
const addDays = (dayStr: string, delta: number): string => {
  const d = new Date(`${dayStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return fmtDay(d);
};
const diffDaysInclusive = (from: string, to: string): number => {
  const a = new Date(`${from}T00:00:00Z`).getTime();
  const b = new Date(`${to}T00:00:00Z`).getTime();
  return Math.max(1, Math.round((b - a) / 86400000) + 1);
};

function resolveDateRange(url: URL): { preset: string; from: string; to: string; prevFrom: string; prevTo: string; days: number } {
  const today = fmtDay(new Date());
  const preset = String(url.searchParams.get('range') || '30d');
  let from = addDays(today, -29);
  let to = today;

  if (preset === 'today') {
    from = today;
    to = today;
  } else if (preset === 'yesterday') {
    from = addDays(today, -1);
    to = from;
  } else if (preset === '7d') {
    from = addDays(today, -6);
    to = today;
  } else if (preset === '30d') {
    from = addDays(today, -29);
    to = today;
  } else if (preset === '90d') {
    from = addDays(today, -89);
    to = today;
  } else if (preset === 'this_month') {
    from = `${today.slice(0, 7)}-01`;
    to = today;
  } else if (preset === 'last_month') {
    const firstThis = new Date(`${today.slice(0, 7)}-01T00:00:00Z`);
    const lastPrev = new Date(firstThis.getTime() - 86400000);
    to = fmtDay(lastPrev);
    from = `${to.slice(0, 7)}-01`;
  } else if (preset === 'custom') {
    const cf = String(url.searchParams.get('from') || '');
    const ct = String(url.searchParams.get('to') || '');
    if (DAY_RE.test(cf) && DAY_RE.test(ct) && cf <= ct) {
      from = cf;
      to = ct;
    }
  }

  let days = diffDaysInclusive(from, to);
  if (days > 180) {
    from = addDays(to, -179);
    days = 180;
  }
  const prevTo = addDays(from, -1);
  const prevFrom = addDays(prevTo, -(days - 1));
  return { preset, from, to, prevFrom, prevTo, days };
}

function pctDelta(cur: number, prev: number): number | null {
  if (prev === 0) return cur === 0 ? 0 : null;
  return Math.round(((cur - prev) / prev) * 1000) / 10;
}

interface AnalyticsEventRow {
  event_type: string;
  path: string;
  label: string;
  referrer_domain: string;
  source: string;
  device: string;
  session_id: string;
  visitor_id: string;
  is_landing: number;
  day: string;
  created: string;
}

function summarizeEvents(rows: AnalyticsEventRow[], leadCount: number) {
  const pvRows = rows.filter((r) => r.event_type === 'pageview');
  const sessions = new Map<string, { views: number; source: string; device: string; lastPath: string; lastCreated: string }>();
  const visitors = new Set<string>();
  for (const r of pvRows) {
    visitors.add(r.visitor_id);
    const s = sessions.get(r.session_id) || { views: 0, source: r.source || 'direct', device: r.device || 'desktop', lastPath: r.path, lastCreated: r.created };
    s.views += 1;
    if (r.created >= s.lastCreated) {
      s.lastPath = r.path;
      s.lastCreated = r.created;
    }
    sessions.set(r.session_id, s);
  }
  const totalSessions = sessions.size;
  let bounced = 0;
  for (const s of sessions.values()) if (s.views === 1) bounced += 1;
  const pageviews = pvRows.length;
  const ctaClicks = rows.filter((r) => r.event_type === 'cta_click').length;
  const formStarts = rows.filter((r) => r.event_type === 'form_start').length;
  const formSubmits = rows.filter((r) => r.event_type === 'form_submit').length;
  return {
    pageviews,
    sessions: totalSessions,
    visitors: visitors.size,
    bounceRate: totalSessions ? Math.round((bounced / totalSessions) * 1000) / 10 : 0,
    avgViewsPerSession: totalSessions ? Math.round((pageviews / totalSessions) * 100) / 100 : 0,
    ctaClicks,
    formStarts,
    formSubmits,
    leads: leadCount,
    conversionRate: totalSessions ? Math.round((leadCount / totalSessions) * 1000) / 10 : 0,
    _sessions: sessions,
  };
}

function buildAnalyticsReport(
  range: { preset: string; from: string; to: string; prevFrom: string; prevTo: string; days: number },
  curEvents: AnalyticsEventRow[],
  prevEvents: AnalyticsEventRow[],
  curLeads: Array<{ status: string; pick: string; customer_type: string; created: string }>,
  prevLeadCount: number
) {
  const cur = summarizeEvents(curEvents, curLeads.length);
  const prev = summarizeEvents(prevEvents, prevLeadCount);

  const dayMap = new Map<string, { day: string; pageviews: number; sessions: Set<string>; visitors: Set<string>; leads: number; ctaClicks: number }>();
  for (let i = 0; i < range.days; i += 1) {
    const d = addDays(range.from, i);
    dayMap.set(d, { day: d, pageviews: 0, sessions: new Set(), visitors: new Set(), leads: 0, ctaClicks: 0 });
  }
  for (const r of curEvents) {
    const bucket = dayMap.get(r.day);
    if (!bucket) continue;
    if (r.event_type === 'pageview') {
      bucket.pageviews += 1;
      bucket.sessions.add(r.session_id);
      bucket.visitors.add(r.visitor_id);
    } else if (r.event_type === 'cta_click') {
      bucket.ctaClicks += 1;
    }
  }
  for (const l of curLeads) {
    const d = String(l.created || '').slice(0, 10);
    const bucket = dayMap.get(d);
    if (bucket) bucket.leads += 1;
  }
  const daily = [...dayMap.values()].map((b) => ({
    day: b.day,
    pageviews: b.pageviews,
    sessions: b.sessions.size,
    visitors: b.visitors.size,
    leads: b.leads,
    ctaClicks: b.ctaClicks,
  }));

  const countMap = (map: Map<string, number>, key: string) => {
    map.set(key, (map.get(key) || 0) + 1);
  };
  const sortTop = (map: Map<string, number>, limit = 10) =>
    [...map.entries()]
      .map(([key, count]) => ({ key, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, limit);

  const sourceMap = new Map<string, number>();
  const deviceMap = new Map<string, number>();
  const refDomainMap = new Map<string, number>();
  const exitMap = new Map<string, number>();
  for (const s of cur._sessions.values()) {
    countMap(sourceMap, s.source);
    countMap(deviceMap, s.device);
    countMap(exitMap, s.lastPath);
  }

  const pageMap = new Map<string, { views: number; sessions: Set<string> }>();
  const serviceMap = new Map<string, number>();
  const solutionMap = new Map<string, number>();
  const projectMap = new Map<string, number>();
  const postMap = new Map<string, number>();
  const ctaMap = new Map<string, number>();
  let planViews = 0;

  for (const r of curEvents) {
    if (r.event_type === 'pageview') {
      const p = pageMap.get(r.path) || { views: 0, sessions: new Set() };
      p.views += 1;
      p.sessions.add(r.session_id);
      pageMap.set(r.path, p);
      if (r.is_landing && r.referrer_domain) countMap(refDomainMap, r.referrer_domain);
    } else if (r.event_type === 'service_view') {
      countMap(serviceMap, r.label || r.path);
    } else if (r.event_type === 'solution_view') {
      countMap(solutionMap, r.label || r.path);
    } else if (r.event_type === 'project_view') {
      countMap(projectMap, r.label || r.path);
    } else if (r.event_type === 'post_view') {
      countMap(postMap, r.label || r.path);
    } else if (r.event_type === 'plan_view') {
      planViews += 1;
    } else if (r.event_type === 'cta_click') {
      countMap(ctaMap, r.label || r.path);
    }
  }

  const topPages = [...pageMap.entries()]
    .map(([p, v]) => {
      const exits = exitMap.get(p) || 0;
      return {
        path: p,
        views: v.views,
        sessions: v.sessions.size,
        exits,
        exitRate: v.sessions.size ? Math.round((exits / v.sessions.size) * 1000) / 10 : 0,
      };
    })
    .sort((a, b) => b.views - a.views)
    .slice(0, 12);

  const leadStatusMap = new Map<string, number>();
  const leadPickMap = new Map<string, number>();
  const leadTypeMap = new Map<string, number>();
  for (const l of curLeads) {
    countMap(leadStatusMap, l.status || 'Mới');
    countMap(leadPickMap, l.pick || 'Tư vấn chung');
    countMap(leadTypeMap, l.customer_type || 'Khác');
  }

  const { _sessions: _drop1, ...summary } = cur;
  const { _sessions: _drop2, ...prevSummary } = prev;

  return {
    range: { preset: range.preset, from: range.from, to: range.to, prevFrom: range.prevFrom, prevTo: range.prevTo, days: range.days },
    hasData: curEvents.length > 0 || curLeads.length > 0,
    summary: {
      ...summary,
      prev: prevSummary,
      trends: {
        pageviews: pctDelta(summary.pageviews, prevSummary.pageviews),
        sessions: pctDelta(summary.sessions, prevSummary.sessions),
        visitors: pctDelta(summary.visitors, prevSummary.visitors),
        leads: pctDelta(summary.leads, prevSummary.leads),
        ctaClicks: pctDelta(summary.ctaClicks, prevSummary.ctaClicks),
        conversionRate: pctDelta(summary.conversionRate, prevSummary.conversionRate),
      },
    },
    daily,
    sources: sortTop(sourceMap, 10),
    devices: sortTop(deviceMap, 5),
    referrers: sortTop(refDomainMap, 10),
    topPages,
    topServices: sortTop(serviceMap, 10),
    topSolutions: sortTop(solutionMap, 10),
    topProjects: sortTop(projectMap, 10),
    topPosts: sortTop(postMap, 10),
    topCtas: sortTop(ctaMap, 10),
    funnel: [
      { step: 'Phiên truy cập', count: summary.sessions },
      { step: 'Xem Dịch vụ / Bảng giá', count: [...serviceMap.values()].reduce((a, b) => a + b, 0) + planViews },
      { step: 'Nhấn CTA tư vấn', count: summary.ctaClicks },
      { step: 'Bắt đầu điền biểu mẫu', count: summary.formStarts },
      { step: 'Gửi yêu cầu thành công', count: summary.leads },
    ],
    leadBreakdown: {
      byStatus: sortTop(leadStatusMap, 12),
      byPick: sortTop(leadPickMap, 10),
      byCustomerType: sortTop(leadTypeMap, 8),
    },
  };
}

export async function handleApi(
  req: Request,
  env: Env,
  waitUntil: (promise: Promise<unknown>) => void
): Promise<Response> {
  try {
    const url = new URL(req.url);
    const path = url.pathname.replace(/^\/api\/?/, '').replace(/\/+$/, '');
    const isPost = req.method === 'POST';
    const ip = getClientIp(req);
    const ua = req.headers.get('User-Agent') || '';

    if (req.method !== 'GET' && req.method !== 'POST') {
      return json({ error: 'Phương thức không được hỗ trợ.' }, 405);
    }
    if (!env?.DB) {
      return json(
        { error: 'Chưa gắn kết cơ sở dữ liệu D1 (binding DB) cho Cloudflare Worker.' },
        503
      );
    }
    if (isPost && !checkCsrf(req, url)) {
      return json({ error: 'Nguồn yêu cầu không hợp lệ.' }, 403);
    }

  let body: Record<string, unknown> = {};
  if (isPost) {
    const raw = await req.text();
    if (raw.length > 2 * 1024 * 1024) {
      return json({ error: 'Dữ liệu gửi lên quá lớn.' }, 413);
    }
    if (raw.trim()) {
      try {
        const parsed = JSON.parse(raw);
        body = parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
      } catch {
        return json({ error: 'Dữ liệu JSON không hợp lệ.' }, 400);
      }
    }
  }

  // Public content endpoint
  if (path === 'content' && !isPost) {
    return json(await getAllContent(env));
  }

  // Public first-party privacy-safe analytics ingestion (separate from `hits` rate-limit table)
  if (path === 'analytics/event' && isPost) {
    if (isBotUserAgent(ua)) {
      return json({ ok: true, ignored: 'bot' });
    }
    if (await isRateLimited(env, `ana:${ip}`, 60)) {
      return json({ error: 'Quá nhiều sự kiện thống kê.' }, 429);
    }
    const checked = validateAnalyticsEvent(body);
    if (!checked.ok) return json({ error: checked.error }, 400);
    const d = checked.data;

    const day = fmtDay(new Date());
    const cutoffDay = addDays(day, -180);
    const refDomain = extractReferrerDomain(d.referrer, url.hostname);
    const source = classifyTrafficSource(refDomain);
    const device = detectDeviceCategory(ua);
    const dailySalt = `${env.SESSION_SECRET || 'xt-daily-salt'}:${day}`;
    const visitorId = (await sha256Hex(`${dailySalt}:${d.session_id}`)).slice(0, 32);

    const dup = await env.DB.prepare(
      "SELECT id FROM analytics_events WHERE session_id = ? AND event_type = ? AND path = ? AND label = ? AND created >= datetime('now', '-5 seconds') LIMIT 1"
    )
      .bind(d.session_id, d.event_type, d.path, d.label)
      .first<{ id: number }>()
      .catch(() => null);
    if (dup) return json({ ok: true, ignored: 'duplicate' });

    await env.DB.prepare(
      'INSERT INTO analytics_events(event_type, path, label, referrer_domain, source, device, session_id, visitor_id, is_landing, day) VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    )
      .bind(d.event_type, d.path, d.label, refDomain, source, device, d.session_id, visitorId, d.is_landing, day)
      .run();

    // Opportunistic 180-day retention cleanup
    if (Math.random() < 0.02) {
      waitUntil(
        env.DB.prepare('DELETE FROM analytics_events WHERE day < ?')
          .bind(cutoffDay)
          .run()
          .catch(() => {})
      );
    }
    return json({ ok: true });
  }

  // Public lead submission with rate-limit and 60s duplicate protection
  if (path === 'leads' && isPost) {
    if (await isRateLimited(env, `lead:${ip}`, 8)) {
      return json({ error: 'Bạn đã gửi nhiều lần. Vui lòng thử lại sau 15 phút.' }, 429);
    }
    const checked = validateLeadInput(body);
    if (!checked.ok) return json({ error: checked.error }, 400);
    const d = checked.data;

    const dup = await env.DB.prepare(
      "SELECT id FROM leads WHERE contact = ? AND pick = ? AND created >= datetime('now', '-60 seconds') LIMIT 1"
    )
      .bind(d.contact, d.pick)
      .first<{ id: number }>();
    if (dup) {
      return json({ error: 'Yêu cầu tương tự vừa được gửi. Vui lòng chờ ít phút.' }, 429);
    }

    const res = await env.DB.prepare(
      'INSERT INTO leads(name, contact, phone, zalo, email, customer_type, industry, pick, budget, timeline, note, consent) VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    )
      .bind(
        d.name,
        d.contact,
        d.phone,
        d.zalo,
        d.email,
        d.customer_type,
        d.industry,
        d.pick,
        d.budget,
        d.timeline,
        d.note,
        d.consent
      )
      .run();

    const newId = Number(res.meta?.last_row_id ?? 0);
    if (newId > 0) {
      await env.DB.prepare(
        'INSERT INTO lead_history(lead_id, actor, from_status, to_status, note) VALUES(?, ?, ?, ?, ?)'
      )
        .bind(newId, 'Khách truy cập', '', 'Mới', 'Gửi biểu mẫu tư vấn từ website')
        .run()
        .catch(() => {});
    }

    if (env.WEBHOOK_URL && isSafeWebhookUrl(env.WEBHOOK_URL)) {
      waitUntil(
        fetch(env.WEBHOOK_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: `Yêu cầu tư vấn mới: ${d.name} | ${d.contact} | ${d.pick || 'Tư vấn chung'}`,
          }),
          signal: AbortSignal.timeout(5000),
        }).catch(() => {})
      );
    }
    return json({ ok: true, id: newId });
  }

  // Auth status
  const mode = await getAuthMode(env);
  if (path === 'auth-status' && !isPost) {
    const rawUser = mode === 'setup' ? null : await verifySession(req, env);
    const primaryId = rawUser && rawUser.source === 'db' ? await getPrimarySuperAdminId(env) : 0;
    const user = rawUser
      ? {
          ...rawUser,
          isPrimarySuperAdmin:
            rawUser.source === 'env' || (rawUser.role === 'super_admin' && rawUser.id === primaryId),
        }
      : null;
    return json({
      configured: mode !== 'setup',
      authenticated: Boolean(user),
      mode,
      user,
    });
  }

  // Logout (revoke server-side session)
  if (path === 'logout' && isPost) {
    const token = getCookieToken(req);
    if (token) {
      await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?')
        .bind(await sha256Hex(token))
        .run()
        .catch(() => {});
    }
    return json({ ok: true }, 200, {
      'Set-Cookie': makeCookie('', 0),
    });
  }

  // One-time first-run super_admin setup (permanently disabled once any user exists or env secrets set)
  if (path === 'setup' && isPost) {
    if (mode !== 'setup') {
      return json({ error: 'Tài khoản quản trị đã được thiết lập.' }, 403);
    }
    if (await isRateLimited(env, `setup:${ip}`, 5)) {
      return json({ error: 'Thử lại sau 15 phút.' }, 429);
    }
    const rawUsername = String(body.username || 'admin').trim().toLowerCase();
    if (!USERNAME_RE.test(rawUsername)) {
      return json({ error: 'Tên đăng nhập gồm 3–60 ký tự chữ thường không dấu, số hoặc dấu . _ - @ +' }, 400);
    }
    const username = rawUsername;
    const rawEmail = String(body.email || '').trim().slice(0, 160);
    const email = rawEmail || username;
    if (email !== username && !EMAIL_RE.test(email)) {
      return json({ error: 'Địa chỉ email không hợp lệ.' }, 400);
    }
    const displayName = String(body.display_name || 'Quản trị viên').trim().slice(0, 80);
    const password = String(body.password || '');
    if (password.length < 10) return json({ error: 'Mật khẩu quản trị cần ít nhất 10 ký tự.' }, 400);

    const salt = randomHex(16);
    const hash = await hashPassword(password, salt);
    // Enforce one-time setup in the INSERT statement itself. SQLite/D1 serializes
    // writes, so concurrent setup requests cannot both pass this NOT EXISTS guard.
    const inserted = await env.DB.prepare(
      'INSERT INTO users(username, display_name, email, role, password_salt, password_hash, active, last_login) SELECT ?, ?, ?, ?, ?, ?, 1, CURRENT_TIMESTAMP WHERE NOT EXISTS (SELECT 1 FROM users)'
    )
      .bind(username, displayName, email, 'super_admin', salt, hash)
      .run();
    if ((inserted.meta?.changes ?? 0) === 0) {
      return json({ error: 'Tài khoản quản trị đã được thiết lập.' }, 403);
    }
    if ((inserted.meta?.changes ?? 0) !== 1) {
      throw new Error('Unexpected result while creating the first administrator.');
    }
    const userId = Number(inserted.meta?.last_row_id ?? 0);
    if (!Number.isSafeInteger(userId) || userId <= 0) {
      throw new Error('The first administrator was created without a valid user ID.');
    }
    await clearRateLimit(env, `setup:${ip}`);
    const token = await createDbSession(env, userId, ip, ua);
    await logAudit(
      env,
      { id: userId, username, display_name: displayName, email, role: 'super_admin', source: 'db' },
      'auth.setup',
      `user:${userId}`,
      'Khởi tạo tài khoản Super Admin đầu tiên',
      ip
    );
    return json({ ok: true }, 200, {
      'Set-Cookie': makeCookie(token, SESSION_TTL_MS / 1000),
    });
  }

  // Login (DB users first, env secrets fallback)
  if (path === 'login' && isPost) {
    if (mode === 'setup') {
      return json({ error: 'Chưa thiết lập tài khoản quản trị.' }, 503);
    }
    const loginLimitKey = `login:${ip}`;
    const lockedSec = await getLockRemainingSec(env, loginLimitKey, 6);
    if (lockedSec > 0) {
      const waitMin = Math.max(1, Math.ceil(lockedSec / 60));
      return json(
        { error: `Sai quá nhiều lần. Vui lòng thử lại sau ${waitMin} phút.` },
        429,
        { 'Retry-After': String(lockedSec) }
      );
    }
    const failLogin = async (msg: string): Promise<Response> => {
      const fail = await recordFailedAttempt(env, loginLimitKey, 6);
      if (fail.lockedSec > 0) {
        const waitMin = Math.max(1, Math.ceil(fail.lockedSec / 60));
        return json(
          { error: `Sai quá nhiều lần. Vui lòng thử lại sau ${waitMin} phút.` },
          429,
          { 'Retry-After': String(fail.lockedSec) }
        );
      }
      return json({ error: msg }, 401);
    };
    const username = String(body.username || '').trim().toLowerCase();
    const password = String(body.password || '');

    if (mode === 'db') {
      const user = username
        ? await env.DB.prepare(
            'SELECT id, username, display_name, email, role, password_salt, password_hash, active FROM users WHERE LOWER(TRIM(username)) = ?'
          )
            .bind(username)
            .first<{
              id: number;
              username: string;
              display_name: string;
              email: string;
              role: UserRole;
              password_salt: string;
              password_hash: string;
              active: number;
            }>()
        : await env.DB.prepare(
            'SELECT id, username, display_name, email, role, password_salt, password_hash, active FROM users ORDER BY id ASC LIMIT 1'
          ).first<{
            id: number;
            username: string;
            display_name: string;
            email: string;
            role: UserRole;
            password_salt: string;
            password_hash: string;
            active: number;
          }>();

      if (!user || !user.active) {
        return failLogin('Tài khoản hoặc mật khẩu không đúng.');
      }
      const candidate = await hashPassword(password, user.password_salt);
      if (!timingSafeEqualHex(candidate, user.password_hash)) {
        return failLogin('Tài khoản hoặc mật khẩu không đúng.');
      }
      await clearRateLimit(env, loginLimitKey);
      await env.DB.prepare('UPDATE users SET last_login = CURRENT_TIMESTAMP WHERE id = ?')
        .bind(user.id)
        .run();
      const token = await createDbSession(env, user.id, ip, ua);
      const effectiveEmail = user.email || user.username;
      await logAudit(
        env,
        { id: user.id, username: user.username, display_name: user.display_name, email: effectiveEmail, role: user.role, source: 'db' },
        'auth.login',
        `user:${user.id}`,
        'Đăng nhập quản trị thành công',
        ip
      );
      return json({ ok: true }, 200, {
        'Set-Cookie': makeCookie(token, SESSION_TTL_MS / 1000),
      });
    }

    // Env secret fallback
    if (env.ADMIN_HASH && env.ADMIN_SALT && env.SESSION_SECRET) {
      const candidate = await hashPassword(password, env.ADMIN_SALT);
      if (!timingSafeEqualHex(candidate, env.ADMIN_HASH)) {
        return failLogin('Mật khẩu không đúng.');
      }
      await clearRateLimit(env, loginLimitKey);
      const exp = String(Date.now() + SESSION_TTL_MS);
      const sig = await signHmac(exp, env.SESSION_SECRET);
      return json({ ok: true }, 200, {
        'Set-Cookie': `s=${exp}.${sig}; HttpOnly; Secure; SameSite=Strict; Path=/api; Max-Age=${SESSION_TTL_MS / 1000}`,
      });
    }
    return json({ error: 'Chưa cấu hình quản trị.' }, 503);
  }

  // Protected admin boundary
  const user = await verifySession(req, env);
  if (!user) return json({ error: 'Cần đăng nhập quản trị.' }, 401);

  const requirePerm = (perm: string): Response | null =>
    hasPermission(user.role, perm)
      ? null
      : json({ error: 'Bạn không có quyền thực hiện thao tác này.' }, 403);

  // Admin: System health
  if (path === 'admin/health' && !isPost) {
    const [leadRow, userRow, mediaRow, auditRow, anaRow] = await Promise.all([
      env.DB.prepare('SELECT COUNT(*) AS c FROM leads').first<{ c: number }>(),
      env.DB.prepare('SELECT COUNT(*) AS c FROM users').first<{ c: number }>(),
      env.DB.prepare('SELECT COUNT(*) AS c FROM media').first<{ c: number }>(),
      env.DB.prepare('SELECT COUNT(*) AS c FROM audit_logs').first<{ c: number }>(),
      env.DB.prepare('SELECT COUNT(*) AS c FROM analytics_events').first<{ c: number }>().catch(() => ({ c: 0 })),
    ]);
    return json({
      database: 'Cloudflare D1 (connected)',
      storageMode: 'persistent_d1',
      counts: {
        leads: Number(leadRow?.c ?? 0),
        users: Number(userRow?.c ?? 0),
        media: Number(mediaRow?.c ?? 0),
        auditLogs: Number(auditRow?.c ?? 0),
        analyticsEvents: Number(anaRow?.c ?? 0),
      },
      webhookConfigured: Boolean(env.WEBHOOK_URL && isSafeWebhookUrl(env.WEBHOOK_URL)),
    });
  }

  // Admin: Privacy-safe Analytics overview & report
  if (path === 'admin/analytics' && !isPost) {
    const denied = requirePerm('analytics');
    if (denied) return denied;
    const range = resolveDateRange(url);
    const [curEvRes, prevEvRes, curLeadsRes, prevLeadRow] = await Promise.all([
      env.DB.prepare(
        'SELECT event_type, path, label, referrer_domain, source, device, session_id, visitor_id, is_landing, day, created FROM analytics_events WHERE day >= ? AND day <= ? ORDER BY id ASC LIMIT 20000'
      )
        .bind(range.from, range.to)
        .all<AnalyticsEventRow>()
        .catch(() => ({ results: [] as AnalyticsEventRow[] })),
      env.DB.prepare(
        'SELECT event_type, path, label, referrer_domain, source, device, session_id, visitor_id, is_landing, day, created FROM analytics_events WHERE day >= ? AND day <= ? ORDER BY id ASC LIMIT 20000'
      )
        .bind(range.prevFrom, range.prevTo)
        .all<AnalyticsEventRow>()
        .catch(() => ({ results: [] as AnalyticsEventRow[] })),
      env.DB.prepare(
        'SELECT status, pick, customer_type, created FROM leads WHERE substr(created, 1, 10) >= ? AND substr(created, 1, 10) <= ?'
      )
        .bind(range.from, range.to)
        .all<{ status: string; pick: string; customer_type: string; created: string }>(),
      env.DB.prepare(
        'SELECT COUNT(*) AS c FROM leads WHERE substr(created, 1, 10) >= ? AND substr(created, 1, 10) <= ?'
      )
        .bind(range.prevFrom, range.prevTo)
        .first<{ c: number }>(),
    ]);
    return json(
      buildAnalyticsReport(range, curEvRes.results, prevEvRes.results, curLeadsRes.results, Number(prevLeadRow?.c ?? 0))
    );
  }

  // Admin: Analytics CSV export
  if (path === 'admin/analytics/csv' && !isPost) {
    const denied = requirePerm('analytics');
    if (denied) return denied;
    const range = resolveDateRange(url);
    const { results } = await env.DB.prepare(
      'SELECT day, event_type, path, label, source, referrer_domain, device, created FROM analytics_events WHERE day >= ? AND day <= ? ORDER BY id DESC LIMIT 10000'
    )
      .bind(range.from, range.to)
      .all<Record<string, unknown>>()
      .catch(() => ({ results: [] as Record<string, unknown>[] }));
    const rows = results.map((r) =>
      [r.day, r.event_type, r.path, r.label, r.source, r.referrer_domain, r.device, r.created].map(csvCell).join(',')
    );
    return new Response(
      '\uFEFFday,event_type,path,label,source,referrer_domain,device,created\n' + rows.join('\n'),
      {
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="analytics-${range.from}-to-${range.to}.csv"`,
          'Cache-Control': 'no-store',
          'X-Content-Type-Options': 'nosniff',
        },
      }
    );
  }

  // Admin: Leads list
  if (path === 'admin/leads' && !isPost) {
    const denied = requirePerm('leads');
    if (denied) return denied;
    const { results } = await env.DB.prepare(
      'SELECT id, name, contact, phone, zalo, email, customer_type, industry, pick, budget, timeline, note, status, memo, assigned_to, created, updated FROM leads ORDER BY id DESC LIMIT 500'
    ).all();
    return json(results);
  }

  // Admin: Lead detail with notes & history
  if (path.startsWith('admin/lead/') && !isPost) {
    const denied = requirePerm('leads');
    if (denied) return denied;
    const id = Number(path.slice('admin/lead/'.length));
    if (!Number.isInteger(id) || id <= 0) return json({ error: 'Mã yêu cầu không hợp lệ.' }, 400);
    const [lead, notesRes, histRes] = await Promise.all([
      env.DB.prepare('SELECT * FROM leads WHERE id = ?').bind(id).first(),
      env.DB.prepare('SELECT id, author, content, created FROM lead_notes WHERE lead_id = ? ORDER BY id DESC').bind(id).all(),
      env.DB.prepare('SELECT id, actor, from_status, to_status, note, created FROM lead_history WHERE lead_id = ? ORDER BY id DESC').bind(id).all(),
    ]);
    if (!lead) return json({ error: 'Không tìm thấy yêu cầu.' }, 404);
    return json({ lead, notes: notesRes.results, history: histRes.results });
  }

  // Admin: Update lead
  if (path === 'admin/lead' && isPost) {
    const denied = requirePerm('leads');
    if (denied) return denied;
    const checked = validateLeadUpdate(body);
    if (!checked.ok) return json({ error: checked.error }, 400);
    const { id, status, memo, assigned_to } = checked.data;
    const prev = await env.DB.prepare('SELECT status FROM leads WHERE id = ?')
      .bind(id)
      .first<{ status: string }>();
    if (!prev) return json({ error: 'Không tìm thấy yêu cầu.' }, 404);
    await env.DB.prepare(
      'UPDATE leads SET status = ?, memo = ?, assigned_to = ?, updated = CURRENT_TIMESTAMP WHERE id = ?'
    )
      .bind(status, memo, assigned_to, id)
      .run();
    if (prev.status !== status) {
      await env.DB.prepare(
        'INSERT INTO lead_history(lead_id, actor, from_status, to_status, note) VALUES(?, ?, ?, ?, ?)'
      )
        .bind(id, user.display_name, prev.status, status, memo)
        .run();
    }
    await logAudit(env, user, 'lead.update', `lead:${id}`, `${prev.status} -> ${status}`, ip);
    return json({ ok: true });
  }

  // Admin: Add lead note
  if (path === 'admin/lead/note' && isPost) {
    const denied = requirePerm('leads');
    if (denied) return denied;
    const leadId = Number(body.lead_id);
    const content = String(body.content || '').trim().slice(0, 1500);
    if (!Number.isInteger(leadId) || leadId <= 0 || !content) {
      return json({ error: 'Vui lòng nhập nội dung ghi chú.' }, 400);
    }
    await env.DB.prepare(
      'INSERT INTO lead_notes(lead_id, user_id, author, content) VALUES(?, ?, ?, ?)'
    )
      .bind(leadId, user.id > 0 ? user.id : null, user.display_name, content)
      .run();
    await logAudit(env, user, 'lead.note', `lead:${leadId}`, content.slice(0, 120), ip);
    return json({ ok: true });
  }

  // Admin: Delete lead
  if (path === 'admin/lead/delete' && isPost) {
    const denied = requirePerm('leads_delete');
    if (denied) return denied;
    const id = Number(body.id);
    if (!Number.isInteger(id) || id <= 0) return json({ error: 'Mã yêu cầu không hợp lệ.' }, 400);
    await env.DB.prepare('DELETE FROM leads WHERE id = ?').bind(id).run();
    await logAudit(env, user, 'lead.delete', `lead:${id}`, 'Xóa yêu cầu tư vấn', ip);
    return json({ ok: true });
  }

  // Admin: Export CSV
  if (path === 'admin/csv' && !isPost) {
    const denied = requirePerm('leads');
    if (denied) return denied;
    const { results } = await env.DB.prepare(
      'SELECT id, name, contact, phone, zalo, email, customer_type, industry, pick, budget, timeline, note, status, assigned_to, memo, created FROM leads ORDER BY id DESC'
    ).all<Record<string, unknown>>();
    const rows = results.map((r) =>
      [
        r.id, r.name, r.contact, r.phone, r.zalo, r.email, r.customer_type,
        r.industry, r.pick, r.budget, r.timeline, r.note, r.status,
        r.assigned_to, r.memo, r.created,
      ]
        .map(csvCell)
        .join(',')
    );
    return new Response(
      '\uFEFFid,name,contact,phone,zalo,email,customer_type,industry,pick,budget,timeline,note,status,assigned_to,memo,created\n' +
        rows.join('\n'),
      {
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': 'attachment; filename="leads-xuanthang.csv"',
          'Cache-Control': 'no-store',
          'X-Content-Type-Options': 'nosniff',
        },
      }
    );
  }

  // Admin: Save CMS content
  if (path === 'admin/content' && isPost) {
    const denied = requirePerm('content');
    if (denied) return denied;
    const checked = validateContentPayload(body.key, body.value);
    if (!checked.ok) return json({ error: checked.error }, 400);
    await env.DB.prepare(
      'INSERT INTO content(k, v, updated) VALUES(?, ?, CURRENT_TIMESTAMP) ON CONFLICT(k) DO UPDATE SET v = excluded.v, updated = CURRENT_TIMESTAMP'
    )
      .bind(checked.key, JSON.stringify(checked.value))
      .run();
    await logAudit(env, user, 'content.save', checked.key, 'Cập nhật nội dung CMS', ip);
    return json({ ok: true, value: checked.value });
  }

  // Admin: Media Library
  if (path === 'admin/media' && !isPost) {
    const denied = requirePerm('media');
    if (denied) return denied;
    const [mediaRes, content] = await Promise.all([
      env.DB.prepare('SELECT id, url, name, category, alt, mime, size, created_by, created FROM media ORDER BY id DESC').all<{
        id: number; url: string; name: string; category: string; alt: string; mime: string; size: number; created_by: string; created: string;
      }>(),
      getAllContent(env),
    ]);
    return json(
      mediaRes.results.map((m) => ({
        ...m,
        usageCount: countMediaUsage(content, m.url),
      }))
    );
  }

  if (path === 'admin/media' && isPost) {
    const denied = requirePerm('media');
    if (denied) return denied;
    const checked = validateMediaInput(body);
    if (!checked.ok) return json({ error: checked.error }, 400);
    const d = checked.data;
    await env.DB.prepare(
      'INSERT INTO media(url, name, category, alt, mime, created_by) VALUES(?, ?, ?, ?, ?, ?) ON CONFLICT(url) DO UPDATE SET name = excluded.name, category = excluded.category, alt = excluded.alt'
    )
      .bind(d.url, d.name, d.category, d.alt, d.mime, user.username)
      .run();
    await logAudit(env, user, 'media.save', d.url, d.name, ip);
    return json({ ok: true });
  }

  if (path === 'admin/media/delete' && isPost) {
    const denied = requirePerm('media');
    if (denied) return denied;
    const id = Number(body.id);
    const row = await env.DB.prepare('SELECT id, url FROM media WHERE id = ?')
      .bind(id)
      .first<{ id: number; url: string }>();
    if (!row) return json({ error: 'Không tìm thấy ảnh.' }, 404);
    const content = await getAllContent(env);
    if (countMediaUsage(content, row.url) > 0) {
      return json({ error: 'Ảnh đang được sử dụng trong nội dung. Hãy gỡ liên kết trước khi xóa.' }, 409);
    }
    await env.DB.prepare('DELETE FROM media WHERE id = ?').bind(id).run();
    await logAudit(env, user, 'media.delete', row.url, 'Xóa khỏi thư viện media', ip);
    return json({ ok: true });
  }

  // Admin: Self profile update & password change
  if (path === 'admin/profile' && isPost) {
    if (user.source === 'env') {
      return json(
        {
          error:
            'Tài khoản cấu hình qua biến môi trường (Env) chỉ có thể đổi mật khẩu trực tiếp trong phần Environment Variables.',
        },
        400
      );
    }
    const row = await env.DB.prepare(
      'SELECT id, username, display_name, email, role, password_salt, password_hash, active FROM users WHERE id = ?'
    )
      .bind(user.id)
      .first<{
        id: number;
        username: string;
        display_name: string;
        email: string;
        role: UserRole;
        password_salt: string;
        password_hash: string;
        active: number;
      }>();
    if (!row || !row.active) return json({ error: 'Không tìm thấy tài khoản.' }, 404);
    const oldUsername = String(row.username || '').trim().toLowerCase();
    const nextUsername =
      body.username !== undefined ? String(body.username || '').trim().toLowerCase() : oldUsername;
    if (!USERNAME_RE.test(nextUsername)) {
      return json(
        { error: 'Tên đăng nhập gồm 3–60 ký tự chữ thường không dấu, số hoặc dấu . _ - @ +' },
        400
      );
    }
    if (nextUsername !== oldUsername) {
      const dup = await env.DB.prepare(
        'SELECT id FROM users WHERE LOWER(TRIM(username)) = ? AND id != ?'
      )
        .bind(nextUsername, row.id)
        .first<{ id: number }>();
      if (dup) return json({ error: 'Tên đăng nhập này đã được sử dụng.' }, 409);
    }
    const displayName = String(body.display_name || '').trim().slice(0, 80);
    const oldEmail = String(row.email || '').trim();
    const rawEmail = body.email !== undefined ? String(body.email || '').trim().slice(0, 160) : oldEmail;
    let email = rawEmail || nextUsername;
    if (
      oldEmail.toLowerCase() === oldUsername &&
      rawEmail.toLowerCase() === oldEmail.toLowerCase() &&
      nextUsername !== oldUsername
    ) {
      email = nextUsername;
    }
    if (email.toLowerCase() !== nextUsername && !EMAIL_RE.test(email)) {
      return json({ error: 'Địa chỉ email không hợp lệ.' }, 400);
    }
    const currentPassword = String(body.current_password || '');
    const newPassword = String(body.new_password || '');
    const nextDisplayName = displayName || nextUsername;
    if (newPassword) {
      if (!currentPassword) {
        return json({ error: 'Vui lòng nhập mật khẩu hiện tại để đổi mật khẩu mới.' }, 400);
      }
      const candidate = await hashPassword(currentPassword, row.password_salt);
      if (!timingSafeEqualHex(candidate, row.password_hash)) {
        return json({ error: 'Mật khẩu hiện tại không đúng.' }, 403);
      }
      if (newPassword.length < 10) {
        return json({ error: 'Mật khẩu mới cần ít nhất 10 ký tự.' }, 400);
      }
      const salt = randomHex(16);
      const hash = await hashPassword(newPassword, salt);
      await env.DB.prepare(
        'UPDATE users SET username = ?, display_name = ?, email = ?, password_salt = ?, password_hash = ?, updated = CURRENT_TIMESTAMP WHERE id = ?'
      )
        .bind(nextUsername, nextDisplayName, email, salt, hash, row.id)
        .run();
    } else {
      await env.DB.prepare(
        'UPDATE users SET username = ?, display_name = ?, email = ?, updated = CURRENT_TIMESTAMP WHERE id = ?'
      )
        .bind(nextUsername, nextDisplayName, email, row.id)
        .run();
    }
    const primaryId = await getPrimarySuperAdminId(env);
    await logAudit(
      env,
      { ...user, username: nextUsername, display_name: nextDisplayName, email },
      'user.profile_update',
      `user:${row.id}`,
      newPassword ? 'Cập nhật hồ sơ và đổi mật khẩu' : 'Cập nhật hồ sơ cá nhân',
      ip
    );
    return json({
      ok: true,
      user: {
        id: row.id,
        username: nextUsername,
        display_name: nextDisplayName,
        email,
        role: row.role,
        source: 'db',
        isPrimarySuperAdmin: row.role === 'super_admin' && row.id === primaryId,
      },
    });
  }

  // Admin: Users & RBAC (hierarchy: primary super_admin > super_admin > admin > content_manager/sales)
  const getActorRank = (primaryId: number): number =>
    user.source === 'env' || (user.role === 'super_admin' && user.id === primaryId)
      ? 4
      : ROLE_RANKS[user.role] || 0;

  if (path === 'admin/users' && !isPost) {
    const denied = requirePerm('users');
    if (denied) return denied;
    const primaryId = await getPrimarySuperAdminId(env);
    const { results } = await env.DB.prepare(
      'SELECT id, username, display_name, email, role, active, last_login, created FROM users ORDER BY id ASC'
    ).all<{ id: number; username: string; email: string; role: string }>();
    return json(
      results.map((u) => ({
        ...u,
        email: u.email || u.username,
        isPrimarySuperAdmin: u.role === 'super_admin' && Number(u.id) === primaryId,
      }))
    );
  }

  if (path === 'admin/users' && isPost) {
    const denied = requirePerm('users');
    if (denied) return denied;
    const primaryId = await getPrimarySuperAdminId(env);
    const actorRank = getActorRank(primaryId);
    const id = Number(body.id || 0);
    const rawUsername = String(body.username || '').trim().toLowerCase();
    const displayName = String(body.display_name || '').trim().slice(0, 80);
    const rawEmail = String(body.email || '').trim().slice(0, 160);
    const roleRaw = String(body.role || 'content_manager');
    const role: UserRole = (USER_ROLES as readonly string[]).includes(roleRaw)
      ? (roleRaw as UserRole)
      : 'content_manager';
    const requestedRank = ROLE_RANKS[role] || 0;
    const active = body.active === false || body.active === 0 ? 0 : 1;
    const password = String(body.password || '');

    if (id > 0) {
      const target = await env.DB.prepare('SELECT id, username, role FROM users WHERE id = ?')
        .bind(id)
        .first<{ id: number; username: string; role: UserRole }>();
      if (!target) return json({ error: 'Không tìm thấy tài khoản.' }, 404);
      const isPrimaryTarget = target.role === 'super_admin' && Number(target.id) === primaryId;
      const targetRank = isPrimaryTarget ? 4 : ROLE_RANKS[target.role] || 0;

      if (isPrimaryTarget) {
        if (user.id !== Number(target.id)) {
          return json(
            { error: 'Tài khoản quản trị cao nhất được bảo vệ, không thể chỉnh sửa hoặc khóa.' },
            403
          );
        }
        if (!active || role !== 'super_admin') {
          return json(
            { error: 'Tài khoản quản trị cao nhất được bảo vệ, không thể khóa hoặc hạ quyền.' },
            403
          );
        }
      }
      if (targetRank > actorRank) {
        return json({ error: 'Bạn không có quyền thao tác với tài khoản cấp cao hơn.' }, 403);
      }
      if (requestedRank > actorRank) {
        return json({ error: 'Bạn không thể gán vai trò cao hơn quyền hiện tại.' }, 403);
      }
      if (id === user.id && (!active || role !== target.role)) {
        return json({ error: 'Không thể tự khóa hoặc thay đổi vai trò tài khoản đang đăng nhập.' }, 400);
      }
      if (password && password.length < 10) {
        return json({ error: 'Mật khẩu mới cần ít nhất 10 ký tự.' }, 400);
      }
      const email = rawEmail || target.username;
      if (email.toLowerCase() !== target.username.toLowerCase() && !EMAIL_RE.test(email)) {
        return json({ error: 'Địa chỉ email không hợp lệ.' }, 400);
      }
      if (password) {
        const salt = randomHex(16);
        const hash = await hashPassword(password, salt);
        await env.DB.prepare(
          'UPDATE users SET display_name = ?, email = ?, role = ?, active = ?, password_salt = ?, password_hash = ?, updated = CURRENT_TIMESTAMP WHERE id = ?'
        )
          .bind(displayName || target.username, email, role, active, salt, hash, id)
          .run();
        if (id !== user.id) {
          await env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(id).run();
        }
      } else {
        await env.DB.prepare(
          'UPDATE users SET display_name = ?, email = ?, role = ?, active = ?, updated = CURRENT_TIMESTAMP WHERE id = ?'
        )
          .bind(displayName || target.username, email, role, active, id)
          .run();
      }
      if (!active) {
        await env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(id).run();
      }
      await logAudit(
        env,
        user,
        password ? 'user.password_reset' : 'user.update',
        `user:${id}`,
        password ? `Đặt lại mật khẩu (role=${role}, active=${active})` : `role=${role}, active=${active}`,
        ip
      );
      return json({ ok: true });
    }

    if (requestedRank > actorRank) {
      return json(
        { error: 'Bạn chỉ có thể tạo tài khoản có quyền ngang bằng hoặc thấp hơn quyền hiện tại.' },
        403
      );
    }
    if (!USERNAME_RE.test(rawUsername) || password.length < 10) {
      return json(
        { error: 'Tên đăng nhập gồm 3–60 ký tự hợp lệ (chữ thường, số, . _ - @ +) và mật khẩu ≥ 10 ký tự.' },
        400
      );
    }
    const dup = await env.DB.prepare('SELECT id FROM users WHERE LOWER(TRIM(username)) = ?')
      .bind(rawUsername)
      .first<{ id: number }>();
    if (dup) return json({ error: 'Tên đăng nhập đã tồn tại.' }, 409);
    const email = rawEmail || rawUsername;
    if (email.toLowerCase() !== rawUsername && !EMAIL_RE.test(email)) {
      return json({ error: 'Địa chỉ email không hợp lệ.' }, 400);
    }
    const salt = randomHex(16);
    const hash = await hashPassword(password, salt);
    await env.DB.prepare(
      'INSERT INTO users(username, display_name, email, role, password_salt, password_hash, active) VALUES(?, ?, ?, ?, ?, ?, 1)'
    )
      .bind(rawUsername, displayName || rawUsername, email, role, salt, hash)
      .run();
    await logAudit(env, user, 'user.create', rawUsername, `role=${role}`, ip);
    return json({ ok: true });
  }

  if (path === 'admin/users/revoke' && isPost) {
    const denied = requirePerm('users');
    if (denied) return denied;
    const id = Number(body.id);
    if (!Number.isInteger(id) || id <= 0) return json({ error: 'Mã tài khoản không hợp lệ.' }, 400);
    const primaryId = await getPrimarySuperAdminId(env);
    const actorRank = getActorRank(primaryId);
    if (id === primaryId) {
      return json(
        { error: 'Tài khoản quản trị cao nhất được bảo vệ, không thể thu hồi phiên.' },
        403
      );
    }
    const target = await env.DB.prepare('SELECT id, role FROM users WHERE id = ?')
      .bind(id)
      .first<{ id: number; role: UserRole }>();
    if (!target) return json({ error: 'Không tìm thấy tài khoản.' }, 404);
    if ((ROLE_RANKS[target.role] || 0) > actorRank) {
      return json({ error: 'Bạn không có quyền thu hồi phiên của tài khoản cấp cao hơn.' }, 403);
    }
    await env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(id).run();
    await logAudit(env, user, 'user.revoke_sessions', `user:${id}`, 'Thu hồi toàn bộ phiên đăng nhập', ip);
    return json({ ok: true });
  }

  // Admin: Audit Logs
  if (path === 'admin/audit' && !isPost) {
    const denied = requirePerm('audit');
    if (denied) return denied;
    const { results } = await env.DB.prepare(
      'SELECT id, username, action, target, detail, ip, created FROM audit_logs ORDER BY id DESC LIMIT 150'
    ).all();
    return json(results);
  }

  // Admin: Safe Backup (excludes passwords, salts, and session tokens)
  if (path === 'admin/backup' && !isPost) {
    const denied = requirePerm('backup');
    if (denied) return denied;
    const [content, leadsRes, notesRes, histRes, mediaRes] = await Promise.all([
      getAllContent(env),
      env.DB.prepare('SELECT * FROM leads ORDER BY id ASC').all(),
      env.DB.prepare('SELECT * FROM lead_notes ORDER BY id ASC').all(),
      env.DB.prepare('SELECT * FROM lead_history ORDER BY id ASC').all(),
      env.DB.prepare('SELECT id, url, name, category, alt, mime, created_by, created FROM media ORDER BY id ASC').all(),
    ]);
    await logAudit(env, user, 'system.backup', 'full-json', 'Xuất bản sao lưu JSON', ip);
    return new Response(
      JSON.stringify(
        {
          exportedAt: new Date().toISOString(),
          version: 2,
          content,
          leads: leadsRes.results,
          lead_notes: notesRes.results,
          lead_history: histRes.results,
          media: mediaRes.results,
        },
        null,
        2
      ),
      {
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Content-Disposition': 'attachment; filename="xuanthang-hub-backup.json"',
          'Cache-Control': 'no-store',
          'X-Content-Type-Options': 'nosniff',
        },
      }
    );
  }

  // Admin: Safe Restore (CMS content only, requires explicit confirmation)
  if (path === 'admin/restore' && isPost) {
    const denied = requirePerm('restore');
    if (denied) return denied;
    if (body.confirm !== true || !body.content || typeof body.content !== 'object') {
      return json({ error: 'Cần xác nhận khôi phục và dữ liệu content hợp lệ.' }, 400);
    }
    const entries = Object.entries(body.content as Record<string, unknown>);
    const restoredKeys: string[] = [];
    for (const [k, v] of entries) {
      const checked = validateContentPayload(k, v);
      if (!checked.ok) return json({ error: `Lỗi ở mục ${k}: ${checked.error}` }, 400);
      await env.DB.prepare(
        'INSERT INTO content(k, v, updated) VALUES(?, ?, CURRENT_TIMESTAMP) ON CONFLICT(k) DO UPDATE SET v = excluded.v, updated = CURRENT_TIMESTAMP'
      )
        .bind(checked.key, JSON.stringify(checked.value))
        .run();
      restoredKeys.push(checked.key);
    }
    await logAudit(env, user, 'system.restore', 'content', `Khôi phục: ${restoredKeys.join(', ')}`, ip);
    return json({ ok: true, restoredKeys });
  }

    return json({ error: 'Không tìm thấy API.' }, 404);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err || '');
    if (/no such table/i.test(msg)) {
      return json(
        { error: 'Cơ sở dữ liệu D1 chưa khởi tạo đủ bảng. Vui lòng chạy migration schema.' },
        503
      );
    }
    return json(
      { error: 'Máy chủ API đang gặp sự cố tạm thời. Vui lòng thử lại sau.' },
      500
    );
  }
}

export const onRequest: PagesFunction<Env> = ({ request, env, waitUntil }) =>
  handleApi(request, env, (promise) => waitUntil(promise));
