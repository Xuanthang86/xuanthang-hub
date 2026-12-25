import { DEFAULT_BRAND, ROLE_LABELS, apiFetch, applyBrandTheme, hasPermission, loadCachedSiteData, loadSiteData, safeHref, setAssetAttr, setUnauthorizedHandler } from '../shared.js?v=20261225p';
import { $, ADMIN_ICONS, clearToast, el, field, makePasswordField, openAdminModal, svgIcon, toast } from './dom.js?v=20261225k';
import { renderHomeEditor, renderPlans, renderPosts, renderProjects, renderServices, renderSolutions } from './views-cms.js?v=20261225o';
import { renderLeads, renderOverview, renderAnalytics } from './views-crm.js?v=20261225q';
import { renderMedia, renderSettings, renderSystem, renderUsers } from './views-system.js?v=20261225k';

const state = {
  D: null,
  currentUser: null,
  currentMode: 'login',
  authMode: 'login',
  activeTab: 'overview',
  leads: [],
  leadSearch: '',
  leadStatusFilter: '',
  leadSourceFilter: '',
  leadPickFilter: '',
  leadAssignedFilter: '',
  leadDateFilter: '',
  leadPage: 1,
  selectedLeadDetail: null,
  analyticsRange: '30d',
  analyticsFrom: '',
  analyticsTo: '',
  analyticsData: null,
  analyticsLoading: false,
  serviceSearch: '',
  serviceGroupFilter: '',
  postSearch: '',
  postCatFilter: '',
  mediaItems: [],
  mediaSearch: '',
  usersList: [],
  auditLogs: [],
  healthInfo: null,
  idleExpired: false,
};

const can = (perm) => Boolean(state.currentUser && hasPermission(state.currentUser.role, perm));

function syncAdminBrand(settings) {
  const s = settings || {};
  applyBrandTheme(s);
  const brandName = s.name || DEFAULT_BRAND.name;
  const darkLogoHref = safeHref(s.logoDarkUrl || DEFAULT_BRAND.logoDarkUrl, true) || DEFAULT_BRAND.logoDarkUrl;
  const lightLogoHref = safeHref(s.logoUrl || DEFAULT_BRAND.logoUrl, true) || DEFAULT_BRAND.logoUrl;
  const logoEl = $('#admin-brand-logo');
  const authLogoEl = $('#auth-logo-img');
  const linkEl = $('#admin-brand-link');
  const altText = `${brandName} - Kiến tạo giá trị số - Kết nối tương lai`;
  if (logoEl) {
    setAssetAttr(logoEl, 'src', darkLogoHref);
    logoEl.setAttribute('alt', altText);
  }
  if (authLogoEl) {
    setAssetAttr(authLogoEl, 'src', lightLogoHref);
    authLogoEl.setAttribute('alt', altText);
  }
  if (linkEl) linkEl.setAttribute('aria-label', `${brandName} — Trang chủ`);
  document.title = `Quản trị CMS | ${brandName}`;
}

async function saveContent(key, value) {
  const res = await apiFetch('admin/content', { key, value });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    toast(data.error || 'Lưu thất bại.', true);
    return false;
  }
  state.D[key] = data.value ?? value;
  if (key === 'settings') syncAdminBrand(state.D.settings);
  toast('Đã lưu thay đổi.');
  return true;
}

const NAV_GROUPS = [
  {
    label: 'Điều hành',
    items: [
      { id: 'overview', label: 'Tổng quan', perm: 'dashboard' },
      { id: 'analytics', label: 'Thống kê truy cập', perm: 'analytics' },
      { id: 'leads', label: 'Khách hàng (CRM)', perm: 'leads' },
    ],
  },
  {
    label: 'Nội dung website',
    items: [
      { id: 'home', label: 'Trang chủ & Hero', perm: 'content' },
      { id: 'services', label: 'Dịch vụ', perm: 'content' },
      { id: 'solutions', label: 'Giải pháp', perm: 'content' },
      { id: 'plans', label: 'Bảng giá & So sánh', perm: 'content' },
      { id: 'projects', label: 'Dự án tham khảo', perm: 'content' },
      { id: 'posts', label: 'Kiến thức (Blog)', perm: 'content' },
      { id: 'media', label: 'Thư viện Media', perm: 'media' },
    ],
  },
  {
    label: 'Hệ thống',
    items: [
      { id: 'users', label: 'Tài khoản & Audit', perm: 'users' },
      { id: 'settings', label: 'Cài đặt, SEO & Pháp lý', perm: 'content' },
      { id: 'system', label: 'Hệ thống & Sao lưu', perm: 'dashboard' },
    ],
  },
];

const FLAT_NAV = NAV_GROUPS.flatMap((g) => g.items);

