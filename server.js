import express from 'express';
import { createHmac, pbkdf2Sync, randomBytes, timingSafeEqual } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  CONTENT_KEYS,
  isSafeWebhookUrl,
  validateContentPayload,
  validateLeadInput,
  validateLeadUpdate,
} from './public/js/shared.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const SESSION_TTL_MS = 8 * 60 * 60 * 1000;
const RATE_WINDOW_MS = 15 * 60 * 1000;

// In-memory store mirroring Cloudflare D1 schema for local/preview execution
const contentStore = new Map();
const hitsStore = new Map();
const leadsStore = [];
let nextLeadId = 1;
let claimedAuth = null; // { salt, hash, sessionSecret }

const signHmac = (data, secret) =>
  createHmac('sha256', secret).update(data).digest('hex');

const hashPassword = (pw, salt) =>
  pbkdf2Sync(pw, salt, 100000, 32, 'sha256').toString('hex');

function safeEqualHex(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  if (a.length === 0 || a.length !== b.length) return false;
  try {
    return timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
  } catch {
    return false;
  }
}

function getAuthConfig() {
  if (process.env.ADMIN_HASH && process.env.ADMIN_SALT && process.env.SESSION_SECRET) {
    return {
      mode: 'env',
      salt: process.env.ADMIN_SALT,
      hash: process.env.ADMIN_HASH,
      sessionSecret: process.env.SESSION_SECRET,
    };
  }
  if (claimedAuth) {
    return {
      mode: 'claimed',
      salt: claimedAuth.salt,
      hash: claimedAuth.hash,
      sessionSecret: process.env.SESSION_SECRET || claimedAuth.sessionSecret,
    };
  }
  return { mode: 'setup', salt: '', hash: '', sessionSecret: process.env.SESSION_SECRET || '' };
}

function isRateLimited(key, max) {
  const now = Date.now();
  for (const [k, entry] of hitsStore.entries()) {
    if (entry.expiresAt < now) hitsStore.delete(k);
  }
  const slot = Math.floor(now / RATE_WINDOW_MS);
  const fullKey = `${key}:${slot}`;
  const current = hitsStore.get(fullKey) || {
    n: 0,
    expiresAt: (slot + 2) * RATE_WINDOW_MS,
  };
  current.n += 1;
  hitsStore.set(fullKey, current);
  return current.n > max;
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
      const reqHost = String(req.headers['x-forwarded-host'] || req.headers.host || '')
        .split(',')[0]
        .trim();
      return Boolean(reqHost && originHost === reqHost);
    } catch {
      return false;
    }
  }
  return req.headers['x-requested-with'] === 'xuanthang-hub';
}

function verifySession(req, secret) {
  if (!secret) return false;
  const cookieHeader = req.headers.cookie || '';
  const match = cookieHeader.match(/(?:^|;\s*)s=(\d+)\.([a-f0-9]+)/);
  if (!match) return false;
  const [, exp, sig] = match;
  if (!exp || Number(exp) < Date.now()) return false;
  return safeEqualHex(sig, signHmac(exp, secret));
}

function setSessionCookie(req, res, value, maxAgeSec) {
  const isHttps = req.headers['x-forwarded-proto'] === 'https' || req.secure;
  const attrs = isHttps
    ? `HttpOnly; Secure; SameSite=None; Partitioned; Path=/api; Max-Age=${maxAgeSec}`
    : `HttpOnly; SameSite=Lax; Path=/api; Max-Age=${maxAgeSec}`;
  res.setHeader('Set-Cookie', `s=${value}; ${attrs}`);
}

const csvCell = (v) =>
  `"${String(v ?? '').replace(/^[=+\-@\t\r]/, "'$&").replace(/"/g, '""')}"`;

const app = express();
app.set('trust proxy', 1);

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
});

app.use('/api', express.text({ type: '*/*', limit: '1mb' }));

