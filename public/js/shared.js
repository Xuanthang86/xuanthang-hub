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
];

export const PROJECT_STATUSES = [
  'Đang phát triển',
  'Đã triển khai',
  'Đang vận hành',
  'Tạm ẩn',
];

export const PLAN_COMPARE_VALUES = [
  'Có sẵn',
  'Có giới hạn',
  'Tùy chọn mở rộng',
  'Báo giá riêng',
];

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
];

export const USER_ROLES = [
  'super_admin',
  'admin',
  'content_manager',
  'sales',
];

export const ROLE_LABELS = {
  super_admin: 'Super Admin',
  admin: 'Admin',
  content_manager: 'Quản lý nội dung',
  sales: 'Quản lý khách hàng (Sales)',
};

export const ROLE_RANKS = {
  super_admin: 3,
  admin: 2,
  content_manager: 1,
  sales: 1,
};

export const ROLE_PERMISSIONS = {
  super_admin: ['dashboard', 'analytics', 'content', 'media', 'leads', 'leads_delete', 'users', 'audit', 'backup', 'restore'],
  admin: ['dashboard', 'analytics', 'content', 'media', 'leads', 'leads_delete', 'users', 'audit', 'backup'],
  content_manager: ['dashboard', 'analytics', 'content', 'media'],
  sales: ['dashboard', 'analytics', 'leads'],
};

const STATIC_PAGE_LABELS = {
  '/': 'Trang chủ',
  '/services': 'Dịch vụ & Báo giá',
  '/plans': 'Gói dịch vụ',
  '/solutions': 'Giải pháp & Dự án',
  '/products': 'Dự án tham khảo',
  '/blog': 'Kiến thức',
  '/about': 'Giới thiệu',
  '/contact': 'Liên hệ',
  '/legal': 'Chính sách & Pháp lý',
};

export function formatAnalyticsPathLabel(rawPath, siteData = null) {
  const clean = String(rawPath || '').trim().split('?')[0].split('#')[0].replace(/\/+$/, '') || '/';
  if (STATIC_PAGE_LABELS[clean]) return STATIC_PAGE_LABELS[clean];
  const parts = clean.split('/').filter(Boolean);
  if (parts.length >= 2) {
    const [section, slug] = parts;
    if (section === 'services') {
      const found = (siteData?.services || []).find((x) => x.id === slug);
      return found?.title ? `Dịch vụ: ${found.title}` : `Dịch vụ: ${slug}`;
    }
    if (section === 'solutions') {
      const found = (siteData?.solutions || []).find((x) => x.id === slug);
      return found?.title ? `Giải pháp: ${found.title}` : `Giải pháp: ${slug}`;
    }
    if (section === 'products' || section === 'projects') {
      const found = (siteData?.projects || []).find((x) => x.id === slug);
      return found?.title ? `Dự án: ${found.title}` : `Dự án: ${slug}`;
    }
    if (section === 'blog') {
      const found = (siteData?.posts || []).find((x) => x.id === slug || x.slug === slug);
      return found?.title ? `Bài viết: ${found.title}` : `Bài viết: ${slug}`;
    }
    if (section === 'p' || section === 'legal') {
      return `Trang thông tin: ${slug}`;
    }
  }
  return clean === '/' ? 'Trang chủ' : clean.replace(/^\/+/, '');
}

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
];

export const ANALYTICS_SOURCE_LABELS = {
  direct: 'Trực tiếp',
  organic: 'Google / Tìm kiếm',
  facebook: 'Facebook',
  zalo: 'Zalo',
  social: 'Mạng xã hội khác',
  referral: 'Giới thiệu (Referral)',
  unknown: 'Không xác định',
};

export const ANALYTICS_DEVICE_LABELS = {
  desktop: 'Máy tính (Desktop)',
  tablet: 'Máy tính bảng (Tablet)',
  mobile: 'Điện thoại (Mobile)',
};

export function sanitizeAnalyticsPath(raw) {
  const s = cleanStr(raw, 200).split('?')[0].split('#')[0];
  if (!s.startsWith('/')) return '';
  if (s.startsWith('/admin') || s.startsWith('/api')) return '';
  return s.replace(/\/+$/, '') || '/';
}