function renderSidebar() {
  const groups = NAV_GROUPS.map((group) => {
    const allowed = group.items.filter((i) => can(i.perm));
    if (!allowed.length) return null;
    return el(
      'div',
      { class: 'sidebar-group' },
      el('div', { class: 'sidebar-group-label', text: group.label }),
      ...allowed.map((item) =>
        el(
          'button',
          {
            type: 'button',
            class: `sidebar-btn${state.activeTab === item.id ? ' is-active' : ''}`,
            'data-tab': item.id,
            onClick: () => switchTab(item.id),
          },
          svgIcon(ADMIN_ICONS[item.id] || ADMIN_ICONS.overview, 16),
          el('span', { text: item.label })
        )
      )
    );
  }).filter(Boolean);
  $('#admin-sidebar').replaceChildren(...groups);
}

const ACTIVE_TAB_KEY = 'ms_admin_active_tab';

function switchTab(id) {
  state.activeTab = id;
  try {
    sessionStorage.setItem(ACTIVE_TAB_KEY, id);
    if (window.location.hash !== `#${id}`) {
      history.replaceState(null, '', `#${id}`);
    }
  } catch {
    // ignore storage/history errors
  }
  clearToast();
  document.querySelectorAll('.sidebar-btn').forEach((b) => {
    b.classList.toggle('is-active', b.getAttribute('data-tab') === id);
  });
  document.querySelectorAll('.tab-panel').forEach((p) => {
    p.hidden = p.id !== `tab-${id}`;
  });
  const contentPane = $('.admin-content');
  if (contentPane) contentPane.scrollTop = 0;
  renderCurrentTab();
}

function renderCurrentTab() {
  switch (state.activeTab) {
    case 'overview': renderOverview(state, can, switchTab, refreshAnalytics); break;
    case 'analytics': renderAnalytics(state, can, refreshAnalytics); break;
    case 'leads': renderLeads(state, can); break;
    case 'home': renderHomeEditor(state, saveContent); break;
    case 'projects': renderProjects(state, saveContent); break;
    case 'solutions': renderSolutions(state, saveContent); break;
    case 'services': renderServices(state, saveContent); break;
    case 'plans': renderPlans(state, saveContent); break;
    case 'posts': renderPosts(state, saveContent); break;
    case 'media': renderMedia(state, refreshMedia); break;
    case 'users': renderUsers(state, refreshUsersAndAudit); break;
    case 'settings': renderSettings(state, saveContent); break;
    case 'system': renderSystem(state, can); break;
  }
}

async function refreshAnalytics(rerender = false) {
  if (!can('analytics')) return;
  state.analyticsLoading = true;
  if (rerender && state.activeTab === 'analytics') renderAnalytics(state, can, refreshAnalytics);
  else if (rerender && state.activeTab === 'overview') renderOverview(state, can, switchTab, refreshAnalytics);
  const qs = new URLSearchParams({ range: state.analyticsRange || '30d' });
  if (state.analyticsRange === 'custom' && state.analyticsFrom && state.analyticsTo) {
    qs.set('from', state.analyticsFrom);
    qs.set('to', state.analyticsTo);
  }
  try {
    const res = await apiFetch(`admin/analytics?${qs.toString()}`);
    if (res.ok) state.analyticsData = await res.json();
  } finally {
    state.analyticsLoading = false;
    if (state.activeTab === 'overview') renderOverview(state, can, switchTab, refreshAnalytics);
    else if (state.activeTab === 'analytics') renderAnalytics(state, can, refreshAnalytics);
  }
}

async function refreshMedia() {
  if (!can('media')) return;
  const r = await apiFetch('admin/media');
  if (r.ok) state.mediaItems = await r.json();
}

async function refreshUsersAndAudit() {
  if (can('users')) {
    const u = await apiFetch('admin/users');
    if (u.ok) state.usersList = await u.json();
  }
  if (can('audit')) {
    const a = await apiFetch('admin/audit');
    if (a.ok) state.auditLogs = await a.json();
  }
}

const REMEMBER_STORE_KEY = 'ms_admin_remember';
const REMEMBER_DB_NAME = 'ms_admin_keystore';
const REMEMBER_DB_STORE = 'keys';
const REMEMBER_KEY_ID = 'cred_aes_gcm';

function setAuthMessage(text = '', isError = false) {
  const msg = $('#auth-msg');
  if (!msg) return;
  msg.textContent = text;
  msg.className = `form-feedback${text ? (isError ? ' is-err' : ' is-ok') : ''}`;
  msg.hidden = !text;
}

function bytesToB64(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 1) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

function b64ToBytes(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i);
  return out;
}

