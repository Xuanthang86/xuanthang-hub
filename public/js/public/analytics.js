import { apiFetch, sanitizeAnalyticsPath } from '../shared.js?v=20261225e';

const SESSION_KEY = 'ms_analytics_sid';
const LANDING_KEY = 'ms_analytics_landed';

let recentSent = new Map();

function isDntEnabled() {
  try {
    return navigator.doNotTrack === '1' || window.doNotTrack === '1' || navigator.msDoNotTrack === '1';
  } catch {
    return false;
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
  if (isDntEnabled()) return;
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