export function extractReferrerDomain(raw, selfHost = '') {
  const s = cleanStr(raw, 300);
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

export function classifyTrafficSource(refDomain) {
  const d = String(refDomain || '').toLowerCase();
  if (!d) return 'direct';
  if (/(^|\.)google\.|bing\.com|duckduckgo\.com|yahoo\.com|coccoc\.com|baidu\.com|yandex\./.test(d)) return 'organic';
  if (/(^|\.)facebook\.com|fb\.com|fb\.me|l\.facebook\.com|m\.facebook\.com/.test(d)) return 'facebook';
  if (/(^|\.)zalo\.me|chat\.zalo\.me|zaloapp\.com/.test(d)) return 'zalo';
  if (/(^|\.)tiktok\.com|youtube\.com|youtu\.be|instagram\.com|linkedin\.com|t\.co|x\.com|twitter\.com|threads\.net|reddit\.com/.test(d)) return 'social';
  return 'referral';
}

export function detectDeviceCategory(ua) {
  const s = String(ua || '').toLowerCase();
  if (/ipad|tablet|playbook|silk|(android(?!.*mobile))/.test(s)) return 'tablet';
  if (/mobile|iphone|ipod|android|blackberry|opera mini|iemobile|wpdesktop/.test(s)) return 'mobile';
  return 'desktop';
}

export function isBotUserAgent(ua) {
  const s = String(ua || '').toLowerCase();
  if (!s || s.length < 10) return true;
  return /bot|crawler|spider|slurp|lighthouse|headlesschrome|pingdom|uptime|pagespeed|facebookexternalhit|bingpreview|ahrefs|semrush|mj12bot|curl\/|wget\/|python-requests/.test(s);
}

export function validateAnalyticsEvent(body) {
  const eventType = cleanStr(body?.event_type, 30);
  if (!ANALYTICS_EVENT_TYPES.includes(eventType)) return { ok: false, error: 'Loại sự kiện không hợp lệ.' };
  const path = sanitizeAnalyticsPath(body?.path);
  if (!path) return { ok: false, error: 'Đường dẫn sự kiện không hợp lệ.' };
  const label = cleanStr(body?.label, 100);
  const referrer = cleanStr(body?.referrer, 300);
  const sessionId = cleanStr(body?.session_id, 64).replace(/[^a-zA-Z0-9_-]/g, '');
  if (sessionId.length < 8) return { ok: false, error: 'Phiên thống kê không hợp lệ.' };
  return {
    ok: true,
    data: {
      event_type: eventType,
      path,
      label,
      referrer,
      session_id: sessionId,
      is_landing: body?.is_landing === true || body?.is_landing === 1 ? 1 : 0,
    },
  };
}

export function hasPermission(role, perm) {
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
];

export const cleanStr = (v, max) =>
  String(v ?? '')
    .replace(/\u0000/g, '')
    .trim()
    .slice(0, max);

export const cleanSlug = (v, max = 80) =>
  cleanStr(v, max)
    .toLowerCase()
    .replace(/[^a-z0-9-_]/g, '');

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

export const DEFAULT_BRAND = {
  name: 'MẠCH SỐ',
  nameLatin: 'MACH SO',
  shortName: 'MS',
  englishDesc: 'Digital Solutions & Web',
  tagline: '',
  taglineEn: 'Connecting Technology, Creating Digital Possibilities.',
  domain: 'https://xuanthang.io.vn',
  logoUrl: '/assets/brand/logo-mach-so.png',
  logoDarkUrl: '/assets/brand/logo-mach-so-dark.png',
  logoMarkUrl: '/assets/brand/logo-mach-so-mark.png',
  logoMarkLightUrl: '/assets/brand/logo-mach-so-mark.png',
  logoStackedUrl: '/assets/brand/logo-mach-so.png',
  faviconUrl: '/assets/brand/favicon.png',
  appleTouchIconUrl: '/assets/brand/apple-touch-icon.png',
  primaryColor: '#168BEB',
  primaryHoverColor: '#0875CE',
  cyanColor: '#12A6C7',
  darkColor: '#123F61',
  headerStartColor: '#17618F',
  headerEndColor: '#287889',
  footerStartColor: '#183F5B',
  footerEndColor: '#285B6D',
};

export function isValidHexColor(raw) {
  const s = String(raw ?? '').trim();
  return !s || /^#[0-9a-fA-F]{6}$/.test(s);
}

export function getContrastRatio(hex1, hex2) {
  const lum = (hex) => {
    const h = String(hex || '').replace('#', '');
    if (!/^[0-9a-fA-F]{6}$/.test(h)) return 0;
    const rgb = [0, 2, 4].map((i) => {
      const c = parseInt(h.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
  };
  const l1 = lum(hex1);
  const l2 = lum(hex2);
  const hi = Math.max(l1, l2);
  const lo = Math.min(l1, l2);
  return Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100;
}

export function setAssetAttr(el, attr, href) {
  if (!el || !href) return;
  const cur = el.getAttribute(attr) || '';
  if (cur && cur.split('?')[0] === href.split('?')[0]) return;
  el.setAttribute(attr, href);
}

export function applyBrandTheme(settings) {
  if (typeof document === 'undefined' || !settings) return;
  const root = document.documentElement;
  const pairs = [
    ['--primary', settings.primaryColor],
    ['--primary-hover', settings.primaryHoverColor],
    ['--cyan', settings.cyanColor],
    ['--primary-dark', settings.darkColor],
    ['--header-start', settings.headerStartColor],
    ['--header-end', settings.headerEndColor],
    ['--footer-start', settings.footerStartColor],
    ['--footer-end', settings.footerEndColor],
  ];
  for (const [cssVar, val] of pairs) {
    if (isValidHexColor(val) && val) root.style.setProperty(cssVar, val);
  }
  const favHref = safeHref(settings.faviconUrl, true);
  if (favHref) {
    let fav = document.querySelector('link[rel="icon"]');
    if (!fav) {
      fav = document.createElement('link');
      fav.setAttribute('rel', 'icon');
      document.head.appendChild(fav);
    }
    setAssetAttr(fav, 'href', favHref);
  }
  const appleHref = safeHref(settings.appleTouchIconUrl, true);
  if (appleHref) {
    let apple = document.querySelector('link[rel="apple-touch-icon"]');
    if (!apple) {
      apple = document.createElement('link');
      apple.setAttribute('rel', 'apple-touch-icon');
      document.head.appendChild(apple);
    }
    setAssetAttr(apple, 'href', appleHref);
  }
}

export function isSafeLinkUrl(raw, allowRelativeAsset = false) {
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

export function isSafeLogoAsset(raw) {
  const s = String(raw ?? '').trim();
  if (!s) return true;
  if (s.startsWith('data:')) {
    return s.length <= MAX_LOGO_DATA_URI_LEN && SAFE_RASTER_DATA_URI_RE.test(s);
  }
  return s.length <= 300 && isSafeLinkUrl(s, true);
}

export function safeHref(raw, allowRelativeAsset = false) {
  const s = String(raw ?? '').trim();
  if (!s) return '';
  if (allowRelativeAsset && s.startsWith('data:')) {
    return isSafeLogoAsset(s) ? s : '';
  }
  return isSafeLinkUrl(s, allowRelativeAsset) ? s : '';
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
  const phone = cleanStr(body?.phone, 40);
  const zalo = cleanStr(body?.zalo, 40);
  const email = cleanStr(body?.email, 160);
  const contact = cleanStr(body?.contact || phone || zalo || email, 160);
  const customer_type = cleanStr(body?.customer_type, 60);
  const industry = cleanStr(body?.industry, 120);
  const pick = cleanStr(body?.pick, 160);
  const budget = cleanStr(body?.budget, 80);
  const timeline = cleanStr(body?.timeline, 80);
  const note = cleanStr(body?.note, 1500);
  const consent = body?.consent === true || body?.consent === 1 || body?.consent === 'true' ? 1 : 0;

  if (name.length < 2) return { ok: false, error: 'Vui lòng nhập họ tên (ít nhất 2 ký tự).' };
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

export function validateLeadUpdate(body) {
  const id = Number(body?.id);
  const status = String(body?.status ?? '');
  const memo = cleanStr(body?.memo, 1500);
  const assigned_to = cleanStr(body?.assigned_to, 80);
  if (!Number.isInteger(id) || id <= 0) return { ok: false, error: 'Mã yêu cầu không hợp lệ.' };
  if (!LEAD_STATUSES.includes(status)) return { ok: false, error: 'Trạng thái không hợp lệ.' };
  return { ok: true, data: { id, status, memo, assigned_to } };
}

export function validateContentPayload(key, value) {
  if (!CONTENT_KEYS.includes(key)) return { ok: false, error: 'Mục nội dung không hợp lệ.' };

  if (key === 'projects') {
    if (!Array.isArray(value) || value.length > 100) return { ok: false, error: 'Danh sách dự án không hợp lệ.' };
    const ids = new Set();
    const out = [];
    for (const raw of value) {
      if (!raw || typeof raw !== 'object') return { ok: false, error: 'Dữ liệu dự án sai định dạng.' };
      const id = cleanSlug(raw.id, 60);
      const title = cleanStr(raw.title, 160);
      if (!id || !title) return { ok: false, error: 'Mỗi dự án cần có mã (id) và tiêu đề.' };
      if (ids.has(id)) return { ok: false, error: `Trùng mã dự án: ${id}` };
      ids.add(id);
      if (!isSafeLinkUrl(raw.demo) || !isSafeLinkUrl(raw.repo) || !isSafeLinkUrl(raw.img, true)) {
        return { ok: false, error: `Đường dẫn ở dự án "${title}" phải bắt đầu bằng https:// hoặc /assets/.` };
      }
      const statusRaw = cleanStr(raw.status, 40);
      out.push({
        id,
        group: cleanStr(raw.group, 80) || 'Khác',
        status: PROJECT_STATUSES.includes(statusRaw) ? statusRaw : 'Đang phát triển',
        title,
        desc: cleanStr(raw.desc, 600),
        detail: cleanStr(raw.detail, 4000),
        mods: Array.isArray(raw.mods) ? raw.mods.map((m) => cleanStr(m, 160)).filter(Boolean).slice(0, 30) : [],
        arch: cleanStr(raw.arch, 240),
        fit: cleanStr(raw.fit, 400),
        repo: cleanStr(raw.repo, 300),
        demo: cleanStr(raw.demo, 300),
        img: cleanStr(raw.img, 300),
        imgNote: cleanStr(raw.imgNote, 80),
        order: Number.isFinite(Number(raw.order)) ? Number(raw.order) : out.length + 1,
        pin: Boolean(raw.pin),
        hidden: Boolean(raw.hidden),
      });
    }
    return { ok: true, key, value: out };
  }

  if (key === 'solutions') {
    if (!Array.isArray(value) || value.length > 50) return { ok: false, error: 'Danh sách giải pháp không hợp lệ.' };
    const ids = new Set();
    const out = [];
    for (const raw of value) {
      if (!raw || typeof raw !== 'object') return { ok: false, error: 'Dữ liệu giải pháp sai định dạng.' };
      const id = cleanSlug(raw.id, 80) || `giai-phap-${out.length + 1}`;
      const title = cleanStr(raw.title, 160);
      if (!title) return { ok: false, error: 'Mỗi giải pháp cần có tiêu đề.' };
      if (ids.has(id)) return { ok: false, error: `Trùng mã giải pháp: ${id}` };
      ids.add(id);
      if (!isSafeLinkUrl(raw.img, true)) return { ok: false, error: `Ảnh giải pháp "${title}" không hợp lệ.` };
      out.push({
        id,
        title,
        summary: cleanStr(raw.summary, 400),
        benefits: cleanStr(raw.benefits, 1000),
        features: Array.isArray(raw.features) ? raw.features.map((f) => cleanStr(f, 200)).filter(Boolean).slice(0, 30) : [],
        fit: cleanStr(raw.fit, 400),
        scope: cleanStr(raw.scope, 600),
        img: cleanStr(raw.img, 300),
        seoTitle: cleanStr(raw.seoTitle, 160),
        seoDescription: cleanStr(raw.seoDescription, 320),
        order: Number.isFinite(Number(raw.order)) ? Number(raw.order) : out.length + 1,
        published: raw.published !== false,
      });
    }
    return { ok: true, key, value: out };
  }

  if (key === 'services') {
    if (!Array.isArray(value) || value.length > 60) return { ok: false, error: 'Danh sách dịch vụ không hợp lệ.' };
    const ids = new Set();
    const out = [];
    for (const raw of value) {
      if (!raw || typeof raw !== 'object') return { ok: false, error: 'Dữ liệu dịch vụ sai định dạng.' };
      const title = cleanStr(raw.title, 160);
      if (!title) return { ok: false, error: 'Mỗi dịch vụ cần có tiêu đề.' };
      let id = cleanSlug(raw.id, 80) || `dich-vu-${out.length + 1}`;
      if (ids.has(id)) id = `${id}-${out.length + 1}`;
      ids.add(id);
      if (!isSafeLinkUrl(raw.img, true)) {
        return { ok: false, error: `Ảnh dịch vụ "${title}" không hợp lệ.` };
      }
      out.push({
        id,
        group: cleanStr(raw.group, 80) || 'Thiết kế và phát triển website',
        title,
        desc: cleanStr(raw.desc, 600),
        problem: cleanStr(raw.problem, 1000),
        benefits: cleanStr(raw.benefits, 1000),
        features: Array.isArray(raw.features) ? raw.features.map((f) => cleanStr(f, 200)).filter(Boolean).slice(0, 30) : [],
        fit: cleanStr(raw.fit, 400),
        scope: cleanStr(raw.scope, 600),
        processNote: cleanStr(raw.processNote, 600),
        relatedPlans: Array.isArray(raw.relatedPlans)
          ? raw.relatedPlans.map((p) => cleanSlug(p, 60)).filter(Boolean).slice(0, 8)
          : [],
        img: cleanStr(raw.img, 300),
        seoTitle: cleanStr(raw.seoTitle, 160),
        seoDescription: cleanStr(raw.seoDescription, 320),
        published: raw.published !== false,
        order: Number.isFinite(Number(raw.order)) ? Number(raw.order) : out.length + 1,
      });
    }
    return { ok: true, key, value: out };
  }

  if (key === 'plans') {
    if (!Array.isArray(value) || value.length > 20) return { ok: false, error: 'Danh sách gói không hợp lệ.' };
    const out = [];
    for (const raw of value) {
      if (!raw || typeof raw !== 'object') return { ok: false, error: 'Dữ liệu gói sai định dạng.' };
      const name = cleanStr(raw.name, 80);
      if (!name) return { ok: false, error: 'Mỗi gói cần có tên.' };
      const priceType = ['contact', 'fixed', 'range', 'from'].includes(String(raw.priceType))
        ? String(raw.priceType)
        : 'contact';
      const compareOut = {};
      if (raw.compare && typeof raw.compare === 'object' && !Array.isArray(raw.compare)) {
        for (const row of PLAN_COMPARE_ROWS) {
          const val = cleanStr(raw.compare[row.key], 40);
          if (PLAN_COMPARE_VALUES.includes(val)) compareOut[row.key] = val;
        }
      }
      let pricingOut = undefined;
      if (raw.pricing && typeof raw.pricing === 'object' && !Array.isArray(raw.pricing)) {
        const rp = raw.pricing;
        const basePrice = Math.max(0, Math.round(Number(rp.basePrice) || 0));
        const discountPercent = Math.min(90, Math.max(0, Math.round((Number(rp.discountPercent) || 0) * 10) / 10));
        const vatRaw = rp.vatPercent !== undefined ? Number(rp.vatPercent) : 8;
        const vatPercent = Math.min(30, Math.max(0, Math.round((Number.isFinite(vatRaw) ? vatRaw : 0) * 10) / 10));
        const itemsOut = Array.isArray(rp.items)
          ? rp.items
              .filter((it) => it && typeof it === 'object' && cleanStr(it.name, 140))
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
        id: cleanSlug(raw.id, 60) || `goi-${out.length + 1}`,
        name,
        desc: cleanStr(raw.desc, 400),
        priceType,
        price: cleanStr(raw.price, 80) || 'Liên hệ báo giá',
        coreFeatures: cleanStr(raw.coreFeatures, 2000),
        extendedFeatures: cleanStr(raw.extendedFeatures, 2000),
        features: cleanStr(raw.features, 2500),
        compare: compareOut,
        ...(pricingOut ? { pricing: pricingOut } : {}),
        ctaLabel: cleanStr(raw.ctaLabel, 80) || `Chọn gói ${name}`,
        hot: Boolean(raw.hot),
        published: raw.published !== false,
        order: Number.isFinite(Number(raw.order)) ? Number(raw.order) : out.length + 1,
      });
    }
    return { ok: true, key, value: out };
  }

  if (key === 'posts') {
    if (!Array.isArray(value) || value.length > 200) return { ok: false, error: 'Danh sách bài viết không hợp lệ.' };
    const out = [];
    for (const raw of value) {
      if (!raw || typeof raw !== 'object') return { ok: false, error: 'Dữ liệu bài viết sai định dạng.' };
      const title = cleanStr(raw.title, 200);
      if (!title) return { ok: false, error: 'Mỗi bài viết cần có tiêu đề.' };
      if (!isSafeLinkUrl(raw.img, true)) return { ok: false, error: `Ảnh bài viết "${title}" không hợp lệ.` };
      out.push({
        id: cleanSlug(raw.id, 80) || `bai-${out.length + 1}`,
        category: cleanStr(raw.category, 80) || 'Kiến thức website',
        title,
        date: cleanStr(raw.date, 20),
        img: cleanStr(raw.img, 300),
        excerpt: cleanStr(raw.excerpt, 360),
        body: cleanStr(raw.body, 12000),
        seoTitle: cleanStr(raw.seoTitle, 160),
        seoDescription: cleanStr(raw.seoDescription, 320),
        published: Boolean(raw.published),
      });
    }
    return { ok: true, key, value: out };
  }

  if (key === 'capabilities') {
    if (!Array.isArray(value) || value.length > 24) return { ok: false, error: 'Danh sách năng lực không hợp lệ.' };
    return {
      ok: true,
      key,
      value: value
        .filter((r) => r && typeof r === 'object' && cleanStr(r.title, 120))
        .map((r) => ({ title: cleanStr(r.title, 120), desc: cleanStr(r.desc, 400) })),
    };
  }

  if (key === 'process') {
    if (!Array.isArray(value) || value.length > 16) return { ok: false, error: 'Quy trình triển khai không hợp lệ.' };
    return {
      ok: true,
      key,
      value: value
        .filter((r) => r && typeof r === 'object' && cleanStr(r.title, 120))
        .map((r, i) => ({
          step: cleanStr(r.step, 10) || String(i + 1).padStart(2, '0'),
          title: cleanStr(r.title, 120),
          desc: cleanStr(r.desc, 400),
        })),
    };
  }

  if (key === 'home') {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return { ok: false, error: 'Cấu hình trang chủ không hợp lệ.' };
    if (
      !isSafeLinkUrl(value.heroImageMain, true) ||
      !isSafeLinkUrl(value.heroImageSub1, true) ||
      !isSafeLinkUrl(value.heroImageSub2, true)
    ) {
      return { ok: false, error: 'Ảnh Hero phải bắt đầu bằng https:// hoặc /assets/.' };
    }
    return {
      ok: true,
      key,
      value: {
        heroKicker: cleanStr(value.heroKicker, 120),
        heroTitle: cleanStr(value.heroTitle, 200),
        heroLead: cleanStr(value.heroLead, 500),
        heroPrimaryCta: cleanStr(value.heroPrimaryCta, 60) || 'Khám phá dịch vụ',
        heroSecondaryCta: cleanStr(value.heroSecondaryCta, 60) || 'Nhận tư vấn xây dựng website',
        heroTertiaryCta: cleanStr(value.heroTertiaryCta, 60) || 'Xem dự án tham khảo',
        heroImageMain: cleanStr(value.heroImageMain, 300),
        heroImageSub1: cleanStr(value.heroImageSub1, 300),
        heroImageSub2: cleanStr(value.heroImageSub2, 300),
        maxHomeProjects: Math.min(6, Math.max(1, Math.round(Number(value.maxHomeProjects) || 3))),
        sections: Array.isArray(value.sections)
          ? value.sections
              .filter((s) => s && typeof s === 'object' && cleanSlug(s.id, 40))
              .map((s) => ({
                id: cleanSlug(s.id, 40),
                label: cleanStr(s.label, 80) || cleanSlug(s.id, 40),
                visible: s.visible !== false,
              }))
          : [],
      },
    };
  }

  if (key === 'pages') {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return { ok: false, error: 'Dữ liệu trang pháp lý không hợp lệ.' };
    const out = {};
    for (const [pk, pv] of Object.entries(value).slice(0, 20)) {
      const ck = cleanStr(pk, 120);
      if (ck) out[ck] = cleanStr(pv, 10000);
    }
    return { ok: true, key, value: out };
  }

  if (!value || typeof value !== 'object' || Array.isArray(value)) return { ok: false, error: 'Dữ liệu cài đặt không hợp lệ.' };
  const domain = cleanStr(value.domain, 200);
  if (domain && !isSafeLinkUrl(domain)) return { ok: false, error: 'Domain phải bắt đầu bằng https://' };
  const facebook = cleanStr(value.facebook, 300);
  if (facebook && !isSafeLinkUrl(facebook)) return { ok: false, error: 'Link Facebook phải bắt đầu bằng https://' };
  const logoUrl = cleanStr(value.logoUrl, MAX_LOGO_DATA_URI_LEN);
  const logoDarkUrl = cleanStr(value.logoDarkUrl, MAX_LOGO_DATA_URI_LEN);
  const logoMarkUrl = cleanStr(value.logoMarkUrl, MAX_LOGO_DATA_URI_LEN);
  const logoMarkLightUrl = cleanStr(value.logoMarkLightUrl, MAX_LOGO_DATA_URI_LEN);
  const logoStackedUrl = cleanStr(value.logoStackedUrl, MAX_LOGO_DATA_URI_LEN);
  const faviconUrl = cleanStr(value.faviconUrl, MAX_LOGO_DATA_URI_LEN);
  const appleTouchIconUrl = cleanStr(value.appleTouchIconUrl, MAX_LOGO_DATA_URI_LEN);
  const ogImage = cleanStr(value.ogImage, 300);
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
    primaryColor: cleanStr(value.primaryColor, 10),
    primaryHoverColor: cleanStr(value.primaryHoverColor, 10),
    cyanColor: cleanStr(value.cyanColor, 10),
    darkColor: cleanStr(value.darkColor, 10),
    headerStartColor: cleanStr(value.headerStartColor, 10),
    headerEndColor: cleanStr(value.headerEndColor, 10),
    footerStartColor: cleanStr(value.footerStartColor, 10),
    footerEndColor: cleanStr(value.footerEndColor, 10),
  };
  for (const hex of Object.values(colorFields)) {
    if (!isValidHexColor(hex)) {
      return { ok: false, error: 'Mã màu thương hiệu phải theo định dạng #RRGGBB.' };
    }
  }
  const email = cleanStr(value.email, 160);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return { ok: false, error: 'Email liên hệ không hợp lệ.' };
  return {
    ok: true,
    key,
    value: {
      name: cleanStr(value.name, 80) || DEFAULT_BRAND.name,
      nameLatin: cleanStr(value.nameLatin, 80),
      shortName: cleanStr(value.shortName, 12),
      englishDesc: cleanStr(value.englishDesc, 120),
      tagline: cleanStr(value.tagline, 200),
      taglineEn: cleanStr(value.taglineEn, 200),
      domain: domain || DEFAULT_BRAND.domain,
      email,
      phone: cleanStr(value.phone, 40),
      zalo: cleanStr(value.zalo, 40),
      facebook,
      address: cleanStr(value.address, 240),
      legalOwner: cleanStr(value.legalOwner, 200),
      privacyContact: cleanStr(value.privacyContact, 160),
      logoUrl,
      logoDarkUrl,
      logoMarkUrl,
      logoMarkLightUrl,
      logoStackedUrl,
      faviconUrl,
      appleTouchIconUrl,
      primaryColor: colorFields.primaryColor || DEFAULT_BRAND.primaryColor,
      primaryHoverColor: colorFields.primaryHoverColor || DEFAULT_BRAND.primaryHoverColor,
      cyanColor: colorFields.cyanColor || DEFAULT_BRAND.cyanColor,
      darkColor: colorFields.darkColor || DEFAULT_BRAND.darkColor,
      headerStartColor: colorFields.headerStartColor || DEFAULT_BRAND.headerStartColor,
      headerEndColor: colorFields.headerEndColor || DEFAULT_BRAND.headerEndColor,
      footerStartColor: colorFields.footerStartColor || DEFAULT_BRAND.footerStartColor,
      footerEndColor: colorFields.footerEndColor || DEFAULT_BRAND.footerEndColor,
      seoTitle: cleanStr(value.seoTitle, 160),
      seoDescription: cleanStr(value.seoDescription, 320),
      ogImage,
      footerNote: cleanStr(value.footerNote, 300),
    },
  };
}

export function validateMediaInput(body) {
  const url = cleanStr(body?.url, 400);
  const name = cleanStr(body?.name, 120);
  const category = cleanStr(body?.category, 60) || 'Chung';
  const alt = cleanStr(body?.alt, 200);
  const mimeRaw = cleanStr(body?.mime, 60);
  const allowedMimes = ['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml', 'image/avif'];
  const mime = allowedMimes.includes(mimeRaw) ? mimeRaw : 'image/jpeg';
  if (!url || !isSafeLinkUrl(url, true)) {
    return { ok: false, error: 'URL ảnh phải bắt đầu bằng https:// hoặc /assets/.' };
  }
  if (!name) return { ok: false, error: 'Vui lòng nhập tên gợi nhớ cho ảnh.' };
  return { ok: true, data: { url, name, category, alt: alt || name, mime } };
}

export function renderSafeMarkdown(raw) {
  const lines = String(raw ?? '').split('\n');
  const out = [];
  let inList = false;
  const closeList = () => {
    if (inList) {
      out.push('</ul>');
      inList = false;
    }
  };
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      closeList();
      continue;
    }
    if (trimmed.startsWith('## ')) {
      closeList();
      out.push(`<h2>${esc(trimmed.slice(3))}</h2>`);
    } else if (trimmed.startsWith('### ')) {
      closeList();
      out.push(`<h3>${esc(trimmed.slice(4))}</h3>`);
    } else if (trimmed.startsWith('- ')) {
      if (!inList) {
        out.push('<ul>');
        inList = true;
      }
      out.push(`<li>${esc(trimmed.slice(2))}</li>`);
    } else {
      closeList();
      out.push(`<p>${esc(trimmed)}</p>`);
    }
  }
  closeList();
  return out.join('\n');
}

let unauthorizedHandler = null;

export function setUnauthorizedHandler(fn) {
  unauthorizedHandler = typeof fn === 'function' ? fn : null;
}

export async function apiFetch(endpoint, body = undefined, timeoutMs = 15000) {
  const isGet = body === undefined;
  const opts = {
    credentials: 'same-origin',
    headers: { 'X-Requested-With': 'xuanthang-hub' },
  };
  if (!isGet) {
    opts.method = 'POST';
    opts.headers['Content-Type'] = 'application/json';
    opts.body = JSON.stringify(body);
  }
  const attempts = isGet ? 2 : 1;
  let lastErr = null;
  for (let i = 0; i < attempts; i += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(`/api/${endpoint}`, { ...opts, signal: controller.signal });
      if (res.status === 401 && String(endpoint).startsWith('admin/') && unauthorizedHandler) {
        unauthorizedHandler();
      }
      if (isGet && i < attempts - 1 && (res.status === 502 || res.status === 503 || res.status === 504)) {
        await new Promise((r) => setTimeout(r, 400));
        continue;
      }
      return res;
    } catch (err) {
      lastErr = err;
      if (!isGet || i >= attempts - 1) throw err;
      await new Promise((r) => setTimeout(r, 400));
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastErr || new Error('network_error');
}

const SITE_CACHE_KEY = 'ms_site_data_v1';
const SITE_CACHE_TTL_MS = 5 * 60 * 1000;

async function fetchWithTimeout(url, opts = {}, timeoutMs = 12000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...opts, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export function loadCachedSiteData() {
  try {
    const raw = sessionStorage.getItem(SITE_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || !parsed.data || !parsed.ts) return null;
    if (Date.now() - parsed.ts > SITE_CACHE_TTL_MS) return null;
    return parsed.data;
  } catch {
    return null;
  }
}

function saveCachedSiteData(data) {
  try {
    sessionStorage.setItem(SITE_CACHE_KEY, JSON.stringify({ ts: Date.now(), data }));
  } catch {
    // ignore quota errors
  }
}

export async function loadSiteData() {
  const fetchSeed = async () => {
    try {
      const res = await fetchWithTimeout('/data/projects.config.json', { cache: 'default' });
      if (res.ok) return res;
    } catch {
      // retry once below
    }
    return fetchWithTimeout('/data/projects.config.json', { cache: 'no-store' });
  };
  const [seedRes, savedRes] = await Promise.all([
    fetchSeed(),
    fetchWithTimeout('/api/content', { cache: 'no-store' }).catch(() => null),
  ]);
  if (!seedRes.ok) throw new Error('seed_load_failed');
  const seed = await seedRes.json();
  const saved = savedRes && savedRes.ok ? await savedRes.json().catch(() => ({})) : {};
  const merged = {
    ...seed,
    ...saved,
    settings: { ...seed.settings, ...(saved.settings || {}) },
    home: { ...seed.home, ...(saved.home || {}) },
  };
  saveCachedSiteData(merged);
  return merged;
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
