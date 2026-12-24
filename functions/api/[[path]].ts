interface Env { DB: D1Database; SESSION_SECRET: string; ADMIN_SALT: string; ADMIN_HASH: string; WEBHOOK_URL?: string }
const enc = new TextEncoder();
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const json = (d: unknown, status = 200, h: Record<string, string> = {}) => Response.json(d, { status, headers: { 'Cache-Control': 'no-store', ...h } });
async function sign(data: string, secret: string) {
  const k = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', k, enc.encode(data)));
}
async function hash(pw: string, salt: string) {
  const k = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations: 100000 }, k, 256));
}
async function limited(env: Env, key: string, max: number) {
  const slot = Math.floor(Date.now() / 900000);
  const r = await env.DB.prepare('INSERT INTO hits VALUES(?,1) ON CONFLICT(k) DO UPDATE SET n=n+1 RETURNING n').bind(`${key}:${slot}`).first<{ n: number }>();
  return (r?.n ?? 0) > max;
}
export const onRequest: PagesFunction<Env> = async ({ request: req, env, waitUntil }) => {
  const url = new URL(req.url), path = url.pathname.slice(5), post = req.method === 'POST';
  const ip = req.headers.get('CF-Connecting-IP') ?? 'local';
  if (post && req.headers.get('Origin') !== url.origin) return json({ error: 'Sai nguồn' }, 403);
  const body: Record<string, any> = post ? await req.json<Record<string, any>>().catch(() => ({})) : {};

  if (path === 'content' && !post) {
    const { results } = await env.DB.prepare('SELECT k,v FROM content').all<{ k: string; v: string }>();
    return json(Object.fromEntries(results.map(r => [r.k, JSON.parse(r.v)])));
  }
  if (path === 'leads' && post) {
    if (await limited(env, 'lead:' + ip, 5)) return json({ error: 'Thử lại sau' }, 429);
    const [name, contact, pick, note] = ['name', 'contact', 'pick', 'note'].map(f => String(body[f] ?? '').trim().slice(0, 1000));
    if (!name || !contact) return json({ error: 'Thiếu thông tin' }, 400);
    await env.DB.prepare('INSERT INTO leads(name,contact,pick,note) VALUES(?,?,?,?)').bind(name, contact, pick, note).run();
    if (env.WEBHOOK_URL) waitUntil(fetch(env.WEBHOOK_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: `Yêu cầu mới: ${name}, ${contact}, ${pick}` }) }));
    return json({ ok: true });
  }
  if (!env.SESSION_SECRET || !env.ADMIN_HASH) return json({ error: 'Chưa cấu hình quản trị' }, 503);
  if (path === 'login' && post) {
    if (await limited(env, 'login:' + ip, 5)) return json({ error: 'Sai quá nhiều lần, thử lại sau 15 phút' }, 429);
    if (await hash(String(body.password ?? ''), env.ADMIN_SALT) !== env.ADMIN_HASH) return json({ error: 'Sai mật khẩu' }, 401);
    const exp = String(Date.now() + 28800000);
    return json({ ok: true }, 200, { 'Set-Cookie': `s=${exp}.${await sign(exp, env.SESSION_SECRET)}; HttpOnly; Secure; SameSite=Strict; Path=/api; Max-Age=28800` });
  }
  const [, exp, sig] = req.headers.get('Cookie')?.match(/(?:^|; )s=(\d+)\.([a-f0-9]+)/) ?? [];
  if (!exp || Number(exp) < Date.now() || sig !== await sign(exp, env.SESSION_SECRET)) return json({ error: 'Cần đăng nhập' }, 401);

  if (path === 'admin/leads') return json((await env.DB.prepare('SELECT * FROM leads ORDER BY id DESC LIMIT 500').all()).results);
  if (path === 'admin/lead' && post) {
    await env.DB.prepare('UPDATE leads SET status=?,memo=? WHERE id=?').bind(String(body.status), String(body.memo), Number(body.id)).run();
    return json({ ok: true });
  }
  if (path === 'admin/content' && post) {
    const list = ['projects', 'plans', 'posts'].includes(body.key);
    if (!(list ? Array.isArray(body.value) : ['pages', 'settings'].includes(body.key) && body.value && typeof body.value === 'object')) return json({ error: 'Dữ liệu sai' }, 400);
    await env.DB.prepare('INSERT OR REPLACE INTO content VALUES(?,?)').bind(body.key, JSON.stringify(body.value)).run();
    return json({ ok: true });
  }
  if (path === 'admin/csv') {
    const { results } = await env.DB.prepare('SELECT * FROM leads ORDER BY id DESC').all();
    const cell = (v: unknown) => `"${String(v ?? '').replace(/^[=+\-@\t\r]/, "'$&").replace(/"/g, '""')}"`;
    const rows = results.map(r => Object.values(r).map(cell).join(','));
    return new Response('\uFEFFid,name,contact,pick,note,status,memo,created\n' + rows.join('\n'), { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename=leads.csv' } });
  }
  return json({ error: 'Không tìm thấy' }, 404);
};
