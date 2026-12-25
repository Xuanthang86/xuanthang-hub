export const LEAD_STATUSES = [
  'Mới',
  'Đã tiếp nhận',
  'Đang tư vấn',
  'Đang khảo sát',
  'Đã báo giá',
  'Đang thương lượng',
  'Chốt',
  'Không tiếp tục',
  'Lưu trữ',
] as const;

export type LeadStatus = (typeof LEAD_STATUSES)[number];

export const PROJECT_STATUSES = [
  'Đang phát triển',
  'Đã triển khai',
  'Đang vận hành',
  'Tạm ẩn',
] as const;

export const PLAN_COMPARE_VALUES = [
  'Có sẵn',
  'Có giới hạn',
  'Tùy chọn mở rộng',
  'Báo giá riêng',
] as const;

export const PLAN_COMPARE_ROWS = [
  { key: 'publicSite', label: 'Website Public hoàn chỉnh' },
  { key: 'pages', label: 'Số lượng / nhóm trang' },
  { key: 'responsive', label: 'Giao diện Responsive (đa thiết bị)' },
  { key: 'cms', label: 'Hệ thống quản trị nội dung (CMS)' },
  { key: 'contactForm', label: 'Biểu mẫu liên hệ & tư vấn' },
  { key: 'leadMgmt', label: 'Tiếp nhận & xem yêu cầu tư vấn' },
  { key: 'seo', label: 'SEO (title, meta, sitemap, robots)' },
  { key: 'media', label: 'Quản lý hình ảnh / Media' },
  { key: 'blog', label: 'Chuyên mục Kiến thức / Blog' },
  { key: 'crm', label: 'Quản lý khách hàng tiềm năng (CRM)' },
  { key: 'products', label: 'Quản lý sản phẩm / dịch vụ' },
  { key: 'orders', label: 'Giỏ hàng & quản lý đơn hàng' },
  { key: 'rbac', label: 'Phân quyền nhiều vai trò (RBAC)' },
  { key: 'integrations', label: 'Tích hợp API / AI / Webhook' },
  { key: 'analytics', label: 'Thống kê & báo cáo' },
  { key: 'support', label: 'Bảo trì & hỗ trợ sau triển khai' },
] as const;

export const USER_ROLES = [
  'super_admin',
  'admin',
  'content_manager',
  'sales',
] as const;

export type UserRole = (typeof USER_ROLES)[number];

export const ROLE_RANKS: Record<UserRole, number> = {
  super_admin: 3,
  admin: 2,
  content_manager: 1,
  sales: 1,
};

export const ROLE_PERMISSIONS: Record<UserRole, readonly string[]> = {
  super_admin: ['dashboard', 'analytics', 'content', 'media', 'leads', 'leads_delete', 'users', 'audit', 'backup', 'restore'],
  admin: ['dashboard', 'analytics', 'content', 'media', 'leads', 'leads_delete', 'users', 'audit', 'backup'],
  content_manager: ['dashboard', 'analytics', 'content', 'media'],
  sales: ['dashboard', 'analytics', 'leads'],
};

export const ANALYTICS_EVENT_TYPES = [
  'pageview',
  'service_view',
  'solution_view',
  'plan_view',
  'project_view',
  'post_view',
  'cta_click',
  'form_start',
  'form_submit',
] as const;

export type AnalyticsEventType = (typeof ANALYTICS_EVENT_TYPES)[number];

export function sanitizeAnalyticsPath(raw: unknown): string {
  const s = String(raw ?? '').replace(/\u0000/g, '').trim().slice(0, 200).split('?')[0].split('#')[0];
  if (!s.startsWith('/') || s.startsWith('/admin') || s.startsWith('/api')) return '';
  return s.replace(/\/+$/, '') || '/';
}

export function extractReferrerDomain(raw: unknown, selfHost = ''): string {
  const s = String(raw ?? '').trim().slice(0, 300);
  if (!s) return '';
  try {
    const u = new URL(s);
    const host = u.hostname.toLowerCase().replace(/^www\./, '');
    const self = String(selfHost || '').toLowerCase().replace(/^www\./, '');
    if (!host || (self && host === self)) return '';
    return host.slice(0, 120);
  } catch {
    return '';
  }
}

