import {
  hashPassword,
  randomHex,
  signHmac,
  timingSafeEqualHex,
} from '../_lib/crypto';
import {
  CONTENT_KEYS,
  isSafeWebhookUrl,
  validateContentPayload,
  validateLeadInput,
  validateLeadUpdate,
} from '../_lib/validation';

interface Env {
  DB: D1Database;
  SESSION_SECRET?: string;
  ADMIN_SALT?: string;
  ADMIN_HASH?: string;
  WEBHOOK_URL?: string;
}

interface AuthConfig {
  mode: 'env' | 'claimed' | 'setup';
  salt: string;
  hash: string;
  sessionSecret: string;
}

const SESSION_TTL_MS = 8 * 60 * 60 * 1000;
const RATE_WINDOW_MS = 15 * 60 * 1000;
const ADMIN_AUTH_KEY = '__admin_auth';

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

function getClientIp(req: Request): string {
  return (
    req.headers.get('CF-Connecting-IP') ||
    req.headers.get('X-Forwarded-For')?.split(',')[0]?.trim() ||
    'local'
  );
}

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

async function isRateLimited(env: Env, key: string, max: number): Promise<boolean> {
  const now = Date.now();
  const slot = Math.floor(now / RATE_WINDOW_MS);
  const expiresAt = (slot + 2) * RATE_WINDOW_MS;
  const fullKey = `${key}:${slot}`;

  // Prune expired buckets opportunistically
  await env.DB.prepare('DELETE FROM hits WHERE expires_at > 0 AND expires_at < ?')
    .bind(now)
    .run()
    .catch(() => {});

  const row = await env.DB.prepare(
    'INSERT INTO hits(k, n, expires_at) VALUES(?, 1, ?) ON CONFLICT(k) DO UPDATE SET n = n + 1 RETURNING n'
  )
    .bind(fullKey, expiresAt)
    .first<{ n: number }>();

  return (row?.n ?? 0) > max;
}

async function getAuthConfig(env: Env): Promise<AuthConfig> {
  if (env.ADMIN_HASH && env.ADMIN_SALT && env.SESSION_SECRET) {
    return {
      mode: 'env',
      salt: env.ADMIN_SALT,
      hash: env.ADMIN_HASH,
      sessionSecret: env.SESSION_SECRET,
    };
  }

  const saved = await env.DB.prepare('SELECT v FROM content WHERE k = ?')
    .bind(ADMIN_AUTH_KEY)
    .first<{ v: string }>();

  if (saved?.v) {
    try {
      const parsed = JSON.parse(saved.v) as {
        salt?: string;
        hash?: string;
        sessionSecret?: string;
      };
      if (parsed.salt && parsed.hash && (env.SESSION_SECRET || parsed.sessionSecret)) {
        return {
          mode: 'claimed',
          salt: parsed.salt,
          hash: parsed.hash,
          sessionSecret: env.SESSION_SECRET || parsed.sessionSecret || '',
        };
      }
    } catch {
      // ignore corrupted record
    }
  }

  return { mode: 'setup', salt: '', hash: '', sessionSecret: env.SESSION_SECRET || '' };
}

function makeSessionCookie(value: string, maxAgeSec: number): string {
  return `s=${value}; HttpOnly; Secure; SameSite=Strict; Path=/api; Max-Age=${maxAgeSec}`;
}

async function verifySession(req: Request, secret: string): Promise<boolean> {
  if (!secret) return false;
  const cookieHeader = req.headers.get('Cookie') || '';
  const match = cookieHeader.match(/(?:^|;\s*)s=(\d+)\.([a-f0-9]+)/);
  if (!match) return false;
  const [, exp, sig] = match;
  if (!exp || Number(exp) < Date.now()) return false;
  const expected = await signHmac(exp, secret);
  return timingSafeEqualHex(sig, expected);
}

