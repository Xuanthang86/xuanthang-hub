import express from 'express';
import { createHash, createHmac, pbkdf2Sync, randomBytes, timingSafeEqual } from 'node:crypto';
import { createGzip } from 'node:zlib';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  CONTENT_KEYS,
  ROLE_RANKS,
  USER_ROLES,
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
} from './public/js/shared.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const SESSION_TTL_MS = 8 * 60 * 60 * 1000;
const RATE_WINDOW_MS = 15 * 60 * 1000;

// In-memory store simulating Cloudflare D1 for local/preview execution ONLY (resets on restart)
const contentStore = new Map();
const hitsStore = new Map();
const leadsStore = [];
const leadNotesStore = [];
const leadHistoryStore = [];
const mediaStore = [
  { id: 1, url: '/assets/tflora.jpg', name: 'T Flora – Hoa tươi minh họa', category: 'Dự án', alt: 'T Flora', mime: 'image/jpeg', size: 0, created_by: 'system', created: '2026-12-24 00:00:00' },
  { id: 2, url: '/assets/dadexplore.jpg', name: 'DAD Explore – Du lịch minh họa', category: 'Dự án', alt: 'DAD Explore', mime: 'image/jpeg', size: 0, created_by: 'system', created: '2026-12-24 00:00:00' },
  { id: 3, url: '/assets/autopost.jpg', name: 'Autopost – Marketing minh họa', category: 'Dự án', alt: 'Autopost', mime: 'image/jpeg', size: 0, created_by: 'system', created: '2026-12-24 00:00:00' },
  { id: 4, url: '/assets/webdulich.jpg', name: 'Wanderer’s Journeys minh họa', category: 'Dự án', alt: 'Wanderer’s Journeys', mime: 'image/jpeg', size: 0, created_by: 'system', created: '2026-12-24 00:00:00' },
  { id: 5, url: '/assets/solutions/retail-store.jpg', name: 'Giải pháp cửa hàng bán lẻ', category: 'Giải pháp', alt: 'Website cho cửa hàng bán lẻ', mime: 'image/jpeg', size: 0, created_by: 'system', created: '2026-12-24 00:00:00' },
  { id: 6, url: '/assets/solutions/corporate-web.jpg', name: 'Giải pháp website doanh nghiệp', category: 'Giải pháp', alt: 'Website cho doanh nghiệp', mime: 'image/jpeg', size: 0, created_by: 'system', created: '2026-12-24 00:00:00' },
  { id: 7, url: '/assets/solutions/service-booking.jpg', name: 'Giải pháp website dịch vụ', category: 'Giải pháp', alt: 'Website dịch vụ', mime: 'image/jpeg', size: 0, created_by: 'system', created: '2026-12-24 00:00:00' },
  { id: 8, url: '/assets/solutions/crm-dashboard.jpg', name: 'Giải pháp CMS / CRM nội bộ', category: 'Giải pháp', alt: 'Hệ thống quản lý nội bộ CMS CRM', mime: 'image/jpeg', size: 0, created_by: 'system', created: '2026-12-24 00:00:00' },
  { id: 9, url: '/assets/solutions/custom-digital.jpg', name: 'Giải pháp số theo yêu cầu', category: 'Giải pháp', alt: 'Giải pháp số theo yêu cầu', mime: 'image/jpeg', size: 0, created_by: 'system', created: '2026-12-24 00:00:00' },
  { id: 10, url: '/assets/blog/web-foundation.jpg', name: 'Bài viết nền tảng website', category: 'Kiến thức', alt: 'Nền tảng chức năng website', mime: 'image/jpeg', size: 0, created_by: 'system', created: '2026-12-24 00:00:00' },
];
const usersStore = [];
const sessionsStore = new Map(); // tokenHash -> { userId, expiresAt, ip, ua, created }
const auditStore = [];
const analyticsEventsStore = [];
let seq = { lead: 1, note: 1, hist: 1, media: 11, user: 1, audit: 1, analytics: 1 };

const nowStr = () => new Date().toISOString().replace('T', ' ').slice(0, 19);
const sha256Hex = (data) => createHash('sha256').update(data).digest('hex');
const signHmac = (data, secret) => createHmac('sha256', secret).update(data).digest('hex');
const hashPassword = (pw, salt) => pbkdf2Sync(pw, salt, 100000, 32, 'sha256').toString('hex');

function safeEqualHex(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || !a.length || a.length !== b.length) return false;
  try {
    return timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
  } catch {
    return false;
  }
}

function logAudit(user, action, target, detail, ip) {
  auditStore.unshift({
    id: seq.audit++,
    user_id: user?.id || null,
    username: user?.username || 'system',
    action: String(action).slice(0, 80),
    target: String(target).slice(0, 120),
    detail: String(detail).slice(0, 500),
    ip: String(ip).slice(0, 64),
    created: nowStr(),
  });
  if (auditStore.length > 300) auditStore.length = 300;
}

const USERNAME_RE = /^[a-z0-9._@+-]{3,60}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function cleanupExpiredHits(now) {
  for (const [k, entry] of hitsStore.entries()) {
    if (entry.expiresAt <= now) hitsStore.delete(k);
  }
}

function isRateLimited(key, max) {
  const now = Date.now();
  cleanupExpiredHits(now);
  const current = hitsStore.get(key);
  if (!current || current.expiresAt <= now) {
    hitsStore.set(key, { n: 1, expiresAt: now + RATE_WINDOW_MS });
    return 1 > max;
  }
  current.n += 1;
  hitsStore.set(key, current);
  return current.n > max;
}

function getLockRemainingSec(key, max) {
  const now = Date.now();
  cleanupExpiredHits(now);
  const current = hitsStore.get(key);
  if (!current || current.n < max || current.expiresAt <= now) return 0;
  return Math.max(1, Math.ceil((current.expiresAt - now) / 1000));
}

function recordFailedAttempt(key, max) {
  const now = Date.now();
  cleanupExpiredHits(now);
  const existing = hitsStore.get(key);
  const next =
    !existing || existing.expiresAt <= now
      ? { n: 1, expiresAt: now + RATE_WINDOW_MS }
      : { n: existing.n + 1, expiresAt: existing.n + 1 >= max ? now + RATE_WINDOW_MS : existing.expiresAt };
  hitsStore.set(key, next);
  const lockedSec = next.n >= max && next.expiresAt > now ? Math.max(1, Math.ceil((next.expiresAt - now) / 1000)) : 0;
  return { count: next.n, lockedSec };
}