export function classifyTrafficSource(
  refDomain: string
): 'direct' | 'organic' | 'facebook' | 'zalo' | 'social' | 'referral' | 'unknown' {
  const d = String(refDomain || '').toLowerCase();
  if (!d) return 'direct';
  if (/(^|\.)google\.|bing\.com|duckduckgo\.com|yahoo\.com|coccoc\.com|baidu\.com|yandex\./.test(d)) return 'organic';
  if (/(^|\.)facebook\.com|fb\.com|fb\.me|l\.facebook\.com|m\.facebook\.com/.test(d)) return 'facebook';
  if (/(^|\.)zalo\.me|chat\.zalo\.me|zaloapp\.com/.test(d)) return 'zalo';
  if (/(^|\.)tiktok\.com|youtube\.com|youtu\.be|instagram\.com|linkedin\.com|t\.co|x\.com|twitter\.com|threads\.net|reddit\.com/.test(d)) return 'social';
  return 'referral';
}

export function detectDeviceCategory(ua: string): 'desktop' | 'tablet' | 'mobile' {
  const s = String(ua || '').toLowerCase();
  if (/ipad|tablet|playbook|silk|(android(?!.*mobile))/.test(s)) return 'tablet';
  if (/mobile|iphone|ipod|android|blackberry|opera mini|iemobile|wpdesktop/.test(s)) return 'mobile';
  return 'desktop';
}

export function isBotUserAgent(ua: string): boolean {
  const s = String(ua || '').toLowerCase();
  if (!s || s.length < 10) return true;
  return /bot|crawler|spider|slurp|lighthouse|headlesschrome|pingdom|uptime|pagespeed|facebookexternalhit|bingpreview|ahrefs|semrush|mj12bot|curl\/|wget\/|python-requests/.test(s);
}

export function validateAnalyticsEvent(
  body: Record<string, unknown>
):
  | {
      ok: true;
      data: {
        event_type: AnalyticsEventType;
        path: string;
        label: string;
        referrer: string;
        session_id: string;
        is_landing: number;
      };
    }
  | { ok: false; error: string } {
  const eventType = cleanStr(body.event_type, 30);
  if (!(ANALYTICS_EVENT_TYPES as readonly string[]).includes(eventType)) {
    return { ok: false, error: 'Loại sự kiện không hợp lệ.' };
  }
  const path = sanitizeAnalyticsPath(body.path);
  if (!path) return { ok: false, error: 'Đường dẫn sự kiện không hợp lệ.' };
  const label = cleanStr(body.label, 100);
  const referrer = cleanStr(body.referrer, 300);
  const sessionId = cleanStr(body.session_id, 64).replace(/[^a-zA-Z0-9_-]/g, '');
  if (sessionId.length < 8) return { ok: false, error: 'Phiên thống kê không hợp lệ.' };
  return {
    ok: true,
    data: {
      event_type: eventType as AnalyticsEventType,
      path,
      label,
      referrer,
      session_id: sessionId,
      is_landing: body.is_landing === true || body.is_landing === 1 ? 1 : 0,
    },
  };
}

export function hasPermission(role: UserRole, perm: string): boolean {
  return (ROLE_PERMISSIONS[role] || []).includes(perm);
}

export const CONTENT_KEYS = [
  'settings',
  'home',
  'capabilities',
  'projects',
  'solutions',
  'services',
  'plans',
  'process',
  'posts',
  'pages',
] as const;

export type ContentKey = (typeof CONTENT_KEYS)[number];

const cleanStr = (v: unknown, max: number): string =>
  String(v ?? '')
    .replace(/\u0000/g, '')
    .trim()
    .slice(0, max);

const cleanSlug = (v: unknown, max = 80): string =>
  cleanStr(v, max)
    .toLowerCase()
    .replace(/[^a-z0-9-_]/g, '');

