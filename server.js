import express from 'express';
import { createHash, createHmac, pbkdf2Sync, randomBytes, timingSafeEqual } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  CONTENT_KEYS,
  USER_ROLES,
  hasPermission,
  isSafeWebhookUrl,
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
];
const usersStore = [];
const sessionsStore = new Map(); // tokenHash -> { userId, expiresAt, ip, ua, created }
const auditStore = [];
let seq = { lead: 1, note: 1, hist: 1, media: 5, user: 1, audit: 1 };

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

function isRateLimited(key, max) {
  const now = Date.now();
  for (const [k, entry] of hitsStore.entries()) {
    if (entry.expiresAt < now) hitsStore.delete(k);
  }
  const slot = Math.floor(now / RATE_WINDOW_MS);
  const fullKey = `${key}:${slot}`;
  const current = hitsStore.get(fullKey) || { n: 0, expiresAt: (slot + 2) * RATE_WINDOW_MS };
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
  return { id: user.id, username: user.username, display_name: user.display_name, email: user.email, role: user.role, source: 'db' };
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

const app = express();
app.set('trust proxy', 1);

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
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
    const user = mode === 'setup' ? null : verifySession(req);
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
    const username = String(body.username || 'admin').trim().toLowerCase().replace(/[^a-z0-9._-]/g, '').slice(0, 60);
    const displayName = String(body.display_name || 'Quản trị viên').trim().slice(0, 80);
    const password = String(body.password || '');
    if (username.length < 3) return res.status(400).json({ error: 'Tên đăng nhập tối thiểu 3 ký tự.' });
    if (password.length < 10) return res.status(400).json({ error: 'Mật khẩu quản trị cần ít nhất 10 ký tự.' });
    const salt = randomBytes(16).toString('hex');
    const hash = hashPassword(password, salt);
    const user = {
      id: seq.user++,
      username,
      display_name: displayName,
      email: '',
      role: 'super_admin',
      password_salt: salt,
      password_hash: hash,
      active: 1,
      last_login: nowStr(),
      created: nowStr(),
    };
    usersStore.push(user);
    const token = createDbSession(user.id, ip, ua);
    logAudit(user, 'auth.setup', `user:${user.id}`, 'Khởi tạo tài khoản Super Admin đầu tiên', ip);
    setCookie(req, res, 'xt_sid', token, SESSION_TTL_MS / 1000);
    return res.json({ ok: true });
  }

  if (apiPath === 'login' && isPost) {
    if (mode === 'setup') return res.status(503).json({ error: 'Chưa thiết lập tài khoản quản trị.' });
    if (isRateLimited(`login:${ip}`, 6)) return res.status(429).json({ error: 'Sai quá nhiều lần. Vui lòng thử lại sau 15 phút.' });
    const username = String(body.username || '').trim().toLowerCase();
    const password = String(body.password || '');

    if (mode === 'db') {
      const user = username ? usersStore.find((u) => u.username === username) : usersStore[0];
      if (!user || !user.active || !safeEqualHex(hashPassword(password, user.password_salt), user.password_hash)) {
        return res.status(401).json({ error: 'Tài khoản hoặc mật khẩu không đúng.' });
      }
      user.last_login = nowStr();
      const token = createDbSession(user.id, ip, ua);
      logAudit(user, 'auth.login', `user:${user.id}`, 'Đăng nhập quản trị thành công', ip);
      setCookie(req, res, 'xt_sid', token, SESSION_TTL_MS / 1000);
      return res.json({ ok: true });
    }

    if (process.env.ADMIN_HASH && process.env.ADMIN_SALT && process.env.SESSION_SECRET) {
      if (!safeEqualHex(hashPassword(password, process.env.ADMIN_SALT), process.env.ADMIN_HASH)) {
        return res.status(401).json({ error: 'Mật khẩu không đúng.' });
      }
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
      },
      webhookConfigured: Boolean(process.env.WEBHOOK_URL && isSafeWebhookUrl(process.env.WEBHOOK_URL)),
    });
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

  if (apiPath === 'admin/users' && !isPost) {
    if (deny('users')) return;
    return res.json(usersStore.map(({ password_salt, password_hash, ...safe }) => safe));
  }

  if (apiPath === 'admin/users' && isPost) {
    if (deny('users')) return;
    const id = Number(body.id || 0);
    const username = String(body.username || '').trim().toLowerCase().replace(/[^a-z0-9._-]/g, '').slice(0, 60);
    const displayName = String(body.display_name || '').trim().slice(0, 80);
    const email = String(body.email || '').trim().slice(0, 160);
    const roleRaw = String(body.role || 'content_manager');
    const role = USER_ROLES.includes(roleRaw) ? roleRaw : 'content_manager';
    const active = body.active === false || body.active === 0 ? 0 : 1;
    const password = String(body.password || '');

    if (id > 0) {
      if (id === user.id && (!active || role !== 'super_admin')) {
        return res.status(400).json({ error: 'Không thể tự khóa hoặc hạ quyền tài khoản đang đăng nhập.' });
      }
      const target = usersStore.find((u) => u.id === id);
      if (!target) return res.status(404).json({ error: 'Không tìm thấy tài khoản.' });
      if (password && password.length < 10) return res.status(400).json({ error: 'Mật khẩu mới cần ít nhất 10 ký tự.' });
      target.display_name = displayName || target.username;
      target.email = email;
      target.role = role;
      target.active = active;
      if (password) {
        target.password_salt = randomBytes(16).toString('hex');
        target.password_hash = hashPassword(password, target.password_salt);
      }
      if (!active) {
        for (const [k, s] of sessionsStore.entries()) if (s.userId === id) sessionsStore.delete(k);
      }
      logAudit(user, 'user.update', `user:${id}`, `role=${role}, active=${active}`, ip);
      return res.json({ ok: true });
    }
    if (username.length < 3 || password.length < 10) {
      return res.status(400).json({ error: 'Tên đăng nhập ≥ 3 ký tự và mật khẩu ≥ 10 ký tự.' });
    }
    if (usersStore.some((u) => u.username === username)) {
      return res.status(409).json({ error: 'Tên đăng nhập đã tồn tại.' });
    }
    const salt = randomBytes(16).toString('hex');
    usersStore.push({
      id: seq.user++,
      username,
      display_name: displayName || username,
      email,
      role,
      password_salt: salt,
      password_hash: hashPassword(password, salt),
      active: 1,
      last_login: '',
      created: nowStr(),
    });
    logAudit(user, 'user.create', username, `role=${role}`, ip);
    return res.json({ ok: true });
  }

  if (apiPath === 'admin/users/revoke' && isPost) {
    if (deny('users')) return;
    const id = Number(body.id);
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
  res.setHeader('Cache-Control', 'no-store');
  next();
});

app.use(express.static(path.join(__dirname, 'public'), { extensions: ['html'] }));

const SPA_ROUTE_RE = /^\/(?:products|services|plans|blog|about|contact|legal|solutions|p)(?:\/[^.]+)?\/?$/;
app.get(SPA_ROUTE_RE, (req, res) => {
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