function openKeyDb() {
  return new Promise((resolve, reject) => {
    if (!window.indexedDB) { reject(new Error('no_idb')); return; }
    const req = indexedDB.open(REMEMBER_DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(REMEMBER_DB_STORE)) {
        req.result.createObjectStore(REMEMBER_DB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('idb_err'));
  });
}

async function getOrCreateDeviceKey(createIfMissing) {
  if (!window.crypto?.subtle) return null;
  const db = await openKeyDb();
  const existing = await new Promise((resolve, reject) => {
    const tx = db.transaction(REMEMBER_DB_STORE, 'readonly');
    const req = tx.objectStore(REMEMBER_DB_STORE).get(REMEMBER_KEY_ID);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error);
  });
  if (existing) return existing;
  if (!createIfMissing) return null;
  const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  await new Promise((resolve, reject) => {
    const tx = db.transaction(REMEMBER_DB_STORE, 'readwrite');
    tx.objectStore(REMEMBER_DB_STORE).put(key, REMEMBER_KEY_ID);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  return key;
}

async function saveRememberedCred(username, password) {
  try {
    const key = await getOrCreateDeviceKey(true);
    if (!key) return;
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const encoded = new TextEncoder().encode(JSON.stringify({ u: username, p: password }));
    const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoded);
    localStorage.setItem(REMEMBER_STORE_KEY, JSON.stringify({
      v: 2,
      iv: bytesToB64(iv),
      ct: bytesToB64(new Uint8Array(ct)),
    }));
  } catch {
    // ignore storage errors
  }
  try {
    if (window.PasswordCredential && navigator.credentials?.store) {
      await navigator.credentials.store(new window.PasswordCredential({ id: username || 'admin', password }));
    }
  } catch {
    // browser credential manager optional
  }
}

async function loadRememberedCred() {
  try {
    const raw = localStorage.getItem(REMEMBER_STORE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed?.v !== 2 || !parsed.iv || !parsed.ct) {
      localStorage.removeItem(REMEMBER_STORE_KEY);
      return null;
    }
    const key = await getOrCreateDeviceKey(false);
    if (!key) return null;
    const plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: b64ToBytes(parsed.iv) },
      key,
      b64ToBytes(parsed.ct)
    );
    const data = JSON.parse(new TextDecoder().decode(plain));
    if (typeof data?.u === 'string' && typeof data?.p === 'string') {
      return { username: data.u, password: data.p };
    }
  } catch {
    localStorage.removeItem(REMEMBER_STORE_KEY);
  }
  return null;
}

async function clearRememberedCred() {
  try {
    localStorage.removeItem(REMEMBER_STORE_KEY);
    if (window.indexedDB) {
      const db = await openKeyDb();
      await new Promise((resolve) => {
        const tx = db.transaction(REMEMBER_DB_STORE, 'readwrite');
        tx.objectStore(REMEMBER_DB_STORE).delete(REMEMBER_KEY_ID);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
    }
  } catch {
    // ignore cleanup errors
  }
}

function bindPasswordToggles() {
  document.querySelectorAll('.pw-toggle-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetId = btn.getAttribute('data-target');
      const input = targetId ? document.getElementById(targetId) : null;
      if (!input) return;
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      btn.classList.toggle('is-visible', show);
      btn.setAttribute('aria-pressed', show ? 'true' : 'false');
      const label = show ? 'Ẩn mật khẩu' : 'Hiện mật khẩu';
      btn.setAttribute('aria-label', label);
      btn.setAttribute('title', label);
      input.focus({ preventScroll: true });
    });
  });
}

function resetPasswordVisibility() {
  document.querySelectorAll('.pw-toggle-btn').forEach((btn) => {
    const targetId = btn.getAttribute('data-target');
    const input = targetId ? document.getElementById(targetId) : null;
    if (input) input.type = 'password';
    btn.classList.remove('is-visible');
    btn.setAttribute('aria-pressed', 'false');
    btn.setAttribute('aria-label', 'Hiện mật khẩu');
    btn.setAttribute('title', 'Hiện mật khẩu');
  });
}

async function applyRememberedToForm() {
  const saved = await loadRememberedCred();
  const rememberEl = $('#auth-remember');
  const userEl = $('#auth-user');
  const pwEl = $('#auth-pw');
  if (saved && rememberEl && userEl && pwEl) {
    if (!userEl.value && saved.username) userEl.value = saved.username;
    if (!pwEl.value && saved.password) pwEl.value = saved.password;
    rememberEl.checked = true;
  }
}

function hideBootLoader() {
  const loader = $('#admin-boot-loader');
  if (loader) loader.hidden = true;
}

function showAuthScreen(mode) {
  hideBootLoader();
  state.authMode = mode;
  $('#auth-view').hidden = false;
  $('#panel').hidden = true;
  $('#logout-btn').hidden = true;
  closeAccountMenu();
  const acctBtn = $('#account-btn');
  if (acctBtn) acctBtn.hidden = true;
  $('#admin-header-actions')?.classList.add('is-empty');
  const descEl = $('#auth-desc');
  const userWrap = $('#auth-user-wrap');
  const userInput = $('#auth-user');
  const nameWrap = $('#auth-name-wrap');
  const pw2Wrap = $('#auth-pw2-wrap');
  const pw2 = $('#auth-pw2');
  const pw = $('#auth-pw');

  if (mode === 'setup') {
    $('#auth-title').textContent = 'Khởi tạo Super Admin đầu tiên';
    descEl.textContent = 'Hệ thống chưa có tài khoản nào. Tạo tài khoản quản trị đầu tiên (mật khẩu ≥ 10 ký tự).';
    descEl.hidden = false;
    $('#auth-submit').textContent = 'Tạo tài khoản Super Admin';
    userWrap.hidden = false;
    userInput.required = true;
    nameWrap.hidden = false;
    pw2Wrap.hidden = false;
    pw2.required = true;
    pw.setAttribute('autocomplete', 'new-password');
  } else {
    $('#auth-title').textContent = 'Đăng nhập quản trị';
    if (mode === 'env') {
      descEl.textContent = 'Đăng nhập bằng mật khẩu quản trị cấu hình trong biến môi trường.';
      descEl.hidden = false;
    } else {
      descEl.textContent = '';
      descEl.hidden = true;
    }
    $('#auth-submit').textContent = 'Đăng nhập';
    userWrap.hidden = mode === 'env';
    userInput.required = mode !== 'env';
    nameWrap.hidden = true;
    pw2Wrap.hidden = true;
    pw2.required = false;
    pw.setAttribute('autocomplete', 'current-password');
  }
}