export function isValidContact(contact: string): boolean {
  if (!contact || contact.length < 5 || contact.length > 160) return false;
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(contact);
  const digits = contact.replace(/[^\d]/g, '');
  const phoneOk =
    digits.length >= 8 && digits.length <= 15 && /^[+\d\s().-]+$/.test(contact);
  const handleOk =
    /^(zalo[:\s]*)?@?[a-zA-Z0-9._-]{4,}$/i.test(contact) && !/\s/.test(contact);
  return emailOk || phoneOk || handleOk;
}

export function isSafeLinkUrl(raw: unknown, allowRelativeAsset = false): boolean {
  const s = String(raw ?? '').trim();
  if (!s) return true;
  if (
    allowRelativeAsset &&
    !s.includes('..') &&
    /^\/assets\/(?:[a-zA-Z0-9._-]+\/)?[a-zA-Z0-9._-]+\.(jpg|jpeg|png|webp|svg|ico)$/i.test(s)
  ) {
    return true;
  }
  try {
    return new URL(s).protocol === 'https:';
  } catch {
    return false;
  }
}

export const MAX_LOGO_DATA_URI_LEN = 220000;
const SAFE_RASTER_DATA_URI_RE = /^data:image\/(png|webp|jpeg);base64,[A-Za-z0-9+/=]+$/;

export function isSafeLogoAsset(raw: unknown): boolean {
  const s = String(raw ?? '').trim();
  if (!s) return true;
  if (s.startsWith('data:')) {
    return s.length <= MAX_LOGO_DATA_URI_LEN && SAFE_RASTER_DATA_URI_RE.test(s);
  }
  return s.length <= 300 && isSafeLinkUrl(s, true);
}

export function isValidHexColor(raw: unknown): boolean {
  const s = String(raw ?? '').trim();
  return !s || /^#[0-9a-fA-F]{6}$/.test(s);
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

export interface ValidatedLeadInput {
  name: string;
  contact: string;
  phone: string;
  zalo: string;
  email: string;
  customer_type: string;
  industry: string;
  pick: string;
  budget: string;
  timeline: string;
  note: string;
  consent: number;
}

export function validateLeadInput(
  body: Record<string, unknown>
): { ok: true; data: ValidatedLeadInput } | { ok: false; error: string } {
  const name = cleanStr(body.name, 120);
  const phone = cleanStr(body.phone, 40);
  const zalo = cleanStr(body.zalo, 40);
  const email = cleanStr(body.email, 160);
  const contact = cleanStr(body.contact || phone || zalo || email, 160);
  const customer_type = cleanStr(body.customer_type, 60);
  const industry = cleanStr(body.industry, 120);
  const pick = cleanStr(body.pick, 160);
  const budget = cleanStr(body.budget, 80);
  const timeline = cleanStr(body.timeline, 80);
  const note = cleanStr(body.note, 1500);
  const consent = body.consent === true || body.consent === 1 || body.consent === 'true' ? 1 : 0;

  if (name.length < 2) {
    return { ok: false, error: 'Vui lòng nhập họ tên (ít nhất 2 ký tự).' };
  }
  if (!isValidContact(contact)) {
    return { ok: false, error: 'Vui lòng nhập SĐT, Zalo hoặc email hợp lệ.' };
  }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    return { ok: false, error: 'Địa chỉ email không hợp lệ.' };
  }
  if (!consent) {
    return { ok: false, error: 'Vui lòng đồng ý chính sách bảo mật để gửi yêu cầu.' };
  }
  return {
    ok: true,
    data: {
      name,
      contact,
      phone,
      zalo,
      email,
      customer_type,
      industry,
      pick,
      budget,
      timeline,
      note,
      consent,
    },
  };
}