function clearRateLimit(key) {
  hitsStore.delete(key);
}

function getClientIp(req) {
  const fwd = req.headers['cf-connecting-ip'] || req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) return fwd.split(',')[0].trim();
  return req.socket?.remoteAddress || 'local';
}

function checkCsrf(req) {
  const origin = req.headers.origin;
  if (origin) {
    try {
      const originHost = new URL(origin).host;
      const reqHost = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
      return Boolean(reqHost && originHost === reqHost);
    } catch {
      return false;
    }
  }
  return req.headers['x-requested-with'] === 'xuanthang-hub';
}

function getAuthMode() {
  if (usersStore.length > 0) return 'db';
  if (process.env.ADMIN_HASH && process.env.ADMIN_SALT && process.env.SESSION_SECRET) return 'env';
  return 'setup';
}

function getPrimarySuperAdminId() {
  const supers = usersStore.filter((u) => u.role === 'super_admin').sort((a, b) => a.id - b.id);
  return supers.length ? supers[0].id : 0;
}

function setCookie(req, res, name, value, maxAgeSec) {
  const isHttps = req.headers['x-forwarded-proto'] === 'https' || req.secure;
  const attrs = isHttps
    ? `HttpOnly; Secure; SameSite=None; Partitioned; Path=/api; Max-Age=${maxAgeSec}`
    : `HttpOnly; SameSite=Lax; Path=/api; Max-Age=${maxAgeSec}`;
  res.setHeader('Set-Cookie', `${name}=${value}; ${attrs}`);
}