app.use('/api', (req, res) => {
  const apiPath = req.path.replace(/^\/+/, '').replace(/\/+$/, '');
  const isPost = req.method === 'POST';
  const ip = getClientIp(req);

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
    const out = {};
    for (const k of CONTENT_KEYS) {
      if (contentStore.has(k)) out[k] = contentStore.get(k);
    }
    return res.json(out);
  }

  if (apiPath === 'leads' && isPost) {
    if (isRateLimited(`lead:${ip}`, 5)) {
      return res
        .status(429)
        .json({ error: 'Bạn đã gửi nhiều lần. Vui lòng thử lại sau 15 phút.' });
    }
    const checked = validateLeadInput(body);
    if (!checked.ok) return res.status(400).json({ error: checked.error });
    const { name, contact, pick, note } = checked.data;
    const now = new Date().toISOString().replace('T', ' ').slice(0, 19);
    leadsStore.push({
      id: nextLeadId++,
      name,
      contact,
      pick,
      note,
      status: 'Mới',
      memo: '',
      created: now,
      updated: now,
    });
    const webhookUrl = process.env.WEBHOOK_URL || '';
    if (webhookUrl && isSafeWebhookUrl(webhookUrl)) {
      fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: `Yêu cầu tư vấn mới: ${name} | ${contact} | ${pick || 'Chưa chọn mẫu'}`,
        }),
        signal: AbortSignal.timeout(5000),
      }).catch(() => {});
    }
    return res.json({ ok: true });
  }

  const auth = getAuthConfig();

  if (apiPath === 'auth-status' && !isPost) {
    const authenticated =
      auth.mode !== 'setup' ? verifySession(req, auth.sessionSecret) : false;
    return res.json({
      configured: auth.mode !== 'setup',
      authenticated,
      mode: auth.mode,
    });
  }

  if (apiPath === 'logout' && isPost) {
    setSessionCookie(req, res, '', 0);
    return res.json({ ok: true });
  }

  if (apiPath === 'setup' && isPost) {
    if (auth.mode !== 'setup') {
      return res.status(403).json({ error: 'Tài khoản quản trị đã được thiết lập.' });
    }
    if (isRateLimited(`setup:${ip}`, 5)) {
      return res.status(429).json({ error: 'Thử lại sau 15 phút.' });
    }
    const password = String(body.password ?? '');
    if (password.length < 10) {
      return res.status(400).json({ error: 'Mật khẩu quản trị cần ít nhất 10 ký tự.' });
    }
    const salt = randomBytes(16).toString('hex');
    const hash = hashPassword(password, salt);
    const sessionSecret = process.env.SESSION_SECRET || randomBytes(32).toString('hex');
    claimedAuth = { salt, hash, sessionSecret };
    const exp = String(Date.now() + SESSION_TTL_MS);
    setSessionCookie(req, res, `${exp}.${signHmac(exp, sessionSecret)}`, SESSION_TTL_MS / 1000);
    return res.json({ ok: true });
  }

  if (apiPath === 'login' && isPost) {
    if (auth.mode === 'setup') {
      return res.status(503).json({ error: 'Chưa thiết lập mật khẩu quản trị.' });
    }
    if (isRateLimited(`login:${ip}`, 5)) {
      return res
        .status(429)
        .json({ error: 'Sai quá nhiều lần. Vui lòng thử lại sau 15 phút.' });
    }
    const candidate = hashPassword(String(body.password ?? ''), auth.salt);
    if (!safeEqualHex(candidate, auth.hash)) {
      return res.status(401).json({ error: 'Mật khẩu không đúng.' });
    }
    const exp = String(Date.now() + SESSION_TTL_MS);
    setSessionCookie(
      req,
      res,
      `${exp}.${signHmac(exp, auth.sessionSecret)}`,
      SESSION_TTL_MS / 1000
    );
    return res.json({ ok: true });
  }

  if (auth.mode === 'setup' || !verifySession(req, auth.sessionSecret)) {
    return res.status(401).json({ error: 'Cần đăng nhập quản trị.' });
  }

  if (apiPath === 'admin/leads' && !isPost) {
    return res.json([...leadsStore].sort((a, b) => b.id - a.id).slice(0, 500));
  }

  if (apiPath === 'admin/lead' && isPost) {
    const checked = validateLeadUpdate(body);
    if (!checked.ok) return res.status(400).json({ error: checked.error });
    const lead = leadsStore.find((l) => l.id === checked.data.id);
    if (!lead) return res.status(404).json({ error: 'Không tìm thấy yêu cầu.' });
    lead.status = checked.data.status;
    lead.memo = checked.data.memo;
    lead.updated = new Date().toISOString().replace('T', ' ').slice(0, 19);
    return res.json({ ok: true });
  }

  if (apiPath === 'admin/lead/delete' && isPost) {
    const id = Number(body.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Mã yêu cầu không hợp lệ.' });
    }
    const idx = leadsStore.findIndex((l) => l.id === id);
    if (idx !== -1) leadsStore.splice(idx, 1);
    return res.json({ ok: true });
  }

  if (apiPath === 'admin/content' && isPost) {
    const checked = validateContentPayload(body.key, body.value);
    if (!checked.ok) return res.status(400).json({ error: checked.error });
    contentStore.set(checked.key, checked.value);
    return res.json({ ok: true, value: checked.value });
  }

  if (apiPath === 'admin/csv' && !isPost) {
    const sorted = [...leadsStore].sort((a, b) => b.id - a.id);
    const rows = sorted.map((r) =>
      [r.id, r.name, r.contact, r.pick, r.note, r.status, r.memo, r.created]
        .map(csvCell)
        .join(',')
    );
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="leads-xuanthang.csv"');
    return res.send(
      '\uFEFFid,name,contact,pick,note,status,memo,created\n' + rows.join('\n')
    );
  }

  return res.status(404).json({ error: 'Không tìm thấy API.' });
});

app.use('/admin', (req, res, next) => {
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  res.setHeader('Cache-Control', 'no-store');
  next();
});

app.use(express.static(path.join(__dirname, 'public'), { extensions: ['html'] }));

app.listen(PORT, HOST, () => {
  console.log(`Server running at http://${HOST}:${PORT}`);
});