export function validateLeadUpdate(
  body: Record<string, unknown>
):
  | { ok: true; data: { id: number; status: LeadStatus; memo: string; assigned_to: string } }
  | { ok: false; error: string } {
  const id = Number(body.id);
  const status = String(body.status ?? '');
  const memo = cleanStr(body.memo, 1500);
  const assigned_to = cleanStr(body.assigned_to, 80);
  if (!Number.isInteger(id) || id <= 0) {
    return { ok: false, error: 'Mã yêu cầu không hợp lệ.' };
  }
  if (!LEAD_STATUSES.includes(status as LeadStatus)) {
    return { ok: false, error: 'Trạng thái không hợp lệ.' };
  }
  return { ok: true, data: { id, status: status as LeadStatus, memo, assigned_to } };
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
    const out: Array<Record<string, unknown>> = [];
    for (const raw of value) {
      if (!raw || typeof raw !== 'object') return { ok: false, error: 'Dữ liệu dự án sai định dạng.' };
      const p = raw as Record<string, unknown>;
      const id = cleanSlug(p.id, 60);
      const title = cleanStr(p.title, 160);
      if (!id || !title) return { ok: false, error: 'Mỗi dự án cần có mã (id) và tiêu đề.' };
      if (ids.has(id)) return { ok: false, error: `Trùng mã dự án: ${id}` };
      ids.add(id);
      if (!isSafeLinkUrl(p.demo) || !isSafeLinkUrl(p.repo) || !isSafeLinkUrl(p.img, true)) {
        return { ok: false, error: `Đường dẫn ở dự án "${title}" phải bắt đầu bằng https:// hoặc /assets/.` };
      }
      const statusRaw = cleanStr(p.status, 40);
      const status = (PROJECT_STATUSES as readonly string[]).includes(statusRaw)
        ? statusRaw
        : 'Đang phát triển';
      out.push({
        id,
        group: cleanStr(p.group, 80) || 'Khác',
        status,
        title,
        desc: cleanStr(p.desc, 600),
        detail: cleanStr(p.detail, 4000),
        mods: Array.isArray(p.mods)
          ? p.mods.map((m) => cleanStr(m, 160)).filter(Boolean).slice(0, 30)
          : [],
        arch: cleanStr(p.arch, 240),
        fit: cleanStr(p.fit, 400),
        repo: cleanStr(p.repo, 300),
        demo: cleanStr(p.demo, 300),
        img: cleanStr(p.img, 300),
        imgNote: cleanStr(p.imgNote, 80),
        order: Number.isFinite(Number(p.order)) ? Number(p.order) : out.length + 1,
        pin: Boolean(p.pin),
        hidden: Boolean(p.hidden),
      });
    }
    return { ok: true, key: k, value: out };
  }

  if (k === 'solutions') {
    if (!Array.isArray(value) || value.length > 50) {
      return { ok: false, error: 'Danh sách giải pháp không hợp lệ.' };
    }
    const out: Array<Record<string, unknown>> = [];
    const ids = new Set<string>();
    for (const raw of value) {
      if (!raw || typeof raw !== 'object') return { ok: false, error: 'Dữ liệu giải pháp sai định dạng.' };
      const s = raw as Record<string, unknown>;
      const id = cleanSlug(s.id, 80) || `giai-phap-${out.length + 1}`;
      const title = cleanStr(s.title, 160);
      if (!title) return { ok: false, error: 'Mỗi giải pháp cần có tiêu đề.' };
      if (ids.has(id)) return { ok: false, error: `Trùng mã giải pháp: ${id}` };
      ids.add(id);
      if (!isSafeLinkUrl(s.img, true)) {
        return { ok: false, error: `Ảnh giải pháp "${title}" không hợp lệ.` };
      }
      out.push({
        id,
        title,
        summary: cleanStr(s.summary, 400),
        benefits: cleanStr(s.benefits, 1000),
        features: Array.isArray(s.features)
          ? s.features.map((f) => cleanStr(f, 200)).filter(Boolean).slice(0, 30)
          : [],
        fit: cleanStr(s.fit, 400),
        scope: cleanStr(s.scope, 600),
        img: cleanStr(s.img, 300),
        seoTitle: cleanStr(s.seoTitle, 160),
        seoDescription: cleanStr(s.seoDescription, 320),
        order: Number.isFinite(Number(s.order)) ? Number(s.order) : out.length + 1,
        published: s.published !== false,
      });
    }
    return { ok: true, key: k, value: out };
  }

  if (k === 'services') {
    if (!Array.isArray(value) || value.length > 60) {
      return { ok: false, error: 'Danh sách dịch vụ không hợp lệ.' };
    }
    const ids = new Set<string>();
    const out: Array<Record<string, unknown>> = [];
    for (const raw of value) {
      if (!raw || typeof raw !== 'object') return { ok: false, error: 'Dữ liệu dịch vụ sai định dạng.' };
      const s = raw as Record<string, unknown>;
      const title = cleanStr(s.title, 160);
      if (!title) return { ok: false, error: 'Mỗi dịch vụ cần có tiêu đề.' };
      let id = cleanSlug(s.id, 80) || `dich-vu-${out.length + 1}`;
      if (ids.has(id)) id = `${id}-${out.length + 1}`;
      ids.add(id);
      if (!isSafeLinkUrl(s.img, true)) {
        return { ok: false, error: `Ảnh dịch vụ "${title}" không hợp lệ.` };
      }
      out.push({
        id,
        group: cleanStr(s.group, 80) || 'Thiết kế và phát triển website',
        title,
        desc: cleanStr(s.desc, 600),
        problem: cleanStr(s.problem, 1000),
        benefits: cleanStr(s.benefits, 1000),
        features: Array.isArray(s.features)
          ? s.features.map((f) => cleanStr(f, 200)).filter(Boolean).slice(0, 30)
          : [],
        fit: cleanStr(s.fit, 400),
        scope: cleanStr(s.scope, 600),
        processNote: cleanStr(s.processNote, 600),
        relatedPlans: Array.isArray(s.relatedPlans)
          ? s.relatedPlans.map((p) => cleanSlug(p, 60)).filter(Boolean).slice(0, 8)
          : [],
        img: cleanStr(s.img, 300),
        seoTitle: cleanStr(s.seoTitle, 160),
        seoDescription: cleanStr(s.seoDescription, 320),
        published: s.published !== false,
        order: Number.isFinite(Number(s.order)) ? Number(s.order) : out.length + 1,
      });
    }
    return { ok: true, key: k, value: out };
  }

  if (k === 'plans') {
    if (!Array.isArray(value) || value.length > 20) {
      return { ok: false, error: 'Danh sách gói không hợp lệ.' };
    }
    const out: Array<Record<string, unknown>> = [];
    for (const raw of value) {
      if (!raw || typeof raw !== 'object') return { ok: false, error: 'Dữ liệu gói sai định dạng.' };
      const x = raw as Record<string, unknown>;
      const name = cleanStr(x.name, 80);
      if (!name) return { ok: false, error: 'Mỗi gói cần có tên.' };
      const priceType = ['contact', 'fixed', 'range', 'from'].includes(String(x.priceType))
        ? String(x.priceType)
        : 'contact';
      const compareOut: Record<string, string> = {};
      if (x.compare && typeof x.compare === 'object' && !Array.isArray(x.compare)) {
        const rawCmp = x.compare as Record<string, unknown>;
        for (const row of PLAN_COMPARE_ROWS) {
          const val = cleanStr(rawCmp[row.key], 40);
          if ((PLAN_COMPARE_VALUES as readonly string[]).includes(val)) {
            compareOut[row.key] = val;
          }
        }
      }
      let pricingOut: { basePrice: number; discountPercent: number; vatPercent: number; items: Array<{ name: string; price: number; included: boolean }> } | undefined;
      if (x.pricing && typeof x.pricing === 'object' && !Array.isArray(x.pricing)) {
        const rp = x.pricing as Record<string, unknown>;
        const basePrice = Math.max(0, Math.round(Number(rp.basePrice) || 0));
        const discountPercent = Math.min(90, Math.max(0, Math.round((Number(rp.discountPercent) || 0) * 10) / 10));
        const vatRaw = rp.vatPercent !== undefined ? Number(rp.vatPercent) : 8;
        const vatPercent = Math.min(30, Math.max(0, Math.round((Number.isFinite(vatRaw) ? vatRaw : 0) * 10) / 10));
        const itemsOut = Array.isArray(rp.items)
          ? rp.items
              .filter((it): it is Record<string, unknown> => Boolean(it && typeof it === 'object' && cleanStr((it as Record<string, unknown>).name, 140)))
              .slice(0, 40)
              .map((it) => ({
                name: cleanStr(it.name, 140),
                price: Math.max(0, Math.round(Number(it.price) || 0)),
                included: it.included !== false,
              }))
          : [];
        pricingOut = { basePrice, discountPercent, vatPercent, items: itemsOut };
      }
      out.push({
        id: cleanSlug(x.id, 60) || `goi-${out.length + 1}`,
        name,
        desc: cleanStr(x.desc, 400),
        priceType,
        price: cleanStr(x.price, 80) || 'Liên hệ báo giá',
        coreFeatures: cleanStr(x.coreFeatures, 2000),
        extendedFeatures: cleanStr(x.extendedFeatures, 2000),
        features: cleanStr(x.features, 2500),
        compare: compareOut,
        ...(pricingOut ? { pricing: pricingOut } : {}),
        ctaLabel: cleanStr(x.ctaLabel, 80) || `Chọn gói ${name}`,
        hot: Boolean(x.hot),
        published: x.published !== false,
        order: Number.isFinite(Number(x.order)) ? Number(x.order) : out.length + 1,
      });
    }
    return { ok: true, key: k, value: out };
  }

  if (k === 'posts') {
    if (!Array.isArray(value) || value.length > 200) {
      return { ok: false, error: 'Danh sách bài viết không hợp lệ.' };
    }
    const out: Array<Record<string, unknown>> = [];
    for (const raw of value) {
      if (!raw || typeof raw !== 'object') return { ok: false, error: 'Dữ liệu bài viết sai định dạng.' };
      const x = raw as Record<string, unknown>;
      const title = cleanStr(x.title, 200);
      if (!title) return { ok: false, error: 'Mỗi bài viết cần có tiêu đề.' };
      if (!isSafeLinkUrl(x.img, true)) {
        return { ok: false, error: `Ảnh bài viết "${title}" không hợp lệ.` };
      }
      const id: string = cleanSlug(x.id, 80) || `bai-${out.length + 1}`;
      out.push({
        id,
        category: cleanStr(x.category, 80) || 'Kiến thức website',
        title,
        date: cleanStr(x.date, 20),
        img: cleanStr(x.img, 300),
        excerpt: cleanStr(x.excerpt, 360),
        body: cleanStr(x.body, 12000),
        seoTitle: cleanStr(x.seoTitle, 160),
        seoDescription: cleanStr(x.seoDescription, 320),
        published: Boolean(x.published),
      });
    }
    return { ok: true, key: k, value: out };
  }

  if (k === 'capabilities') {
    if (!Array.isArray(value) || value.length > 24) {
      return { ok: false, error: 'Danh sách năng lực không hợp lệ.' };
    }
    const out: Array<{ title: string; desc: string }> = [];
    for (const raw of value) {
      if (!raw || typeof raw !== 'object') continue;
      const c = raw as Record<string, unknown>;
      const title = cleanStr(c.title, 120);
      if (title) out.push({ title, desc: cleanStr(c.desc, 400) });
    }
    return { ok: true, key: k, value: out };
  }

  if (k === 'process') {
    if (!Array.isArray(value) || value.length > 16) {
      return { ok: false, error: 'Quy trình triển khai không hợp lệ.' };
    }
    const out: Array<{ step: string; title: string; desc: string }> = [];
    for (const raw of value) {
      if (!raw || typeof raw !== 'object') continue;
      const p = raw as Record<string, unknown>;
      const title = cleanStr(p.title, 120);
      if (title) {
        out.push({
          step: cleanStr(p.step, 10) || String(out.length + 1).padStart(2, '0'),
          title,
          desc: cleanStr(p.desc, 400),
        });
      }
    }
    return { ok: true, key: k, value: out };
  }

  if (k === 'home') {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      return { ok: false, error: 'Cấu hình trang chủ không hợp lệ.' };
    }
    const h = value as Record<string, unknown>;
    if (
      !isSafeLinkUrl(h.heroImageMain, true) ||
      !isSafeLinkUrl(h.heroImageSub1, true) ||
      !isSafeLinkUrl(h.heroImageSub2, true)
    ) {
      return { ok: false, error: 'Ảnh Hero phải bắt đầu bằng https:// hoặc /assets/.' };
    }
    const sections = Array.isArray(h.sections)
      ? h.sections
          .map((s) => {
            if (!s || typeof s !== 'object') return null;
            const item = s as Record<string, unknown>;
            const id = cleanSlug(item.id, 40);
            if (!id) return null;
            return {
              id,
              label: cleanStr(item.label, 80) || id,
              visible: item.visible !== false,
            };
          })
          .filter(Boolean)
      : [];
    return {
      ok: true,
      key: k,
      value: {
        heroKicker: cleanStr(h.heroKicker, 120),
        heroTitle: cleanStr(h.heroTitle, 200),
        heroLead: cleanStr(h.heroLead, 500),
        heroPrimaryCta: cleanStr(h.heroPrimaryCta, 60) || 'Khám phá dịch vụ',
        heroSecondaryCta: cleanStr(h.heroSecondaryCta, 60) || 'Nhận tư vấn xây dựng website',
        heroTertiaryCta: cleanStr(h.heroTertiaryCta, 60) || 'Xem dự án tham khảo',
        heroImageMain: cleanStr(h.heroImageMain, 300),
        heroImageSub1: cleanStr(h.heroImageSub1, 300),
        heroImageSub2: cleanStr(h.heroImageSub2, 300),
        maxHomeProjects: Math.min(6, Math.max(1, Math.round(Number(h.maxHomeProjects) || 3))),
        sections,
      },
    };
  }

  if (k === 'pages') {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      return { ok: false, error: 'Dữ liệu trang pháp lý không hợp lệ.' };
    }
    const out: Record<string, string> = {};
    for (const [pk, pv] of Object.entries(value as Record<string, unknown>).slice(0, 20)) {
      const ck = cleanStr(pk, 120);
      if (ck) out[ck] = cleanStr(pv, 10000);
    }
    return { ok: true, key: k, value: out };
  }

  // settings
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return { ok: false, error: 'Dữ liệu cài đặt không hợp lệ.' };
  }
  const s = value as Record<string, unknown>;
  const domain = cleanStr(s.domain, 200);
  if (domain && !isSafeLinkUrl(domain)) return { ok: false, error: 'Domain phải bắt đầu bằng https://' };
  const facebook = cleanStr(s.facebook, 300);
  if (facebook && !isSafeLinkUrl(facebook)) return { ok: false, error: 'Link Facebook phải bắt đầu bằng https://' };
  const logoUrl = cleanStr(s.logoUrl, MAX_LOGO_DATA_URI_LEN);
  const logoDarkUrl = cleanStr(s.logoDarkUrl, MAX_LOGO_DATA_URI_LEN);
  const logoMarkUrl = cleanStr(s.logoMarkUrl, MAX_LOGO_DATA_URI_LEN);
  const logoMarkLightUrl = cleanStr(s.logoMarkLightUrl, MAX_LOGO_DATA_URI_LEN);
  const logoStackedUrl = cleanStr(s.logoStackedUrl, MAX_LOGO_DATA_URI_LEN);
  const faviconUrl = cleanStr(s.faviconUrl, MAX_LOGO_DATA_URI_LEN);
  const appleTouchIconUrl = cleanStr(s.appleTouchIconUrl, MAX_LOGO_DATA_URI_LEN);
  const ogImage = cleanStr(s.ogImage, 300);
  if (
    !isSafeLogoAsset(logoUrl) ||
    !isSafeLogoAsset(logoDarkUrl) ||
    !isSafeLogoAsset(logoMarkUrl) ||
    !isSafeLogoAsset(logoMarkLightUrl) ||
    !isSafeLogoAsset(logoStackedUrl) ||
    !isSafeLogoAsset(faviconUrl) ||
    !isSafeLogoAsset(appleTouchIconUrl) ||
    !isSafeLinkUrl(ogImage, true)
  ) {
    return { ok: false, error: 'Đường dẫn ảnh logo/favicon/OG không hợp lệ (chỉ chấp nhận https://, /assets/ hoặc ảnh tải lên PNG/WebP/JPEG).' };
  }
  const colorFields = {
    primaryColor: cleanStr(s.primaryColor, 10),
    primaryHoverColor: cleanStr(s.primaryHoverColor, 10),
    cyanColor: cleanStr(s.cyanColor, 10),
    darkColor: cleanStr(s.darkColor, 10),
    headerStartColor: cleanStr(s.headerStartColor, 10),
    headerEndColor: cleanStr(s.headerEndColor, 10),
    footerStartColor: cleanStr(s.footerStartColor, 10),
    footerEndColor: cleanStr(s.footerEndColor, 10),
  };
  for (const hex of Object.values(colorFields)) {
    if (!isValidHexColor(hex)) {
      return { ok: false, error: 'Mã màu thương hiệu phải theo định dạng #RRGGBB.' };
    }
  }
  const email = cleanStr(s.email, 160);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    return { ok: false, error: 'Email liên hệ không hợp lệ.' };
  }
  const privacyContact = cleanStr(s.privacyContact, 160);
  return {
    ok: true,
    key: k,
    value: {
      name: cleanStr(s.name, 80) || 'MẠCH SỐ',
      nameLatin: cleanStr(s.nameLatin, 80),
      shortName: cleanStr(s.shortName, 12),
      englishDesc: cleanStr(s.englishDesc, 120),
      tagline: cleanStr(s.tagline, 200),
      taglineEn: cleanStr(s.taglineEn, 200),
      domain: domain || 'https://xuanthang.io.vn',
      email,
      phone: cleanStr(s.phone, 40),
      zalo: cleanStr(s.zalo, 40),
      facebook,
      address: cleanStr(s.address, 240),
      legalOwner: cleanStr(s.legalOwner, 200),
      privacyContact,
      logoUrl,
      logoDarkUrl,
      logoMarkUrl,
      logoMarkLightUrl,
      logoStackedUrl,
      faviconUrl,
      appleTouchIconUrl,
      primaryColor: colorFields.primaryColor || '#168BEB',
      primaryHoverColor: colorFields.primaryHoverColor || '#0875CE',
      cyanColor: colorFields.cyanColor || '#12A6C7',
      darkColor: colorFields.darkColor || '#123F61',
      headerStartColor: colorFields.headerStartColor || '#17618F',
      headerEndColor: colorFields.headerEndColor || '#287889',
      footerStartColor: colorFields.footerStartColor || '#183F5B',
      footerEndColor: colorFields.footerEndColor || '#285B6D',
      seoTitle: cleanStr(s.seoTitle, 160),
      seoDescription: cleanStr(s.seoDescription, 320),
      ogImage,
      footerNote: cleanStr(s.footerNote, 300),
    },
  };
}

export function validateMediaInput(
  body: Record<string, unknown>
):
  | { ok: true; data: { url: string; name: string; category: string; alt: string; mime: string } }
  | { ok: false; error: string } {
  const url = cleanStr(body.url, 400);
  const name = cleanStr(body.name, 120);
  const category = cleanStr(body.category, 60) || 'Chung';
  const alt = cleanStr(body.alt, 200);
  const mimeRaw = cleanStr(body.mime, 60);
  const allowedMimes = ['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml', 'image/avif'];
  const mime = allowedMimes.includes(mimeRaw) ? mimeRaw : 'image/jpeg';

  if (!url || !isSafeLinkUrl(url, true)) {
    return { ok: false, error: 'URL ảnh phải bắt đầu bằng https:// hoặc /assets/.' };
  }
  if (!name) return { ok: false, error: 'Vui lòng nhập tên gợi nhớ cho ảnh.' };
  return { ok: true, data: { url, name, category, alt: alt || name, mime } };
}