async function readJsonSafe(res) {
  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

const IDLE_TIMEOUT_MS = 30 * 60 * 1000;
const IDLE_CHECK_INTERVAL_MS = 15 * 1000;
const ACTIVITY_THROTTLE_MS = 10 * 1000;
const LAST_ACTIVITY_KEY = 'ms_admin_last_activity';
const SESSION_EXPIRED_KEY = 'ms_admin_session_expired';
const SESSION_EXPIRED_MSG = 'Phiên đăng nhập đã hết hạn, hãy đăng nhập để tiếp tục';

let idleTimer = null;
let idleInterval = null;
let lastActivityWrite = 0;

function getStoredLastActivity() {
  try {
    const val = Number(localStorage.getItem(LAST_ACTIVITY_KEY) || 0);
    return Number.isFinite(val) && val > 0 ? val : 0;
  } catch {
    return 0;
  }
}

function setStoredLastActivity(ts = Date.now()) {
  lastActivityWrite = ts;
  try {
    localStorage.setItem(LAST_ACTIVITY_KEY, String(ts));
  } catch {
    // ignore storage errors
  }
}

function isSessionExpiredFlagged() {
  try {
    return localStorage.getItem(SESSION_EXPIRED_KEY) === '1';
  } catch {
    return false;
  }
}

function setSessionExpiredFlag() {
  try {
    localStorage.setItem(SESSION_EXPIRED_KEY, '1');
    localStorage.removeItem(LAST_ACTIVITY_KEY);
  } catch {
    // ignore storage errors
  }
}

function stopIdleTimers() {
  if (idleTimer) {
    clearTimeout(idleTimer);
    idleTimer = null;
  }
  if (idleInterval) {
    clearInterval(idleInterval);
    idleInterval = null;
  }
}

function clearIdleState() {
  stopIdleTimers();
  state.idleExpired = false;
  lastActivityWrite = 0;
  try {
    localStorage.removeItem(LAST_ACTIVITY_KEY);
    localStorage.removeItem(SESSION_EXPIRED_KEY);
  } catch {
    // ignore storage errors
  }
}

function clearSensitiveState() {
  state.currentUser = null;
  state.leads = [];
  state.usersList = [];
  state.auditLogs = [];
  state.healthInfo = null;
  state.analyticsData = null;
  state.selectedLeadDetail = null;
  state.mediaItems = [];
}

function triggerIdleLogout() {
  if (state.idleExpired || !state.currentUser) return;
  state.idleExpired = true;
  stopIdleTimers();
  setSessionExpiredFlag();
  clearSensitiveState();
  void apiFetch('logout', {}).catch(() => null);
}

function scheduleIdleTimer() {
  if (idleTimer) {
    clearTimeout(idleTimer);
    idleTimer = null;
  }
  if (!state.currentUser || state.idleExpired) return;
  const last = Math.max(lastActivityWrite, getStoredLastActivity());
  const elapsed = last > 0 ? Date.now() - last : 0;
  const remaining = IDLE_TIMEOUT_MS - elapsed;
  if (remaining <= 0) {
    triggerIdleLogout();
    return;
  }
  idleTimer = setTimeout(checkIdleTimeout, remaining + 50);
}

function checkIdleTimeout() {
  if (!state.currentUser || state.idleExpired) return;
  const last = Math.max(lastActivityWrite, getStoredLastActivity());
  if (last > 0 && Date.now() - last >= IDLE_TIMEOUT_MS) {
    triggerIdleLogout();
    return;
  }
  scheduleIdleTimer();
}

function recordUserActivity() {
  if (!state.currentUser || state.idleExpired) return;
  const now = Date.now();
  const last = Math.max(lastActivityWrite, getStoredLastActivity());
  if (last > 0 && now - last >= IDLE_TIMEOUT_MS) {
    triggerIdleLogout();
    return;
  }
  if (now - lastActivityWrite < ACTIVITY_THROTTLE_MS) return;
  setStoredLastActivity(now);
  scheduleIdleTimer();
}

function startIdleWatcher() {
  stopIdleTimers();
  state.idleExpired = false;
  try {
    localStorage.removeItem(SESSION_EXPIRED_KEY);
  } catch {
    // ignore storage errors
  }
  setStoredLastActivity(Date.now());
  scheduleIdleTimer();
  idleInterval = setInterval(checkIdleTimeout, IDLE_CHECK_INTERVAL_MS);
}

async function redirectToLoginExpired() {
  const alreadyOnLogin = !state.currentUser && !state.idleExpired && $('#auth-view') && !$('#auth-view').hidden;
  if (alreadyOnLogin) {
    setAuthMessage(SESSION_EXPIRED_MSG, true);
    return;
  }
  clearIdleState();
  clearSensitiveState();
  closeAccountMenu();
  document.querySelectorAll('.admin-modal-backdrop').forEach((node) => node.remove());
  clearToast();
  resetPasswordVisibility();
  const pw2El = $('#auth-pw2');
  if (pw2El) pw2El.value = '';
  showAuthScreen(state.currentMode === 'env' ? 'env' : 'login');
  await applyRememberedToForm();
  setAuthMessage(SESSION_EXPIRED_MSG, true);
}

function bindIdleListeners() {
  const activityEvents = ['pointerdown', 'keydown', 'scroll', 'touchstart', 'input', 'change', 'wheel'];
  activityEvents.forEach((evt) => {
    document.addEventListener(evt, recordUserActivity, { passive: true, capture: true });
  });

  document.addEventListener('click', (e) => {
    if (!state.idleExpired) return;
    e.preventDefault();
    e.stopPropagation();
    void redirectToLoginExpired();
  }, true);

  document.addEventListener('submit', (e) => {
    if (!state.idleExpired) return;
    e.preventDefault();
    e.stopPropagation();
    void redirectToLoginExpired();
  }, true);

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) checkIdleTimeout();
  });

  window.addEventListener('focus', () => checkIdleTimeout());

  window.addEventListener('storage', (e) => {
    if (e.key === LAST_ACTIVITY_KEY && e.newValue && state.currentUser && !state.idleExpired) {
      const nextTs = Number(e.newValue);
      if (Number.isFinite(nextTs) && nextTs > lastActivityWrite) {
        lastActivityWrite = nextTs;
        scheduleIdleTimer();
      }
    } else if (e.key === SESSION_EXPIRED_KEY && e.newValue === '1' && state.currentUser && !state.idleExpired) {
      state.idleExpired = true;
      stopIdleTimers();
      clearSensitiveState();
    }
  });
}

