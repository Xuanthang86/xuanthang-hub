export const LEAD_STATUSES = [
  'Mới',
  'Đang tư vấn',
  'Đã báo giá',
  'Chốt',
  'Lưu trữ',
] as const;

export type LeadStatus = (typeof LEAD_STATUSES)[number];

export const CONTENT_KEYS = ['projects', 'plans', 'posts', 'pages', 'settings'] as const;
export type ContentKey = (typeof CONTENT_KEYS)[number];

export interface ValidatedLeadInput {
  name: string;
  contact: string;
  pick: string;
  note: string;
}

const cleanStr = (v: unknown, max: number): string =>
  String(v ?? '')
    .replace(/\u0000/g, '')
    .trim()
    .slice(0, max);

export function isValidContact(contact: string): boolean {
  if (!contact || contact.length < 5 || contact.length > 160) return false;
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(contact);
  const digits = contact.replace(/[^\d]/g, '');
  const phoneOk = digits.length >= 8 && digits.length <= 15 && /^[+\d\s().-]+$/.test(contact);
  const handleOk = /^(zalo[:\s]*)?@?[a-zA-Z0-9._-]{4,}$/i.test(contact) && !/\s/.test(contact);
  return emailOk || phoneOk || handleOk;
}

export function isSafeLinkUrl(raw: unknown, allowRelativeAsset = false): boolean {
  const s = String(raw ?? '').trim();
  if (!s) return true;
  if (allowRelativeAsset && /^\/assets\/[a-zA-Z0-9._-]+\.(jpg|jpeg|png|webp|svg)$/i.test(s)) {
    return true;
  }
  try {
    const parsed = new URL(s);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function isSafeWebhookUrl(raw: string): boolean {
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

export function validateLeadInput(
  body: Record<string, unknown>
): { ok: true; data: ValidatedLeadInput } | { ok: false; error: string } {
  const name = cleanStr(body.name, 120);
  const contact = cleanStr(body.contact, 160);
  const pick = cleanStr(body.pick, 160);
  const note = cleanStr(body.note, 1000);

  if (name.length < 2) return { ok: false, error: 'Vui lòng nhập họ tên (ít nhất 2 ký tự).' };
  if (!isValidContact(contact)) {
    return { ok: false, error: 'Vui lòng nhập SĐT, Zalo hoặc email hợp lệ.' };
  }
  return { ok: true, data: { name, contact, pick, note } };
}

export function validateLeadUpdate(
  body: Record<string, unknown>
): { ok: true; data: { id: number; status: LeadStatus; memo: string } } | { ok: false; error: string } {
  const id = Number(body.id);
  const status = String(body.status ?? '');
  const memo = cleanStr(body.memo, 1000);
  if (!Number.isInteger(id) || id <= 0) return { ok: false, error: 'Mã yêu cầu không hợp lệ.' };
  if (!LEAD_STATUSES.includes(status as LeadStatus)) {
    return { ok: false, error: 'Trạng thái không hợp lệ.' };
  }
  return { ok: true, data: { id, status: status as LeadStatus, memo } };
}

export function validateContentPayload(
  key: unknown,
  value: unknown
): { ok: true; key: ContentKey; value: unknown } | { ok: false; error: string } {
  if (!CONTENT_KEYS.includes(key as ContentKey)) {
    return { ok: false, error: 'Mục nội dung không hợp lệ.' };
  }
  const k = key as ContentKey;

  if (k === 'projects') {
    if (!Array.isArray(value) || value.length > 100) {
      return { ok: false, error: 'Danh sách dự án không hợp lệ.' };
    }
    const ids = new Set<string>();
    const out = [];
    for (const raw of value) {
      if (!raw || typeof raw !== 'object') return { ok: false, error: 'Dữ liệu dự án sai định dạng.' };
      const p = raw as Record<string, unknown>;
      const id = cleanStr(p.id, 60).toLowerCase().replace(/[^a-z0-9-_]/g, '');
      const title = cleanStr(p.title, 160);
      if (!id || !title) return { ok: false, error: 'Mỗi dự án cần có mã (id) và tiêu đề.' };
      if (ids.has(id)) return { ok: false, error: `Trùng mã dự án: ${id}` };
      ids.add(id);
      if (!isSafeLinkUrl(p.demo) || !isSafeLinkUrl(p.repo) || !isSafeLinkUrl(p.img, true)) {
        return { ok: false, error: `Đường dẫn ở dự án "${title}" phải bắt đầu bằng https:// hoặc /assets/.` };
      }
      out.push({
        id,
        group: cleanStr(p.group, 80) || 'Khác',
        title,
        desc: cleanStr(p.desc, 600),
        mods: Array.isArray(p.mods) ? p.mods.map((m) => cleanStr(m, 160)).filter(Boolean).slice(0, 30) : [],
        arch: cleanStr(p.arch, 240),
        fit: cleanStr(p.fit, 400),
        repo: cleanStr(p.repo, 300),
        demo: cleanStr(p.demo, 300),
        img: cleanStr(p.img, 300),
        imgNote: cleanStr(p.imgNote, 80),
        pin: Boolean(p.pin),
        hidden: Boolean(p.hidden),
      });
    }
    return { ok: true, key: k, value: out };
  }

  if (k === 'plans') {
    if (!Array.isArray(value) || value.length > 20) {
      return { ok: false, error: 'Danh sách gói không hợp lệ.' };
    }
    const out = [];
    for (const raw of value) {
      if (!raw || typeof raw !== 'object') return { ok: false, error: 'Dữ liệu gói sai định dạng.' };
      const x = raw as Record<string, unknown>;
      const name = cleanStr(x.name, 80);
      if (!name) return { ok: false, error: 'Mỗi gói cần có tên.' };
      out.push({
        name,
        price: cleanStr(x.price, 80) || 'Liên hệ',
        features: cleanStr(x.features, 1500),
        hot: Boolean(x.hot),
      });
    }
    return { ok: true, key: k, value: out };
  }

  if (k === 'posts') {
    if (!Array.isArray(value) || value.length > 200) {
      return { ok: false, error: 'Danh sách bài viết không hợp lệ.' };
    }
    const out: Array<{
      id: string;
      title: string;
      date: string;
      excerpt: string;
      body: string;
      published: boolean;
    }> = [];
    for (const raw of value) {
      if (!raw || typeof raw !== 'object') return { ok: false, error: 'Dữ liệu bài viết sai định dạng.' };
      const x = raw as Record<string, unknown>;
      const title = cleanStr(x.title, 200);
      if (!title) return { ok: false, error: 'Mỗi bài viết cần có tiêu đề.' };
      const id: string =
        cleanStr(x.id, 80).toLowerCase().replace(/[^a-z0-9-_]/g, '') ||
        `bai-${out.length + 1}`;
      out.push({
        id,
        title,
        date: cleanStr(x.date, 20),
        excerpt: cleanStr(x.excerpt, 360),
        body: cleanStr(x.body, 8000),
        published: Boolean(x.published),
      });
    }
    return { ok: true, key: k, value: out };
  }

  if (k === 'pages') {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      return { ok: false, error: 'Dữ liệu trang pháp lý không hợp lệ.' };
    }
    const entries = Object.entries(value as Record<string, unknown>).slice(0, 20);
    const out: Record<string, string> = {};
    for (const [pk, pv] of entries) {
      const ck = cleanStr(pk, 120);
      if (ck) out[ck] = cleanStr(pv, 8000);
    }
    return { ok: true, key: k, value: out };
  }

  // settings
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return { ok: false, error: 'Dữ liệu cài đặt không hợp lệ.' };
  }
  const s = value as Record<string, unknown>;
  const domain = cleanStr(s.domain, 200);
  if (domain && !isSafeLinkUrl(domain)) {
    return { ok: false, error: 'Domain phải bắt đầu bằng https://' };
  }
  const email = cleanStr(s.email, 160);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    return { ok: false, error: 'Email liên hệ không hợp lệ.' };
  }
  return {
    ok: true,
    key: k,
    value: {
      name: cleanStr(s.name, 80) || 'Xuân Thắng',
      tagline: cleanStr(s.tagline, 200),
      zalo: cleanStr(s.zalo, 30),
      email,
      domain: domain || 'https://xuanthang.io.vn',
    },
  };
}