function getCookie(req, name) {
  const raw = req.headers.cookie || '';
  const m = raw.match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`));
  return m ? m[1] : '';
}

function verifySession(req) {
  const envCookie = getCookie(req, 's');
  if (envCookie && process.env.SESSION_SECRET) {
    const m = envCookie.match(/^(\d+)\.([a-f0-9]+)$/);
    if (m && Number(m[1]) > Date.now() && safeEqualHex(m[2], signHmac(m[1], process.env.SESSION_SECRET))) {
      return { id: 0, username: 'env-admin', display_name: 'Quản trị viên (Env)', email: '', role: 'super_admin', source: 'env' };
    }
  }
  const token = getCookie(req, 'xt_sid');
  if (!token) return null;
  const hash = sha256Hex(token);
  const sess = sessionsStore.get(hash);
  if (!sess || sess.expiresAt < Date.now()) {
    sessionsStore.delete(hash);
    return null;
  }
  const user = usersStore.find((u) => u.id === sess.userId);
  if (!user || !user.active) return null;
  return { id: user.id, username: user.username, display_name: user.display_name, email: user.email || user.username, role: user.role, source: 'db' };
}

function createDbSession(userId, ip, ua) {
  const token = randomBytes(32).toString('hex');
  sessionsStore.set(sha256Hex(token), {
    userId,
    expiresAt: Date.now() + SESSION_TTL_MS,
    ip,
    ua: String(ua || '').slice(0, 200),
    created: nowStr(),
  });
  return token;
}

function getAllContent() {
  const out = {};
  for (const k of CONTENT_KEYS) {
    if (contentStore.has(k)) out[k] = contentStore.get(k);
  }
  return out;
}

const countMediaUsage = (url) => {
  const blob = JSON.stringify(getAllContent());
  return url ? blob.split(url).length - 1 : 0;
};

const csvCell = (v) =>
  `"${String(v ?? '').replace(/^[=+\-@\t\r]/, "'$&").replace(/"/g, '""')}"`;

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const fmtDay = (d) => d.toISOString().slice(0, 10);
const addDays = (dayStr, delta) => {
  const d = new Date(`${dayStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return fmtDay(d);
};
const diffDaysInclusive = (from, to) =>
  Math.max(1, Math.round((new Date(`${to}T00:00:00Z`).getTime() - new Date(`${from}T00:00:00Z`).getTime()) / 86400000) + 1);

function resolveDateRange(query) {
  const today = fmtDay(new Date());
  const preset = String(query?.range || '30d');
  let from = addDays(today, -29);
  let to = today;
  if (preset === 'today') { from = today; to = today; }
  else if (preset === 'yesterday') { from = addDays(today, -1); to = from; }
  else if (preset === '7d') { from = addDays(today, -6); to = today; }
  else if (preset === '30d') { from = addDays(today, -29); to = today; }
  else if (preset === '90d') { from = addDays(today, -89); to = today; }
  else if (preset === 'this_month') { from = `${today.slice(0, 7)}-01`; to = today; }
  else if (preset === 'last_month') {
    const firstThis = new Date(`${today.slice(0, 7)}-01T00:00:00Z`);
    to = fmtDay(new Date(firstThis.getTime() - 86400000));
    from = `${to.slice(0, 7)}-01`;
  } else if (preset === 'custom') {
    const cf = String(query?.from || '');
    const ct = String(query?.to || '');
    if (DAY_RE.test(cf) && DAY_RE.test(ct) && cf <= ct) { from = cf; to = ct; }
  }
  let days = diffDaysInclusive(from, to);
  if (days > 180) { from = addDays(to, -179); days = 180; }
  const prevTo = addDays(from, -1);
  const prevFrom = addDays(prevTo, -(days - 1));
  return { preset, from, to, prevFrom, prevTo, days };
}

const pctDelta = (cur, prev) => (prev === 0 ? (cur === 0 ? 0 : null) : Math.round(((cur - prev) / prev) * 1000) / 10);

function summarizeEvents(rows, leadCount) {
  const pvRows = rows.filter((r) => r.event_type === 'pageview');
  const sessions = new Map();
  const visitors = new Set();
  for (const r of pvRows) {
    visitors.add(r.visitor_id);
    const s = sessions.get(r.session_id) || { views: 0, source: r.source || 'direct', device: r.device || 'desktop', lastPath: r.path, lastCreated: r.created };
    s.views += 1;
    if (r.created >= s.lastCreated) { s.lastPath = r.path; s.lastCreated = r.created; }
    sessions.set(r.session_id, s);
  }
  const totalSessions = sessions.size;
  let bounced = 0;
  for (const s of sessions.values()) if (s.views === 1) bounced += 1;
  const pageviews = pvRows.length;
  return {
    pageviews,
    sessions: totalSessions,
    visitors: visitors.size,
    bounceRate: totalSessions ? Math.round((bounced / totalSessions) * 1000) / 10 : 0,
    avgViewsPerSession: totalSessions ? Math.round((pageviews / totalSessions) * 100) / 100 : 0,
    ctaClicks: rows.filter((r) => r.event_type === 'cta_click').length,
    formStarts: rows.filter((r) => r.event_type === 'form_start').length,
    formSubmits: rows.filter((r) => r.event_type === 'form_submit').length,
    leads: leadCount,
    conversionRate: totalSessions ? Math.round((leadCount / totalSessions) * 1000) / 10 : 0,
    _sessions: sessions,
  };
}

function buildAnalyticsReport(range, curEvents, prevEvents, curLeads, prevLeadCount) {
  const cur = summarizeEvents(curEvents, curLeads.length);
  const prev = summarizeEvents(prevEvents, prevLeadCount);
  const dayMap = new Map();
  for (let i = 0; i < range.days; i += 1) {
    const d = addDays(range.from, i);
    dayMap.set(d, { day: d, pageviews: 0, sessions: new Set(), visitors: new Set(), leads: 0, ctaClicks: 0 });
  }
  for (const r of curEvents) {
    const b = dayMap.get(r.day);
    if (!b) continue;
    if (r.event_type === 'pageview') { b.pageviews += 1; b.sessions.add(r.session_id); b.visitors.add(r.visitor_id); }
    else if (r.event_type === 'cta_click') b.ctaClicks += 1;
  }
  for (const l of curLeads) {
    const b = dayMap.get(String(l.created || '').slice(0, 10));
    if (b) b.leads += 1;
  }
  const inc = (m, k) => m.set(k, (m.get(k) || 0) + 1);
  const top = (m, limit = 10) => [...m.entries()].map(([key, count]) => ({ key, count })).sort((a, b) => b.count - a.count).slice(0, limit);
  const sourceMap = new Map(), deviceMap = new Map(), refMap = new Map(), exitMap = new Map();
  for (const s of cur._sessions.values()) { inc(sourceMap, s.source); inc(deviceMap, s.device); inc(exitMap, s.lastPath); }
  const pageMap = new Map(), serviceMap = new Map(), solutionMap = new Map(), projectMap = new Map(), postMap = new Map(), ctaMap = new Map();
  let planViews = 0;
  for (const r of curEvents) {
    if (r.event_type === 'pageview') {
      const p = pageMap.get(r.path) || { views: 0, sessions: new Set() };
      p.views += 1; p.sessions.add(r.session_id); pageMap.set(r.path, p);
      if (r.is_landing && r.referrer_domain) inc(refMap, r.referrer_domain);
    } else if (r.event_type === 'service_view') inc(serviceMap, r.label || r.path);
    else if (r.event_type === 'solution_view') inc(solutionMap, r.label || r.path);
    else if (r.event_type === 'project_view') inc(projectMap, r.label || r.path);
    else if (r.event_type === 'post_view') inc(postMap, r.label || r.path);
    else if (r.event_type === 'plan_view') planViews += 1;
    else if (r.event_type === 'cta_click') inc(ctaMap, r.label || r.path);
  }
  const leadStatusMap = new Map(), leadPickMap = new Map(), leadTypeMap = new Map();
  for (const l of curLeads) { inc(leadStatusMap, l.status || 'Mới'); inc(leadPickMap, l.pick || 'Tư vấn chung'); inc(leadTypeMap, l.customer_type || 'Khác'); }
  const { _sessions: _d1, ...summary } = cur;
  const { _sessions: _d2, ...prevSummary } = prev;
  return {
    range,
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
    daily: [...dayMap.values()].map((b) => ({ day: b.day, pageviews: b.pageviews, sessions: b.sessions.size, visitors: b.visitors.size, leads: b.leads, ctaClicks: b.ctaClicks })),
    sources: top(sourceMap, 10),
    devices: top(deviceMap, 5),
    referrers: top(refMap, 10),
    topPages: [...pageMap.entries()].map(([p, v]) => {
      const exits = exitMap.get(p) || 0;
      return { path: p, views: v.views, sessions: v.sessions.size, exits, exitRate: v.sessions.size ? Math.round((exits / v.sessions.size) * 1000) / 10 : 0 };
    }).sort((a, b) => b.views - a.views).slice(0, 12),
    topServices: top(serviceMap, 10),
    topSolutions: top(solutionMap, 10),
    topProjects: top(projectMap, 10),
    topPosts: top(postMap, 10),
    topCtas: top(ctaMap, 10),
    funnel: [
      { step: 'Phiên truy cập', count: summary.sessions },
      { step: 'Xem Dịch vụ / Bảng giá', count: [...serviceMap.values()].reduce((a, b) => a + b, 0) + planViews },
      { step: 'Nhấn CTA tư vấn', count: summary.ctaClicks },
      { step: 'Bắt đầu điền biểu mẫu', count: summary.formStarts },
      { step: 'Gửi yêu cầu thành công', count: summary.leads },
    ],
    leadBreakdown: { byStatus: top(leadStatusMap, 12), byPick: top(leadPickMap, 10), byCustomerType: top(leadTypeMap, 8) },
  };
}

const app = express();
app.set('trust proxy', 1);

const COMPRESSIBLE_RE = /^(?:text\/|application\/(?:json|javascript|xml|ld\+json)|image\/svg\+xml)/i;

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');

  const acceptEncoding = String(req.headers['accept-encoding'] || '');
  if (!acceptEncoding.includes('gzip') || req.method === 'HEAD') return next();

  let gzip = null;
  let decided = false;
  const origWriteHead = res.writeHead.bind(res);
  const origWrite = res.write.bind(res);
  const origEnd = res.end.bind(res);

  const ensureDecision = () => {
    if (decided) return Boolean(gzip);
    decided = true;
    const sc = res.statusCode;
    const ct = String(res.getHeader('Content-Type') || '');
    const ce = res.getHeader('Content-Encoding');
    const cl = Number(res.getHeader('Content-Length') || 0);
    if (sc === 204 || sc === 304 || ce || !COMPRESSIBLE_RE.test(ct) || (cl > 0 && cl < 1024)) {
      return false;
    }
    res.setHeader('Content-Encoding', 'gzip');
    res.setHeader('Vary', 'Accept-Encoding');
    res.removeHeader('Content-Length');
    gzip = createGzip({ level: 6 });
    gzip.on('data', (chunk) => {
      if (!origWrite(chunk)) {
        gzip.pause();
        res.once('drain', () => gzip && gzip.resume());
      }
    });
    gzip.on('end', () => origEnd());
    gzip.on('drain', () => res.emit('drain'));
    gzip.on('error', () => {
      try { res.destroy(); } catch {}
    });
    res.once('close', () => {
      if (gzip && !gzip.destroyed) gzip.destroy();
    });
    return true;
  };

  res.writeHead = (statusCode, ...args) => {
    res.statusCode = statusCode;
    if (args.length && typeof args[args.length - 1] === 'object' && args[args.length - 1] !== null) {
      for (const [k, v] of Object.entries(args[args.length - 1])) res.setHeader(k, v);
      args.pop();
    }
    ensureDecision();
    return origWriteHead(statusCode, ...args);
  };
  res.write = (chunk, encoding, cb) => {
    if (ensureDecision()) {
      if (typeof encoding === 'function') return gzip.write(chunk, undefined, encoding);
      return gzip.write(chunk, encoding, cb);
    }
    return origWrite(chunk, encoding, cb);
  };
  res.end = (chunk, encoding, cb) => {
    if (ensureDecision()) {
      if (typeof chunk === 'function') { gzip.end(chunk); return res; }
      if (typeof encoding === 'function') { gzip.end(chunk, undefined, encoding); return res; }
      if (chunk !== undefined && chunk !== null) gzip.end(chunk, encoding, cb);
      else gzip.end(cb);
      return res;
    }
    return origEnd(chunk, encoding, cb);
  };
  next();
});

app.use('/api', express.text({ type: '*/*', limit: '2mb' }));

app.use('/api', (req, res) => {
  const apiPath = req.path.replace(/^\/+/, '').replace(/\/+$/, '');
  const isPost = req.method === 'POST';
  const ip = getClientIp(req);
  const ua = req.headers['user-agent'] || '';

  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'GET' && req.method !== 'POST') {
    return res.status(405).json({ error: 'Phương thức không được hỗ trợ.' });
  }
  if (isPost && !checkCsrf(req)) {
    return res.status(403).json({ error: 'Nguồn yêu cầu không hợp lệ.' });
  }

  let body = {};
  if (isPost && typeof req.body === 'string' && req.body.trim()) {
    try {
      const parsed = JSON.parse(req.body);
      body = parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
    } catch {
      return res.status(400).json({ error: 'Dữ liệu JSON không hợp lệ.' });
    }
  }

  if (apiPath === 'content' && !isPost) {
    return res.json(getAllContent());
  }

  if (apiPath === 'analytics/event' && isPost) {
    if (isBotUserAgent(ua)) return res.json({ ok: true, ignored: 'bot' });
    if (isRateLimited(`ana:${ip}`, 60)) return res.status(429).json({ error: 'Quá nhiều sự kiện thống kê.' });
    const checked = validateAnalyticsEvent(body);
    if (!checked.ok) return res.status(400).json({ error: checked.error });
    const d = checked.data;
    const now = Date.now();
    const day = fmtDay(new Date());
    const cutoffDay = addDays(day, -180);
    const dup = analyticsEventsStore.some(
      (ev) => ev.session_id === d.session_id && ev.event_type === d.event_type && ev.path === d.path && ev.label === d.label && now - ev._ts < 5000
    );
    if (dup) return res.json({ ok: true, ignored: 'duplicate' });
    const selfHost = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(':')[0];
    const refDomain = extractReferrerDomain(d.referrer, selfHost);
    const dailySalt = `${process.env.SESSION_SECRET || 'xt-daily-salt'}:${day}`;
    analyticsEventsStore.push({
      id: seq.analytics++,
      event_type: d.event_type,
      path: d.path,
      label: d.label,
      referrer_domain: refDomain,
      source: classifyTrafficSource(refDomain),
      device: detectDeviceCategory(ua),
      session_id: d.session_id,
      visitor_id: sha256Hex(`${dailySalt}:${d.session_id}`).slice(0, 32),
      is_landing: d.is_landing,
      day,
      created: nowStr(),
      _ts: now,
    });
    if (analyticsEventsStore.length > 20000) {
      while (analyticsEventsStore.length > 15000 || (analyticsEventsStore[0] && analyticsEventsStore[0].day < cutoffDay)) {
        analyticsEventsStore.shift();
      }
    }
    return res.json({ ok: true });
  }

  if (apiPath === 'leads' && isPost) {
    if (isRateLimited(`lead:${ip}`, 8)) {
      return res.status(429).json({ error: 'Bạn đã gửi nhiều lần. Vui lòng thử lại sau 15 phút.' });
    }
    const checked = validateLeadInput(body);
    if (!checked.ok) return res.status(400).json({ error: checked.error });
    const d = checked.data;
    const cutoff = Date.now() - 60000;
    if (leadsStore.some((l) => l.contact === d.contact && l.pick === d.pick && l._ts > cutoff)) {
      return res.status(429).json({ error: 'Yêu cầu tương tự vừa được gửi. Vui lòng chờ ít phút.' });
    }
    const ts = nowStr();
    const lead = {
      id: seq.lead++,
      ...d,
      status: 'Mới',
      memo: '',
      assigned_to: '',
      source: 'website',
      created: ts,
      updated: ts,
      _ts: Date.now(),
    };
    leadsStore.push(lead);
    leadHistoryStore.push({
      id: seq.hist++,
      lead_id: lead.id,
      actor: 'Khách truy cập',
      from_status: '',
      to_status: 'Mới',
      note: 'Gửi biểu mẫu tư vấn từ website',
      created: ts,
    });
    const webhookUrl = process.env.WEBHOOK_URL || '';
    if (webhookUrl && isSafeWebhookUrl(webhookUrl)) {
      fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: `Yêu cầu tư vấn mới: ${d.name} | ${d.contact} | ${d.pick || 'Tư vấn chung'}` }),
        signal: AbortSignal.timeout(5000),
      }).catch(() => {});
    }
    return res.json({ ok: true, id: lead.id });
  }

  const mode = getAuthMode();
  if (apiPath === 'auth-status' && !isPost) {
    const rawUser = mode === 'setup' ? null : verifySession(req);
    const primaryId = getPrimarySuperAdminId();
    const user = rawUser
      ? { ...rawUser, isPrimarySuperAdmin: rawUser.source === 'env' || (rawUser.role === 'super_admin' && rawUser.id === primaryId) }
      : null;
    return res.json({ configured: mode !== 'setup', authenticated: Boolean(user), mode, user });
  }

  if (apiPath === 'logout' && isPost) {
    const token = getCookie(req, 'xt_sid');
    if (token) sessionsStore.delete(sha256Hex(token));
    setCookie(req, res, 'xt_sid', '', 0);
    return res.json({ ok: true });
  }

  if (apiPath === 'setup' && isPost) {
    if (mode !== 'setup') return res.status(403).json({ error: 'Tài khoản quản trị đã được thiết lập.' });
    if (isRateLimited(`setup:${ip}`, 5)) return res.status(429).json({ error: 'Thử lại sau 15 phút.' });
    const rawUsername = String(body.username || 'admin').trim().toLowerCase();
    if (!USERNAME_RE.test(rawUsername)) {
      return res.status(400).json({ error: 'Tên đăng nhập gồm 3–60 ký tự chữ thường không dấu, số hoặc dấu . _ - @ +' });
    }
    const username = rawUsername;
    const rawEmail = String(body.email || '').trim().slice(0, 160);
    const email = rawEmail || username;
    if (email !== username && !EMAIL_RE.test(email)) {
      return res.status(400).json({ error: 'Địa chỉ email không hợp lệ.' });
    }
    const displayName = String(body.display_name || 'Quản trị viên').trim().slice(0, 80);
    const password = String(body.password || '');
    if (password.length < 10) return res.status(400).json({ error: 'Mật khẩu quản trị cần ít nhất 10 ký tự.' });
    const salt = randomBytes(16).toString('hex');
    const hash = hashPassword(password, salt);
    const user = {
      id: seq.user++,
      username,
      display_name: displayName,
      email,
      role: 'super_admin',
      password_salt: salt,
      password_hash: hash,
      active: 1,
      last_login: nowStr(),
      created: nowStr(),
    };
    usersStore.push(user);
    clearRateLimit(`setup:${ip}`);
    const token = createDbSession(user.id, ip, ua);
    logAudit(user, 'auth.setup', `user:${user.id}`, 'Khởi tạo tài khoản Super Admin đầu tiên', ip);
    setCookie(req, res, 'xt_sid', token, SESSION_TTL_MS / 1000);
    return res.json({ ok: true });
  }

  if (apiPath === 'login' && isPost) {
    if (mode === 'setup') return res.status(503).json({ error: 'Chưa thiết lập tài khoản quản trị.' });
    const loginLimitKey = `login:${ip}`;
    const lockedSec = getLockRemainingSec(loginLimitKey, 6);
    if (lockedSec > 0) {
      const waitMin = Math.max(1, Math.ceil(lockedSec / 60));
      res.setHeader('Retry-After', String(lockedSec));
      return res.status(429).json({ error: `Sai quá nhiều lần. Vui lòng thử lại sau ${waitMin} phút.` });
    }
    const failLogin = (msg) => {
      const fail = recordFailedAttempt(loginLimitKey, 6);
      if (fail.lockedSec > 0) {
        const waitMin = Math.max(1, Math.ceil(fail.lockedSec / 60));
        res.setHeader('Retry-After', String(fail.lockedSec));
        return res.status(429).json({ error: `Sai quá nhiều lần. Vui lòng thử lại sau ${waitMin} phút.` });
      }
      return res.status(401).json({ error: msg });
    };
    const username = String(body.username || '').trim().toLowerCase();
    const password = String(body.password || '');

    if (mode === 'db') {
      const user = username
        ? usersStore.find((u) => String(u.username || '').trim().toLowerCase() === username)
        : usersStore[0];
      if (!user || !user.active || !safeEqualHex(hashPassword(password, user.password_salt), user.password_hash)) {
        return failLogin('Tài khoản hoặc mật khẩu không đúng.');
      }
      clearRateLimit(loginLimitKey);
      user.last_login = nowStr();
      const token = createDbSession(user.id, ip, ua);
      logAudit(user, 'auth.login', `user:${user.id}`, 'Đăng nhập quản trị thành công', ip);
      setCookie(req, res, 'xt_sid', token, SESSION_TTL_MS / 1000);
      return res.json({ ok: true });
    }

    if (process.env.ADMIN_HASH && process.env.ADMIN_SALT && process.env.SESSION_SECRET) {
      if (!safeEqualHex(hashPassword(password, process.env.ADMIN_SALT), process.env.ADMIN_HASH)) {
        return failLogin('Mật khẩu không đúng.');
      }
      clearRateLimit(loginLimitKey);
      const exp = String(Date.now() + SESSION_TTL_MS);
      setCookie(req, res, 's', `${exp}.${signHmac(exp, process.env.SESSION_SECRET)}`, SESSION_TTL_MS / 1000);
      return res.json({ ok: true });
    }
    return res.status(503).json({ error: 'Chưa cấu hình quản trị.' });
  }

  const user = verifySession(req);
  if (!user) return res.status(401).json({ error: 'Cần đăng nhập quản trị.' });

  const deny = (perm) => {
    if (hasPermission(user.role, perm)) return false;
    res.status(403).json({ error: 'Bạn không có quyền thực hiện thao tác này.' });
    return true;
  };

  if (apiPath === 'admin/health' && !isPost) {
    return res.json({
      database: 'In-memory store (preview/local — reset khi khởi động lại)',
      storageMode: 'memory_preview',
      counts: {
        leads: leadsStore.length,
        users: usersStore.length,
        media: mediaStore.length,
        auditLogs: auditStore.length,
        analyticsEvents: analyticsEventsStore.length,
      },
      webhookConfigured: Boolean(process.env.WEBHOOK_URL && isSafeWebhookUrl(process.env.WEBHOOK_URL)),
    });
  }

  if (apiPath === 'admin/analytics' && !isPost) {
    if (deny('analytics')) return;
    const range = resolveDateRange(req.query);
    const curEvents = analyticsEventsStore.filter((e) => e.day >= range.from && e.day <= range.to);
    const prevEvents = analyticsEventsStore.filter((e) => e.day >= range.prevFrom && e.day <= range.prevTo);
    const curLeads = leadsStore.filter((l) => {
      const d = String(l.created || '').slice(0, 10);
      return d >= range.from && d <= range.to;
    });
    const prevLeadCount = leadsStore.filter((l) => {
      const d = String(l.created || '').slice(0, 10);
      return d >= range.prevFrom && d <= range.prevTo;
    }).length;
    return res.json(buildAnalyticsReport(range, curEvents, prevEvents, curLeads, prevLeadCount));
  }

  if (apiPath === 'admin/analytics/csv' && !isPost) {
    if (deny('analytics')) return;
    const range = resolveDateRange(req.query);
    const rows = analyticsEventsStore
      .filter((e) => e.day >= range.from && e.day <= range.to)
      .slice()
      .reverse()
      .map((r) => [r.day, r.event_type, r.path, r.label, r.source, r.referrer_domain, r.device, r.created].map(csvCell).join(','));
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="analytics-${range.from}-to-${range.to}.csv"`);
    return res.send('\uFEFFday,event_type,path,label,source,referrer_domain,device,created\n' + rows.join('\n'));
  }

  if (apiPath === 'admin/leads' && !isPost) {
    if (deny('leads')) return;
    return res.json([...leadsStore].sort((a, b) => b.id - a.id).slice(0, 500).map(({ _ts, ...rest }) => rest));
  }

  if (apiPath.startsWith('admin/lead/') && !isPost) {
    if (deny('leads')) return;
    const id = Number(apiPath.slice('admin/lead/'.length));
    const lead = leadsStore.find((l) => l.id === id);
    if (!lead) return res.status(404).json({ error: 'Không tìm thấy yêu cầu.' });
    const { _ts, ...safeLead } = lead;
    return res.json({
      lead: safeLead,
      notes: leadNotesStore.filter((n) => n.lead_id === id).sort((a, b) => b.id - a.id),
      history: leadHistoryStore.filter((h) => h.lead_id === id).sort((a, b) => b.id - a.id),
    });
  }

  if (apiPath === 'admin/lead' && isPost) {
    if (deny('leads')) return;
    const checked = validateLeadUpdate(body);
    if (!checked.ok) return res.status(400).json({ error: checked.error });
    const lead = leadsStore.find((l) => l.id === checked.data.id);
    if (!lead) return res.status(404).json({ error: 'Không tìm thấy yêu cầu.' });
    const prevStatus = lead.status;
    lead.status = checked.data.status;
    lead.memo = checked.data.memo;
    lead.assigned_to = checked.data.assigned_to;
    lead.updated = nowStr();
    if (prevStatus !== lead.status) {
      leadHistoryStore.push({
        id: seq.hist++,
        lead_id: lead.id,
        actor: user.display_name,
        from_status: prevStatus,
        to_status: lead.status,
        note: lead.memo,
        created: nowStr(),
      });
    }
    logAudit(user, 'lead.update', `lead:${lead.id}`, `${prevStatus} -> ${lead.status}`, ip);
    return res.json({ ok: true });
  }

  if (apiPath === 'admin/lead/note' && isPost) {
    if (deny('leads')) return;
    const leadId = Number(body.lead_id);
    const content = String(body.content || '').trim().slice(0, 1500);
    if (!Number.isInteger(leadId) || leadId <= 0 || !content) {
      return res.status(400).json({ error: 'Vui lòng nhập nội dung ghi chú.' });
    }
    leadNotesStore.push({ id: seq.note++, lead_id: leadId, user_id: user.id || null, author: user.display_name, content, created: nowStr() });
    logAudit(user, 'lead.note', `lead:${leadId}`, content.slice(0, 120), ip);
    return res.json({ ok: true });
  }

  if (apiPath === 'admin/lead/delete' && isPost) {
    if (deny('leads_delete')) return;
    const id = Number(body.id);
    const idx = leadsStore.findIndex((l) => l.id === id);
    if (idx !== -1) leadsStore.splice(idx, 1);
    logAudit(user, 'lead.delete', `lead:${id}`, 'Xóa yêu cầu tư vấn', ip);
    return res.json({ ok: true });
  }

  if (apiPath === 'admin/csv' && !isPost) {
    if (deny('leads')) return;
    const rows = [...leadsStore]
      .sort((a, b) => b.id - a.id)
      .map((r) =>
        [
          r.id, r.name, r.contact, r.phone, r.zalo, r.email, r.customer_type,
          r.industry, r.pick, r.budget, r.timeline, r.note, r.status,
          r.assigned_to, r.memo, r.created,
        ]
          .map(csvCell)
          .join(',')
      );
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="leads-xuanthang.csv"');
    return res.send(
      '\uFEFFid,name,contact,phone,zalo,email,customer_type,industry,pick,budget,timeline,note,status,assigned_to,memo,created\n' +
        rows.join('\n')
    );
  }

  if (apiPath === 'admin/content' && isPost) {
    if (deny('content')) return;
    const checked = validateContentPayload(body.key, body.value);
    if (!checked.ok) return res.status(400).json({ error: checked.error });
    contentStore.set(checked.key, checked.value);
    logAudit(user, 'content.save', checked.key, 'Cập nhật nội dung CMS', ip);
    return res.json({ ok: true, value: checked.value });
  }

  if (apiPath === 'admin/media' && !isPost) {
    if (deny('media')) return;
    return res.json(mediaStore.map((m) => ({ ...m, usageCount: countMediaUsage(m.url) })));
  }

  if (apiPath === 'admin/media' && isPost) {
    if (deny('media')) return;
    const checked = validateMediaInput(body);
    if (!checked.ok) return res.status(400).json({ error: checked.error });
    const existing = mediaStore.find((m) => m.url === checked.data.url);
    if (existing) {
      Object.assign(existing, checked.data);
    } else {
      mediaStore.unshift({ id: seq.media++, ...checked.data, size: 0, created_by: user.username, created: nowStr() });
    }
    logAudit(user, 'media.save', checked.data.url, checked.data.name, ip);
    return res.json({ ok: true });
  }

  if (apiPath === 'admin/media/delete' && isPost) {
    if (deny('media')) return;
    const id = Number(body.id);
    const idx = mediaStore.findIndex((m) => m.id === id);
    if (idx === -1) return res.status(404).json({ error: 'Không tìm thấy ảnh.' });
    if (countMediaUsage(mediaStore[idx].url) > 0) {
      return res.status(409).json({ error: 'Ảnh đang được sử dụng trong nội dung. Hãy gỡ liên kết trước khi xóa.' });
    }
    const [removed] = mediaStore.splice(idx, 1);
    logAudit(user, 'media.delete', removed.url, 'Xóa khỏi thư viện media', ip);
    return res.json({ ok: true });
  }

  if (apiPath === 'admin/profile' && isPost) {
    if (user.source === 'env') {
      return res.status(400).json({
        error: 'Tài khoản cấu hình qua biến môi trường (Env) chỉ có thể đổi mật khẩu trực tiếp trong phần Environment Variables.',
      });
    }
    const target = usersStore.find((u) => u.id === user.id);
    if (!target || !target.active) return res.status(404).json({ error: 'Không tìm thấy tài khoản.' });
    const oldUsername = String(target.username || '').trim().toLowerCase();
    const nextUsername =
      body.username !== undefined ? String(body.username || '').trim().toLowerCase() : oldUsername;
    if (!USERNAME_RE.test(nextUsername)) {
      return res.status(400).json({ error: 'Tên đăng nhập gồm 3–60 ký tự chữ thường không dấu, số hoặc dấu . _ - @ +' });
    }
    if (nextUsername !== oldUsername && usersStore.some((u) => u.id !== target.id && String(u.username || '').trim().toLowerCase() === nextUsername)) {
      return res.status(409).json({ error: 'Tên đăng nhập này đã được sử dụng.' });
    }
    const displayName = String(body.display_name || '').trim().slice(0, 80);
    const oldEmail = String(target.email || '').trim();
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
      return res.status(400).json({ error: 'Địa chỉ email không hợp lệ.' });
    }
    const currentPassword = String(body.current_password || '');
    const newPassword = String(body.new_password || '');
    if (newPassword) {
      if (!currentPassword) {
        return res.status(400).json({ error: 'Vui lòng nhập mật khẩu hiện tại để đổi mật khẩu mới.' });
      }
      if (!safeEqualHex(hashPassword(currentPassword, target.password_salt), target.password_hash)) {
        return res.status(403).json({ error: 'Mật khẩu hiện tại không đúng.' });
      }
      if (newPassword.length < 10) {
        return res.status(400).json({ error: 'Mật khẩu mới cần ít nhất 10 ký tự.' });
      }
      target.password_salt = randomBytes(16).toString('hex');
      target.password_hash = hashPassword(newPassword, target.password_salt);
    }
    target.username = nextUsername;
    target.display_name = displayName || nextUsername;
    target.email = email;
    const primaryId = getPrimarySuperAdminId();
    logAudit(
      { ...user, username: target.username, display_name: target.display_name, email: target.email },
      'user.profile_update',
      `user:${target.id}`,
      newPassword ? 'Cập nhật hồ sơ và đổi mật khẩu' : 'Cập nhật hồ sơ cá nhân',
      ip
    );
    return res.json({
      ok: true,
      user: {
        id: target.id,
        username: target.username,
        display_name: target.display_name,
        email: target.email,
        role: target.role,
        source: 'db',
        isPrimarySuperAdmin: target.role === 'super_admin' && target.id === primaryId,
      },
    });
  }

  const getActorRank = (primaryId) =>
    user.source === 'env' || (user.role === 'super_admin' && user.id === primaryId)
      ? 4
      : ROLE_RANKS[user.role] || 0;

  if (apiPath === 'admin/users' && !isPost) {
    if (deny('users')) return;
    const primaryId = getPrimarySuperAdminId();
    return res.json(
      usersStore.map(({ password_salt, password_hash, ...safe }) => ({
        ...safe,
        email: safe.email || safe.username,
        isPrimarySuperAdmin: safe.role === 'super_admin' && safe.id === primaryId,
      }))
    );
  }

  if (apiPath === 'admin/users' && isPost) {
    if (deny('users')) return;
    const primaryId = getPrimarySuperAdminId();
    const actorRank = getActorRank(primaryId);
    const id = Number(body.id || 0);
    const rawUsername = String(body.username || '').trim().toLowerCase();
    const displayName = String(body.display_name || '').trim().slice(0, 80);
    const rawEmail = String(body.email || '').trim().slice(0, 160);
    const roleRaw = String(body.role || 'content_manager');
    const role = USER_ROLES.includes(roleRaw) ? roleRaw : 'content_manager';
    const requestedRank = ROLE_RANKS[role] || 0;
    const active = body.active === false || body.active === 0 ? 0 : 1;
    const password = String(body.password || '');

    if (id > 0) {
      const target = usersStore.find((u) => u.id === id);
      if (!target) return res.status(404).json({ error: 'Không tìm thấy tài khoản.' });
      const isPrimaryTarget = target.role === 'super_admin' && target.id === primaryId;
      const targetRank = isPrimaryTarget ? 4 : ROLE_RANKS[target.role] || 0;
      if (isPrimaryTarget) {
        if (user.id !== target.id) {
          return res.status(403).json({ error: 'Tài khoản quản trị cao nhất được bảo vệ, không thể chỉnh sửa hoặc khóa.' });
        }
        if (!active || role !== 'super_admin') {
          return res.status(403).json({ error: 'Tài khoản quản trị cao nhất được bảo vệ, không thể khóa hoặc hạ quyền.' });
        }
      }
      if (targetRank > actorRank) {
        return res.status(403).json({ error: 'Bạn không có quyền thao tác với tài khoản cấp cao hơn.' });
      }
      if (requestedRank > actorRank) {
        return res.status(403).json({ error: 'Bạn không thể gán vai trò cao hơn quyền hiện tại.' });
      }
      if (id === user.id && (!active || role !== target.role)) {
        return res.status(400).json({ error: 'Không thể tự khóa hoặc thay đổi vai trò tài khoản đang đăng nhập.' });
      }
      if (password && password.length < 10) return res.status(400).json({ error: 'Mật khẩu mới cần ít nhất 10 ký tự.' });
      const email = rawEmail || target.username;
      if (email.toLowerCase() !== target.username.toLowerCase() && !EMAIL_RE.test(email)) {
        return res.status(400).json({ error: 'Địa chỉ email không hợp lệ.' });
      }
      target.display_name = displayName || target.username;
      target.email = email;
      target.role = role;
      target.active = active;
      if (password) {
        target.password_salt = randomBytes(16).toString('hex');
        target.password_hash = hashPassword(password, target.password_salt);
        if (id !== user.id) {
          for (const [k, s] of sessionsStore.entries()) if (s.userId === id) sessionsStore.delete(k);
        }
      }
      if (!active) {
        for (const [k, s] of sessionsStore.entries()) if (s.userId === id) sessionsStore.delete(k);
      }
      logAudit(
        user,
        password ? 'user.password_reset' : 'user.update',
        `user:${id}`,
        password ? `Đặt lại mật khẩu (role=${role}, active=${active})` : `role=${role}, active=${active}`,
        ip
      );
      return res.json({ ok: true });
    }
    if (requestedRank > actorRank) {
      return res.status(403).json({ error: 'Bạn chỉ có thể tạo tài khoản có quyền ngang bằng hoặc thấp hơn quyền hiện tại.' });
    }
    if (!USERNAME_RE.test(rawUsername) || password.length < 10) {
      return res.status(400).json({ error: 'Tên đăng nhập gồm 3–60 ký tự hợp lệ (chữ thường, số, . _ - @ +) và mật khẩu ≥ 10 ký tự.' });
    }
    if (usersStore.some((u) => String(u.username || '').trim().toLowerCase() === rawUsername)) {
      return res.status(409).json({ error: 'Tên đăng nhập đã tồn tại.' });
    }
    const email = rawEmail || rawUsername;
    if (email.toLowerCase() !== rawUsername && !EMAIL_RE.test(email)) {
      return res.status(400).json({ error: 'Địa chỉ email không hợp lệ.' });
    }
    const salt = randomBytes(16).toString('hex');
    usersStore.push({
      id: seq.user++,
      username: rawUsername,
      display_name: displayName || rawUsername,
      email,
      role,
      password_salt: salt,
      password_hash: hashPassword(password, salt),
      active: 1,
      last_login: '',
      created: nowStr(),
    });
    logAudit(user, 'user.create', rawUsername, `role=${role}`, ip);
    return res.json({ ok: true });
  }

  if (apiPath === 'admin/users/revoke' && isPost) {
    if (deny('users')) return;
    const id = Number(body.id);
    const primaryId = getPrimarySuperAdminId();
    const actorRank = getActorRank(primaryId);
    if (id === primaryId) {
      return res.status(403).json({ error: 'Tài khoản quản trị cao nhất được bảo vệ, không thể thu hồi phiên.' });
    }
    const target = usersStore.find((u) => u.id === id);
    if (!target) return res.status(404).json({ error: 'Không tìm thấy tài khoản.' });
    if ((ROLE_RANKS[target.role] || 0) > actorRank) {
      return res.status(403).json({ error: 'Bạn không có quyền thu hồi phiên của tài khoản cấp cao hơn.' });
    }
    for (const [k, s] of sessionsStore.entries()) if (s.userId === id) sessionsStore.delete(k);
    logAudit(user, 'user.revoke_sessions', `user:${id}`, 'Thu hồi toàn bộ phiên đăng nhập', ip);
    return res.json({ ok: true });
  }

  if (apiPath === 'admin/audit' && !isPost) {
    if (deny('audit')) return;
    return res.json(auditStore.slice(0, 150));
  }

  if (apiPath === 'admin/backup' && !isPost) {
    if (deny('backup')) return;
    logAudit(user, 'system.backup', 'full-json', 'Xuất bản sao lưu JSON', ip);
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="xuanthang-hub-backup.json"');
    return res.send(
      JSON.stringify(
        {
          exportedAt: new Date().toISOString(),
          version: 2,
          content: getAllContent(),
          leads: leadsStore.map(({ _ts, ...r }) => r),
          lead_notes: leadNotesStore,
          lead_history: leadHistoryStore,
          media: mediaStore,
        },
        null,
        2
      )
    );
  }

  if (apiPath === 'admin/restore' && isPost) {
    if (deny('restore')) return;
    if (body.confirm !== true || !body.content || typeof body.content !== 'object') {
      return res.status(400).json({ error: 'Cần xác nhận khôi phục và dữ liệu content hợp lệ.' });
    }
    const restoredKeys = [];
    for (const [k, v] of Object.entries(body.content)) {
      const checked = validateContentPayload(k, v);
      if (!checked.ok) return res.status(400).json({ error: `Lỗi ở mục ${k}: ${checked.error}` });
      contentStore.set(checked.key, checked.value);
      restoredKeys.push(checked.key);
    }
    logAudit(user, 'system.restore', 'content', `Khôi phục: ${restoredKeys.join(', ')}`, ip);
    return res.json({ ok: true, restoredKeys });
  }

  return res.status(404).json({ error: 'Không tìm thấy API.' });
});