function csvCell(v: unknown): string {
  const s = String(v ?? '').replace(/^[=+\-@\t\r]/, "'$&").replace(/"/g, '""');
  return `"${s}"`;
}

export const onRequest: PagesFunction<Env> = async ({
  request: req,
  env,
  waitUntil,
}) => {
  const url = new URL(req.url);
  const path = url.pathname.replace(/^\/api\/?/, '').replace(/\/+$/, '');
  const isPost = req.method === 'POST';
  const ip = getClientIp(req);

  if (req.method !== 'GET' && req.method !== 'POST') {
    return json({ error: 'Phương thức không được hỗ trợ.' }, 405);
  }

  if (isPost && !checkCsrf(req, url)) {
    return json({ error: 'Nguồn yêu cầu không hợp lệ.' }, 403);
  }

  let body: Record<string, unknown> = {};
  if (isPost) {
    const rawText = await req.text();
    if (rawText.length > 1024 * 1024) {
      return json({ error: 'Dữ liệu gửi lên quá lớn.' }, 413);
    }
    if (rawText.trim()) {
      try {
        const parsed = JSON.parse(rawText);
        body = parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
      } catch {
        return json({ error: 'Dữ liệu JSON không hợp lệ.' }, 400);
      }
    }
  }

  // Public content endpoint (explicitly allowlisted keys only)
  if (path === 'content' && !isPost) {
    const { results } = await env.DB.prepare(
      'SELECT k, v FROM content WHERE k IN (?, ?, ?, ?, ?)'
    )
      .bind(...CONTENT_KEYS)
      .all<{ k: string; v: string }>();
    const out: Record<string, unknown> = {};
    for (const row of results) {
      try {
        out[row.k] = JSON.parse(row.v);
      } catch {
        // skip unreadable entry
      }
    }
    return json(out);
  }

  // Public lead submission endpoint
  if (path === 'leads' && isPost) {
    if (await isRateLimited(env, `lead:${ip}`, 5)) {
      return json({ error: 'Bạn đã gửi nhiều lần. Vui lòng thử lại sau 15 phút.' }, 429);
    }
    const checked = validateLeadInput(body);
    if (!checked.ok) return json({ error: checked.error }, 400);

    const { name, contact, pick, note } = checked.data;
    await env.DB.prepare(
      'INSERT INTO leads(name, contact, pick, note) VALUES(?, ?, ?, ?)'
    )
      .bind(name, contact, pick, note)
      .run();

    if (env.WEBHOOK_URL && isSafeWebhookUrl(env.WEBHOOK_URL)) {
      waitUntil(
        fetch(env.WEBHOOK_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: `Yêu cầu tư vấn mới: ${name} | ${contact} | ${pick || 'Chưa chọn mẫu'}`,
          }),
          signal: AbortSignal.timeout(5000),
        }).catch(() => {})
      );
    }
    return json({ ok: true });
  }

  // Auth status (non-sensitive state only)
  const auth = await getAuthConfig(env);
  if (path === 'auth-status' && !isPost) {
    const authenticated =
      auth.mode !== 'setup' ? await verifySession(req, auth.sessionSecret) : false;
    return json({
      configured: auth.mode !== 'setup',
      authenticated,
      mode: auth.mode,
    });
  }

  // Logout
  if (path === 'logout' && isPost) {
    return json({ ok: true }, 200, { 'Set-Cookie': makeSessionCookie('', 0) });
  }

  // One-time first-run admin claim (disabled permanently once env secrets or claimed hash exist)
  if (path === 'setup' && isPost) {
    if (auth.mode !== 'setup') {
      return json({ error: 'Tài khoản quản trị đã được thiết lập.' }, 403);
    }
    if (await isRateLimited(env, `setup:${ip}`, 5)) {
      return json({ error: 'Thử lại sau 15 phút.' }, 429);
    }
    const password = String(body.password ?? '');
    if (password.length < 10) {
      return json({ error: 'Mật khẩu quản trị cần ít nhất 10 ký tự.' }, 400);
    }
    const salt = randomHex(16);
    const hash = await hashPassword(password, salt);
    const sessionSecret = env.SESSION_SECRET || randomHex(32);
    const record = JSON.stringify({ salt, hash, sessionSecret });

    // Atomic first-write wins
    const inserted = await env.DB.prepare(
      'INSERT OR IGNORE INTO content(k, v) VALUES(?, ?)'
    )
      .bind(ADMIN_AUTH_KEY, record)
      .run();

    if ((inserted.meta?.changes ?? 0) === 0) {
      return json({ error: 'Tài khoản quản trị đã được thiết lập.' }, 403);
    }
    const exp = String(Date.now() + SESSION_TTL_MS);
    const sig = await signHmac(exp, sessionSecret);
    return json({ ok: true }, 200, {
      'Set-Cookie': makeSessionCookie(`${exp}.${sig}`, SESSION_TTL_MS / 1000),
    });
  }

  // Login
  if (path === 'login' && isPost) {
    if (auth.mode === 'setup') {
      return json({ error: 'Chưa thiết lập mật khẩu quản trị.' }, 503);
    }
    if (await isRateLimited(env, `login:${ip}`, 5)) {
      return json({ error: 'Sai quá nhiều lần. Vui lòng thử lại sau 15 phút.' }, 429);
    }
    const candidate = await hashPassword(String(body.password ?? ''), auth.salt);
    if (!timingSafeEqualHex(candidate, auth.hash)) {
      return json({ error: 'Mật khẩu không đúng.' }, 401);
    }
    const exp = String(Date.now() + SESSION_TTL_MS);
    const sig = await signHmac(exp, auth.sessionSecret);
    return json({ ok: true }, 200, {
      'Set-Cookie': makeSessionCookie(`${exp}.${sig}`, SESSION_TTL_MS / 1000),
    });
  }

  // All admin routes require verified session
  if (auth.mode === 'setup' || !(await verifySession(req, auth.sessionSecret))) {
    return json({ error: 'Cần đăng nhập quản trị.' }, 401);
  }

  if (path === 'admin/leads' && !isPost) {
    const { results } = await env.DB.prepare(
      'SELECT id, name, contact, pick, note, status, memo, created, updated FROM leads ORDER BY id DESC LIMIT 500'
    ).all();
    return json(results);
  }

  if (path === 'admin/lead' && isPost) {
    const checked = validateLeadUpdate(body);
    if (!checked.ok) return json({ error: checked.error }, 400);
    const { id, status, memo } = checked.data;
    const res = await env.DB.prepare(
      'UPDATE leads SET status = ?, memo = ?, updated = CURRENT_TIMESTAMP WHERE id = ?'
    )
      .bind(status, memo, id)
      .run();
    if ((res.meta?.changes ?? 0) === 0) {
      return json({ error: 'Không tìm thấy yêu cầu.' }, 404);
    }
    return json({ ok: true });
  }

  if (path === 'admin/lead/delete' && isPost) {
    const id = Number(body.id);
    if (!Number.isInteger(id) || id <= 0) {
      return json({ error: 'Mã yêu cầu không hợp lệ.' }, 400);
    }
    await env.DB.prepare('DELETE FROM leads WHERE id = ?').bind(id).run();
    return json({ ok: true });
  }

  if (path === 'admin/content' && isPost) {
    const checked = validateContentPayload(body.key, body.value);
    if (!checked.ok) return json({ error: checked.error }, 400);
    await env.DB.prepare(
      'INSERT INTO content(k, v, updated) VALUES(?, ?, CURRENT_TIMESTAMP) ON CONFLICT(k) DO UPDATE SET v = excluded.v, updated = CURRENT_TIMESTAMP'
    )
      .bind(checked.key, JSON.stringify(checked.value))
      .run();
    return json({ ok: true, value: checked.value });
  }

  if (path === 'admin/csv' && !isPost) {
    const { results } = await env.DB.prepare(
      'SELECT id, name, contact, pick, note, status, memo, created FROM leads ORDER BY id DESC'
    ).all<Record<string, unknown>>();
    const rows = results.map((r) =>
      [r.id, r.name, r.contact, r.pick, r.note, r.status, r.memo, r.created]
        .map(csvCell)
        .join(',')
    );
    return new Response(
      '\uFEFFid,name,contact,pick,note,status,memo,created\n' + rows.join('\n'),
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

  return json({ error: 'Không tìm thấy API.' }, 404);
};
