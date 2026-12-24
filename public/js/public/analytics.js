import { apiFetch, sanitizeAnalyticsPath } from '../shared.js';

const CONSENT_KEY = 'ms_analytics_consent';
const SESSION_KEY = 'ms_analytics_sid';
const LANDING_KEY = 'ms_analytics_landed';

let recentSent = new Map();
let barNode = null;
let onGrantCallback = null;

function isDntEnabled() {
  try {
    return navigator.doNotTrack === '1' || window.doNotTrack === '1' || navigator.msDoNotTrack === '1';
  } catch {
    return false;
  }
}

export function getAnalyticsConsent() {
  if (isDntEnabled()) return 'essential';
  try {
    const val = localStorage.getItem(CONSENT_KEY);
    return val === 'granted' || val === 'essential' ? val : null;
  } catch {
    return null;
  }
}

function setAnalyticsConsent(value) {
  try {
    localStorage.setItem(CONSENT_KEY, value);
    if (value !== 'granted') {
      sessionStorage.removeItem(SESSION_KEY);
      sessionStorage.removeItem(LANDING_KEY);
    }
  } catch {
    // ignore storage quota / privacy mode errors
  }
}

function getOrCreateSessionId() {
  try {
    let sid = sessionStorage.getItem(SESSION_KEY);
    if (!sid || sid.length < 12) {
      const bytes = new Uint8Array(12);
      if (window.crypto?.getRandomValues) window.crypto.getRandomValues(bytes);
      else for (let i = 0; i < bytes.length; i += 1) bytes[i] = Math.floor(Math.random() * 256);
      sid = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
      sessionStorage.setItem(SESSION_KEY, sid);
    }
    return sid;
  } catch {
    return '';
  }
}

function consumeIsLanding() {
  try {
    if (!sessionStorage.getItem(LANDING_KEY)) {
      sessionStorage.setItem(LANDING_KEY, '1');
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export function trackEvent(eventType, path = window.location.pathname, label = '') {
  if (getAnalyticsConsent() !== 'granted') return;
  const cleanPath = sanitizeAnalyticsPath(path);
  if (!cleanPath) return;
  const cleanLabel = String(label || '').trim().slice(0, 100);
  const sid = getOrCreateSessionId();
  if (!sid) return;

  const dedupeKey = `${eventType}|${cleanPath}|${cleanLabel}`;
  const now = Date.now();
  const last = recentSent.get(dedupeKey) || 0;
  if (now - last < 3000) return;
  recentSent.set(dedupeKey, now);
  if (recentSent.size > 100) {
    recentSent = new Map([...recentSent.entries()].filter(([, t]) => now - t < 10000));
  }

  const isLanding = eventType === 'pageview' ? consumeIsLanding() : false;
  const referrer = isLanding ? String(document.referrer || '').slice(0, 300) : '';

  apiFetch('analytics/event', {
    event_type: eventType,
    path: cleanPath,
    label: cleanLabel,
    referrer,
    session_id: sid,
    is_landing: isLanding,
  }).catch(() => {});
}

export function trackPageView(path, route, id, itemTitle = '') {
  trackEvent('pageview', path, '');
  if (route === 'services' && id) trackEvent('service_view', path, itemTitle || id);
  else if (route === 'solutions' && id) trackEvent('solution_view', path, itemTitle || id);
  else if (route === 'plans') trackEvent('plan_view', path, 'Bảng giá');
  else if (route === 'p' && id) trackEvent('project_view', path, itemTitle || id);
  else if (route === 'blog' && id) trackEvent('post_view', path, itemTitle || id);
}

export function trackCta(label, path = window.location.pathname) {
  trackEvent('cta_click', path, label);
}

export function trackFormStart(path = window.location.pathname) {
  trackEvent('form_start', path, 'lead-form');
}

export function trackFormSubmit(pick = '', path = window.location.pathname) {
  trackEvent('form_submit', path, pick || 'Tư vấn chung');
}

function closeBar() {
  if (barNode) {
    barNode.remove();
    barNode = null;
  }
}

export function openPrivacyBar(force = false) {
  if (barNode) return;
  if (!force && getAnalyticsConsent() !== null) return;

  const node = document.createElement('aside');
  node.className = 'privacy-bar';
  node.setAttribute('role', 'region');
  node.setAttribute('aria-label', 'Tùy chọn thống kê truy cập ẩn danh');

  const p = document.createElement('p');
  p.textContent =
    'Website sử dụng thống kê nội bộ ẩn danh (không lưu IP gốc, không cookie quảng cáo, không chia sẻ bên thứ ba) để cải thiện nội dung. Bạn có thể chọn chỉ dùng thiết yếu.';

  const actions = document.createElement('div');
  actions.className = 'privacy-bar-actions';

  const acceptBtn = document.createElement('button');
  acceptBtn.type = 'button';
  acceptBtn.className = 'btn btn-primary btn-sm';
  acceptBtn.textContent = 'Chấp nhận thống kê ẩn danh';
  acceptBtn.addEventListener('click', () => {
    setAnalyticsConsent('granted');
    closeBar();
    if (typeof onGrantCallback === 'function') onGrantCallback();
  });

  const essentialBtn = document.createElement('button');
  essentialBtn.type = 'button';
  essentialBtn.className = 'btn btn-outline btn-sm';
  essentialBtn.textContent = 'Chỉ dùng thiết yếu';
  essentialBtn.addEventListener('click', () => {
    setAnalyticsConsent('essential');
    closeBar();
  });

  const policyLink = document.createElement('a');
  policyLink.href = '/legal';
  policyLink.className = 'text-link';
  policyLink.style.fontSize = '0.82rem';
  policyLink.textContent = 'Chính sách';

  actions.append(acceptBtn, essentialBtn, policyLink);
  node.append(p, actions);
  document.body.appendChild(node);
  barNode = node;
}

export function initAnalytics(onGranted) {
  onGrantCallback = onGranted;
  if (getAnalyticsConsent() === null && !isDntEnabled()) {
    openPrivacyBar(false);
  }
}
