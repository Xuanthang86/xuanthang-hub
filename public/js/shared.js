export const LEAD_STATUSES = [
  'Mới',
  'Đang tư vấn',
  'Đã báo giá',
  'Chốt',
  'Lưu trữ',
];

export const CONTENT_KEYS = ['projects', 'plans', 'posts', 'pages', 'settings'];

export const cleanStr = (v, max) =>
  String(v ?? '')
    .replace(/\u0000/g, '')
    .trim()
    .slice(0, max);

export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function isValidContact(contact) {
  if (!contact || contact.length < 5 || contact.length > 160) return false;
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(contact);
  const digits = contact.replace(/[^\d]/g, '');
  const phoneOk =
    digits.length >= 8 && digits.length <= 15 && /^[+\d\s().-]+$/.test(contact);
  const handleOk =
    /^(zalo[:\s]*)?@?[a-zA-Z0-9._-]{4,}$/i.test(contact) && !/\s/.test(contact);
  return emailOk || phoneOk || handleOk;
}

export function isSafeLinkUrl(raw, allowRelativeAsset = false) {
  const s = String(raw ?? '').trim();
  if (!s) return true;
  if (
    allowRelativeAsset &&
    /^\/assets\/[a-zA-Z0-9._-]+\.(jpg|jpeg|png|webp|svg)$/i.test(s)
  ) {
    return true;
  }
  try {
    return new URL(s).protocol === 'https:';
  } catch {
    return false;
  }
}

export function safeHref(raw, allowRelativeAsset = false) {
  const s = String(raw ?? '').trim();
  return s && isSafeLinkUrl(s, allowRelativeAsset) ? s : '';
}