function describeRequestError(err) {
  if (err?.name === 'AbortError') {
    return 'Máy chủ phản hồi quá lâu. Vui lòng thử lại sau ít giây.';
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return 'Thiết bị đang ngoại tuyến. Vui lòng kiểm tra kết nối mạng và thử lại.';
  }
  return 'Không thể kết nối máy chủ. Vui lòng kiểm tra kết nối mạng hoặc thử lại.';
}

async function enterPanel(status, preloadedData = null) {
  hideBootLoader();
  state.currentUser = status.user || { id: 0, username: 'admin', display_name: 'Quản trị viên', role: 'super_admin' };
  state.currentMode = status.mode;
  let siteData = preloadedData;
  if (!siteData) {
    siteData = await loadSiteData().catch(() => loadCachedSiteData());
  }
  state.D = siteData || { settings: {}, home: {}, services: [], solutions: [], plans: [], projects: [], posts: [], pages: [] };
  syncAdminBrand(state.D.settings);

  const [hRes, lRes] = await Promise.all([
    apiFetch('admin/health', undefined, 10000).catch(() => null),
    can('leads') ? apiFetch('admin/leads', undefined, 10000).catch(() => null) : Promise.resolve(null),
  ]);
  if (hRes && hRes.ok) state.healthInfo = await hRes.json().catch(() => null);
  if (lRes && lRes.ok) state.leads = (await lRes.json().catch(() => [])) || [];

  $('#auth-view').hidden = true;
  $('#panel').hidden = false;
  $('#logout-btn').hidden = false;
  $('#admin-header-actions')?.classList.remove('is-empty');
  const acctBtn = $('#account-btn');
  if (acctBtn) {
    acctBtn.hidden = false;
    const uTitle = `${state.currentUser.display_name || state.currentUser.username} (${ROLE_LABELS[state.currentUser.role] || state.currentUser.role})`;
    acctBtn.setAttribute('title', `${uTitle} — Tài khoản & đổi mật khẩu`);
    acctBtn.setAttribute('aria-label', `${uTitle} — Tài khoản và menu nhanh`);
  }
  syncAccountMenuUser(state.currentUser);

  renderSidebar();
  const firstAllowed = FLAT_NAV.find((i) => can(i.perm))?.id || 'overview';
  const hashTab = String(window.location.hash || '').replace(/^#/, '').trim();
  let savedTab = '';
  try { savedTab = sessionStorage.getItem(ACTIVE_TAB_KEY) || ''; } catch { savedTab = ''; }
  const preferredTab = hashTab || savedTab || state.activeTab;
  const preferredNav = FLAT_NAV.find((n) => n.id === preferredTab);
  switchTab(preferredNav && can(preferredNav.perm) ? preferredNav.id : firstAllowed);

  startIdleWatcher();
  Promise.all([refreshMedia(), refreshUsersAndAudit(), refreshAnalytics(false)]).catch(() => {});
}

function openProfileModal(section = 'all') {
  const u = state.currentUser;
  if (!u) return;
  const isEnv = u.source === 'env';
  const showInfo = section === 'all' || section === 'info';
  const showPassword = section === 'all' || section === 'password';
  const modalTitle =
    section === 'info' ? 'Thông tin tài khoản' : section === 'password' ? 'Đổi mật khẩu' : 'Tài khoản & đổi mật khẩu';
  const initialUser = String(u.username || '').trim();
  const initialEmail = String(u.email || '').trim() || initialUser;
  const userIn = el('input', { type: 'text', value: initialUser, placeholder: 'Nhập tên đăng nhập (3–60 ký tự)', maxlength: '60', autocomplete: 'username', required: showInfo, disabled: isEnv });
  const nameIn = el('input', { type: 'text', value: u.display_name || '', placeholder: 'Tên hiển thị', maxlength: '80', disabled: isEnv });
  const emailIn = el('input', { type: 'text', inputmode: 'email', value: initialEmail, placeholder: 'email@domain.com hoặc trùng tên đăng nhập', maxlength: '160', disabled: isEnv });
  let emailFollowsUser = !u.email || String(u.email).trim().toLowerCase() === initialUser.toLowerCase();
  userIn.addEventListener('input', () => {
    if (emailFollowsUser) emailIn.value = userIn.value.trim().toLowerCase();
  });
  emailIn.addEventListener('input', () => {
    const em = emailIn.value.trim().toLowerCase();
    emailFollowsUser = !em || em === userIn.value.trim().toLowerCase();
  });
  const curPwIn = el('input', { type: 'password', autocomplete: 'current-password', placeholder: 'Nhập mật khẩu hiện tại', disabled: isEnv });
  const newPwIn = el('input', { type: 'password', autocomplete: 'new-password', placeholder: section === 'password' ? 'Tối thiểu 10 ký tự' : 'Tối thiểu 10 ký tự (bỏ trống nếu không đổi)', disabled: isEnv });
  const confirmPwIn = el('input', { type: 'password', autocomplete: 'new-password', placeholder: 'Nhập lại mật khẩu mới', disabled: isEnv });
  const feedbackEl = el('p', { class: 'form-feedback', role: 'status', 'aria-live': 'polite', hidden: true });
  const saveLabel = section === 'password' ? 'Cập nhật mật khẩu' : 'Lưu thay đổi';
  const saveBtn = el('button', { type: 'submit', class: 'btn btn-primary btn-sm', disabled: isEnv }, saveLabel);

  const setMsg = (msg, isErr = false) => {
    feedbackEl.hidden = !msg;
    feedbackEl.textContent = msg;
    feedbackEl.className = `form-feedback${msg ? (isErr ? ' is-err' : ' is-ok') : ''}`;
  };

  let modalRef = null;
  const form = el(
    'form',
    {
      class: 'stack-form',
      onSubmit: async (e) => {
        e.preventDefault();
        setMsg('');
        const nextUser = showInfo ? userIn.value.trim().toLowerCase() : initialUser.toLowerCase();
        const nextEmail = showInfo ? (emailIn.value.trim() || nextUser) : initialEmail;
        if (showInfo && (nextUser.length < 3 || nextUser.length > 60)) {
          setMsg('Tên đăng nhập cần từ 3 đến 60 ký tự.', true);
          return;
        }
        const newPw = showPassword ? newPwIn.value : '';
        const confirmPw = showPassword ? confirmPwIn.value : '';
        if (section === 'password') {
          if (!curPwIn.value) { setMsg('Vui lòng nhập mật khẩu hiện tại.', true); return; }
          if (!newPw) { setMsg('Vui lòng nhập mật khẩu mới.', true); return; }
        }
        if (newPw) {
          if (!curPwIn.value) { setMsg('Vui lòng nhập mật khẩu hiện tại.', true); return; }
          if (newPw.length < 10) { setMsg('Mật khẩu mới cần ít nhất 10 ký tự.', true); return; }
          if (newPw !== confirmPw) { setMsg('Mật khẩu xác nhận không khớp.', true); return; }
        }
        saveBtn.disabled = true;
        saveBtn.textContent = 'Đang lưu...';
        try {
          const res = await apiFetch('admin/profile', {
            username: nextUser,
            display_name: showInfo ? nameIn.value.trim() : (u.display_name || ''),
            email: nextEmail,
            current_password: showPassword ? curPwIn.value : '',
            new_password: newPw,
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok) {
            setMsg(data.error || 'Không thể cập nhật thông tin.', true);
            return;
          }
          if (data.user) {
            state.currentUser = data.user;
            const acctBtn = $('#account-btn');
            if (acctBtn) {
              const uTitle = `${data.user.display_name || data.user.username} (${ROLE_LABELS[data.user.role] || data.user.role})`;
              acctBtn.setAttribute('title', `${uTitle} — Tài khoản & đổi mật khẩu`);
              acctBtn.setAttribute('aria-label', `${uTitle} — Tài khoản và menu nhanh`);
            }
            syncAccountMenuUser(data.user);
          }
          if (can('users')) refreshUsersAndAudit().then(() => { if (state.activeTab === 'users') renderUsers(state, refreshUsersAndAudit); }).catch(() => {});
          toast(
            section === 'password'
              ? 'Đã đổi mật khẩu thành công.'
              : newPw
                ? 'Đã cập nhật thông tin và đổi mật khẩu thành công.'
                : 'Đã cập nhật thông tin tài khoản.'
          );
          if (modalRef) modalRef.close();
        } catch {
          setMsg('Không thể kết nối máy chủ.', true);
        } finally {
          saveBtn.disabled = isEnv;
          saveBtn.textContent = saveLabel;
        }
      },
    },
    el(
      'div',
      { class: 'profile-summary-head' },
      el('div', { class: 'profile-avatar' }, svgIcon(ADMIN_ICONS.user, 22)),
      el(
        'div',
        { class: 'profile-summary-info' },
        el('strong', { text: u.display_name || u.username }),
        el(
          'div',
          { class: 'lead-btn-row' },
          el('span', { class: 'field-hint', text: `${u.username} · ${ROLE_LABELS[u.role] || u.role}` })
        )
      )
    ),
    isEnv
      ? el('p', { class: 'form-feedback is-err', text: 'Tài khoản này cấu hình qua biến môi trường (Env). Vui lòng đổi mật khẩu trong Environment Variables.' })
      : null,
    showInfo ? el('div', { class: 'form-row-2' }, field('Tên đăng nhập', userIn, '', true), field('Email', emailIn)) : null,
    showInfo ? field('Tên hiển thị', nameIn) : null,
    section === 'all' ? el('div', { class: 'profile-divider', text: 'Đổi mật khẩu (tùy chọn)' }) : null,
    showPassword ? field('Mật khẩu hiện tại', makePasswordField(curPwIn, 'Hiện mật khẩu hiện tại'), '', section === 'password') : null,
    showPassword ? el('div', { class: 'form-row-2' }, field('Mật khẩu mới', makePasswordField(newPwIn, 'Hiện mật khẩu mới'), '', section === 'password'), field('Xác nhận mật khẩu mới', makePasswordField(confirmPwIn, 'Hiện mật khẩu xác nhận'), '', section === 'password')) : null,
    feedbackEl,
    el(
      'div',
      { class: 'admin-modal-actions' },
      el('button', { type: 'button', class: 'btn btn-outline btn-sm', onClick: () => modalRef?.close() }, 'Đóng'),
      saveBtn
    )
  );

  modalRef = openAdminModal({
    title: modalTitle,
    maxWidth: '520px',
    bodyNodes: [form],
  });
}

function isMobileHeader() {
  return window.matchMedia('(max-width: 900px)').matches;
}

function syncAccountMenuUser(user) {
  if (!user) return;
  const nameEl = $('#account-menu-name');
  const roleEl = $('#account-menu-role');
  if (nameEl) nameEl.textContent = user.display_name || user.username || 'Quản trị viên';
  if (roleEl) roleEl.textContent = `${user.username || ''} · ${ROLE_LABELS[user.role] || user.role || ''}`.replace(/^\s*·\s*|\s*·\s*$/g, '');
}

function closeAccountMenu() {
  const menu = $('#account-menu');
  const btn = $('#account-btn');
  if (menu) menu.hidden = true;
  if (btn) btn.setAttribute('aria-expanded', 'false');
}

function toggleAccountMenu() {
  const menu = $('#account-menu');
  const btn = $('#account-btn');
  if (!menu || !btn) return;
  const willOpen = menu.hidden;
  menu.hidden = !willOpen;
  btn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
}

async function performLogout() {
  closeAccountMenu();
  clearIdleState();
  await apiFetch('logout', {}).catch(() => null);
  clearSensitiveState();
  resetPasswordVisibility();
  $('#auth-pw2').value = '';
  const saved = await loadRememberedCred();
  if (saved) {
    $('#auth-user').value = saved.username;
    $('#auth-pw').value = saved.password;
    $('#auth-remember').checked = true;
  } else {
    $('#auth-pw').value = '';
    $('#auth-remember').checked = false;
  }
  setAuthMessage('');
  showAuthScreen(state.currentMode === 'env' ? 'env' : 'login');
}

async function boot() {
  bindPasswordToggles();
  bindIdleListeners();
  setUnauthorizedHandler(() => {
    if (state.currentUser || state.idleExpired) {
      void redirectToLoginExpired();
    }
  });

  $('#account-btn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (isMobileHeader()) {
      toggleAccountMenu();
    } else {
      closeAccountMenu();
      openProfileModal();
    }
  });

  $('#account-menu-profile')?.addEventListener('click', () => {
    closeAccountMenu();
    openProfileModal('info');
  });

  $('#account-menu-password')?.addEventListener('click', () => {
    closeAccountMenu();
    openProfileModal('password');
  });

  $('#account-menu-home')?.addEventListener('click', () => {
    closeAccountMenu();
  });

  $('#account-menu-logout')?.addEventListener('click', () => {
    void performLogout();
  });

  document.addEventListener('click', (e) => {
    const wrap = $('#account-menu-wrap');
    if (wrap && !wrap.contains(e.target)) closeAccountMenu();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeAccountMenu();
  });

  window.addEventListener('resize', () => {
    if (!isMobileHeader()) closeAccountMenu();
  });

  $('#auth-remember')?.addEventListener('change', (e) => {
    if (!e.target.checked) void clearRememberedCred();
  });

  $('#logout-btn').addEventListener('click', () => {
    void performLogout();
  });

  $('#auth-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const submitBtn = $('#auth-submit');
    const username = $('#auth-user').value.trim();
    const pw = $('#auth-pw').value;
    const pw2 = $('#auth-pw2').value;
    const remember = Boolean($('#auth-remember')?.checked);
    setAuthMessage('');

    if (state.authMode === 'setup') {
      if (pw.length < 10) { setAuthMessage('Mật khẩu cần ít nhất 10 ký tự.', true); return; }
      if (pw !== pw2) { setAuthMessage('Mật khẩu xác nhận không khớp.', true); return; }
    }

    const prevLabel = submitBtn.textContent;
    submitBtn.disabled = true;
    submitBtn.textContent = 'Đang xác thực...';

    try {
      const res = await apiFetch(state.authMode === 'setup' ? 'setup' : 'login', {
        username,
        display_name: $('#auth-display').value.trim(),
        password: pw,
      });
      const data = await readJsonSafe(res);
      if (!res.ok) {
        const fallback = res.status >= 500
          ? 'Máy chủ API đang gặp sự cố. Vui lòng kiểm tra cấu hình D1 hoặc thử lại.'
          : 'Không thể xác thực. Vui lòng kiểm tra lại thông tin.';
        const baseErr = data?.error || fallback;
        if (res.status === 401) {
          setAuthMessage(`${baseErr} Hãy kiểm tra lại tên đăng nhập, mật khẩu (tắt Caps Lock) hoặc bỏ chọn Ghi nhớ nếu mật khẩu cũ đã đổi.`, true);
          $('#auth-pw')?.focus({ preventScroll: true });
          $('#auth-pw')?.select?.();
        } else {
          setAuthMessage(baseErr, true);
        }
        return;
      }

      if (remember) {
        await saveRememberedCred(username, pw);
      } else {
        await clearRememberedCred();
      }

      const statusRes = await apiFetch('auth-status');
      const status = await readJsonSafe(statusRes);
      if (!statusRes.ok || !status?.authenticated) {
        setAuthMessage(
          status?.error || 'Không giữ được phiên đăng nhập. Vui lòng kiểm tra cookie trình duyệt và thử lại.',
          true
        );
        return;
      }
      resetPasswordVisibility();
      try {
        await enterPanel(status);
      } catch (panelErr) {
        console.error('Admin enterPanel error:', panelErr);
        toast('Đã đăng nhập nhưng một số dữ liệu giao diện gặp lỗi tải. Vui lòng tải lại trang.', true);
      }
    } catch (err) {
      console.error('Admin auth error:', err);
      setAuthMessage(describeRequestError(err), true);
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = prevLabel;
    }
  });

  let res;
  let publicData = null;
  try {
    [publicData, res] = await Promise.all([
      loadSiteData().catch(() => loadCachedSiteData()),
      apiFetch('auth-status'),
    ]);
  } catch (err) {
    console.error('Admin boot auth-status error:', err);
    if (publicData?.settings) syncAdminBrand(publicData.settings);
    showAuthScreen('login');
    await applyRememberedToForm();
    setAuthMessage(describeRequestError(err), true);
    return;
  }

  if (publicData?.settings) syncAdminBrand(publicData.settings);
  const status = await readJsonSafe(res).catch(() => null);
  if (!res.ok || !status || typeof status !== 'object') {
    showAuthScreen('login');
    await applyRememberedToForm();
    setAuthMessage(
      status?.error || 'Máy chủ API chưa phản hồi đúng định dạng. Vui lòng kiểm tra cấu hình backend.',
      true
    );
    return;
  }
  if (status.authenticated) {
    const lastActive = getStoredLastActivity();
    const expiredLocally = isSessionExpiredFlagged() || (lastActive > 0 && Date.now() - lastActive >= IDLE_TIMEOUT_MS);
    if (expiredLocally) {
      await apiFetch('logout', {}).catch(() => null);
      clearIdleState();
      showAuthScreen(status.mode === 'env' ? 'env' : 'login');
      await applyRememberedToForm();
      setAuthMessage(SESSION_EXPIRED_MSG, true);
      return;
    }
    try {
      await enterPanel(status, publicData);
    } catch (panelErr) {
      console.error('Admin boot enterPanel error:', panelErr);
      toast('Không thể khởi tạo đầy đủ bảng điều khiển. Vui lòng tải lại trang.', true);
    }
  } else {
    const wasExpired = isSessionExpiredFlagged();
    clearIdleState();
    showAuthScreen(status.mode === 'setup' ? 'setup' : status.mode || 'login');
    await applyRememberedToForm();
    if (wasExpired) setAuthMessage(SESSION_EXPIRED_MSG, true);
  }
}

boot();