app.use('/admin', (req, res, next) => {
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
  next();
});

app.get(['/admin', '/admin/'], (req, res) => {
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
  res.sendFile(path.join(__dirname, 'public', 'admin.html'));
});

app.use(express.static(path.join(__dirname, 'public'), {
  extensions: ['html'],
  setHeaders: (res, filePath) => {
    const norm = filePath.replace(/\\/g, '/');
    if (norm.endsWith('.html')) {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    } else if (norm.includes('/data/')) {
      res.setHeader('Cache-Control', 'public, max-age=300');
    } else if (norm.includes('/assets/')) {
      res.setHeader('Cache-Control', 'public, max-age=86400');
    } else if (norm.endsWith('.css') || norm.endsWith('.js')) {
      res.setHeader('Cache-Control', 'no-cache, must-revalidate');
    }
  },
}));

const SPA_ROUTE_RE = /^\/(?:products|services|plans|blog|about|contact|legal|solutions|p)(?:\/[^.]+)?\/?$/;
app.get(SPA_ROUTE_RE, (req, res) => {
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.use((req, res, next) => {
  if (
    req.method === 'GET' &&
    !req.path.startsWith('/api') &&
    !req.path.startsWith('/admin') &&
    !path.extname(req.path)
  ) {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(404).sendFile(path.join(__dirname, 'public', 'index.html'));
  }
  return next();
});

app.listen(PORT, HOST, () => {
  console.log(`Server running at http://${HOST}:${PORT}`);
});