export function isSafeWebhookUrl(raw) {
  if (!raw) return false;
  try {
    const u = new URL(raw);
    if (u.protocol !== 'https:') return false;
    const host = u.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host === '169.254.169.254' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
      host.endsWith('.internal') ||
      host.endsWith('.local')
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function validateLeadInput(body) {
  const name = cleanStr(body?.name, 120);
  const contact = cleanStr(body?.contact, 160);
  const pick = cleanStr(body?.pick, 160);
  const note = cleanStr(body?.note, 1000);
  if (name.length < 2) {
    return { ok: false, error: 'Vui lòng nhập họ tên (ít nhất 2 ký tự).' };
  }
  if (!isValidContact(contact)) {
    return { ok: false, error: 'Vui lòng nhập SĐT, Zalo hoặc email hợp lệ.' };
  }
  return { ok: true, data: { name, contact, pick, note } };
}

export function validateLeadUpdate(body) {
  const id = Number(body?.id);
  const status = String(body?.status ?? '');
  const memo = cleanStr(body?.memo, 1000);
  if (!Number.isInteger(id) || id <= 0) {
    return { ok: false, error: 'Mã yêu cầu không hợp lệ.' };
  }
  if (!LEAD_STATUSES.includes(status)) {
    return { ok: false, error: 'Trạng thái không hợp lệ.' };
  }
  return { ok: true, data: { id, status, memo } };
}

export function validateContentPayload(key, value) {
  if (!CONTENT_KEYS.includes(key)) {
    return { ok: false, error: 'Mục nội dung không hợp lệ.' };
  }

  if (key === 'projects') {
    if (!Array.isArray(value) || value.length > 100) {
      return { ok: false, error: 'Danh sách dự án không hợp lệ.' };
    }
    const ids = new Set();
    const out = [];
    for (const raw of value) {
      if (!raw || typeof raw !== 'object') {
        return { ok: false, error: 'Dữ liệu dự án sai định dạng.' };
      }
      const id = cleanStr(raw.id, 60)
        .toLowerCase()
        .replace(/[^a-z0-9-_]/g, '');
      const title = cleanStr(raw.title, 160);
      if (!id || !title) {
        return { ok: false, error: 'Mỗi dự án cần có mã (id) và tiêu đề.' };
      }
      if (ids.has(id)) {
        return { ok: false, error: `Trùng mã dự án: ${id}` };
      }
      ids.add(id);
      if (
        !isSafeLinkUrl(raw.demo) ||
        !isSafeLinkUrl(raw.repo) ||
        !isSafeLinkUrl(raw.img, true)
      ) {
        return {
          ok: false,
          error: `Đường dẫn ở dự án "${title}" phải bắt đầu bằng https:// hoặc /assets/.`,
        };
      }
      out.push({
        id,
        group: cleanStr(raw.group, 80) || 'Khác',
        title,
        desc: cleanStr(raw.desc, 600),
        mods: Array.isArray(raw.mods)
          ? raw.mods
              .map((m) => cleanStr(m, 160))
              .filter(Boolean)
              .slice(0, 30)
          : [],
        arch: cleanStr(raw.arch, 240),
        fit: cleanStr(raw.fit, 400),
        repo: cleanStr(raw.repo, 300),
        demo: cleanStr(raw.demo, 300),
        img: cleanStr(raw.img, 300),
        imgNote: cleanStr(raw.imgNote, 80),
        pin: Boolean(raw.pin),
        hidden: Boolean(raw.hidden),
      });
    }
    return { ok: true, key, value: out };
  }

  if (key === 'plans') {
    if (!Array.isArray(value) || value.length > 20) {
      return { ok: false, error: 'Danh sách gói không hợp lệ.' };
    }
    const out = [];
    for (const raw of value) {
      if (!raw || typeof raw !== 'object') {
        return { ok: false, error: 'Dữ liệu gói sai định dạng.' };
      }
      const name = cleanStr(raw.name, 80);
      if (!name) return { ok: false, error: 'Mỗi gói cần có tên.' };
      out.push({
        name,
        price: cleanStr(raw.price, 80) || 'Liên hệ',
        features: cleanStr(raw.features, 1500),
        hot: Boolean(raw.hot),
      });
    }
    return { ok: true, key, value: out };
  }

  if (key === 'posts') {
    if (!Array.isArray(value) || value.length > 200) {
      return { ok: false, error: 'Danh sách bài viết không hợp lệ.' };
    }
    const out = [];
    for (const raw of value) {
      if (!raw || typeof raw !== 'object') {
        return { ok: false, error: 'Dữ liệu bài viết sai định dạng.' };
      }
      const title = cleanStr(raw.title, 200);
      if (!title) return { ok: false, error: 'Mỗi bài viết cần có tiêu đề.' };
      const id =
        cleanStr(raw.id, 80)
          .toLowerCase()
          .replace(/[^a-z0-9-_]/g, '') || `bai-${out.length + 1}`;
      out.push({
        id,
        title,
        date: cleanStr(raw.date, 20),
        excerpt: cleanStr(raw.excerpt, 360),
        body: cleanStr(raw.body, 8000),
        published: Boolean(raw.published),
      });
    }
    return { ok: true, key, value: out };
  }

  if (key === 'pages') {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      return { ok: false, error: 'Dữ liệu trang pháp lý không hợp lệ.' };
    }
    const out = {};
    for (const [pk, pv] of Object.entries(value).slice(0, 20)) {
      const ck = cleanStr(pk, 120);
      if (ck) out[ck] = cleanStr(pv, 8000);
    }
    return { ok: true, key, value: out };
  }

  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return { ok: false, error: 'Dữ liệu cài đặt không hợp lệ.' };
  }
  const domain = cleanStr(value.domain, 200);
  if (domain && !isSafeLinkUrl(domain)) {
    return { ok: false, error: 'Domain phải bắt đầu bằng https://' };
  }
  const email = cleanStr(value.email, 160);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    return { ok: false, error: 'Email liên hệ không hợp lệ.' };
  }
  return {
    ok: true,
    key,
    value: {
      name: cleanStr(value.name, 80) || 'Xuân Thắng',
      tagline: cleanStr(value.tagline, 200),
      zalo: cleanStr(value.zalo, 30),
      email,
      domain: domain || 'https://xuanthang.io.vn',
    },
  };
}

export async function apiFetch(endpoint, body = undefined) {
  const opts = {
    credentials: 'same-origin',
    headers: { 'X-Requested-With': 'xuanthang-hub' },
  };
  if (body !== undefined) {
    opts.method = 'POST';
    opts.headers['Content-Type'] = 'application/json';
    opts.body = JSON.stringify(body);
  }
  return fetch(`/api/${endpoint}`, opts);
}

export async function loadSiteData() {
  const [seedRes, savedRes] = await Promise.all([
    fetch('/data/projects.config.json', { cache: 'no-store' }),
    fetch('/api/content', { cache: 'no-store' }).catch(() => null),
  ]);
  const seed = await seedRes.json();
  const saved = savedRes && savedRes.ok ? await savedRes.json().catch(() => ({})) : {};
  return {
    ...seed,
    ...saved,
    settings: { ...seed.settings, ...(saved.settings || {}) },
  };
}

export function formatDateVi(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso).slice(0, 10);
  return d.toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}
