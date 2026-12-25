import { DEFAULT_BRAND, ROLE_LABELS, apiFetch, applyBrandTheme, hasPermission, loadSiteData, safeHref } from '../shared.js';
import { $, ADMIN_ICONS, clearToast, el, svgIcon, toast } from './dom.js';
import { renderHomeEditor, renderPlans, renderPosts, renderProjects, renderServices, renderSolutions } from './views-cms.js';
import { renderLeads, renderOverview, renderAnalytics } from './views-crm.js';
import { renderMedia, renderSettings, renderSystem, renderUsers } from './views-system.js';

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
};

const can = (perm) => Boolean(state.currentUser && hasPermission(state.currentUser.role, perm));

function syncAdminBrand(settings) {
  const s = settings || {};
  applyBrandTheme(s);
  const brandName = s.name || DEFAULT_BRAND.name;
  const markHref = safeHref(s.logoMarkLightUrl || DEFAULT_BRAND.logoMarkLightUrl, true) || DEFAULT_BRAND.logoMarkLightUrl;
  const nameEl = $('#admin-brand-name');
  const markEl = $('#admin-brand-mark');
  const linkEl = $('#admin-brand-link');
  if (nameEl) nameEl.textContent = brandName;
  if (markEl) markEl.setAttribute('src', markHref);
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

function switchTab(id) {
  state.activeTab = id;
  clearToast();
  document.querySelectorAll('.sidebar-btn').forEach((b) => {
    b.classList.toggle('is-active', b.getAttribute('data-tab') === id);
  });
  document.querySelectorAll('.tab-panel').forEach((p) => {
    p.hidden = p.id !== `tab-${id}`;
  });
  renderCurrentTab();
}

function renderCurrentTab() {
  switch (state.activeTab) {
    case 'overview': renderOverview(state, can, switchTab); break;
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
    if (state.activeTab === 'overview') renderOverview(state, can, switchTab);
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

function showAuthScreen(mode) {
  state.authMode = mode;
  $('#auth-view').hidden = false;
  $('#panel').hidden = true;
  $('#logout-btn').hidden = true;
  $('#current-user-label').hidden = true;
  $('#admin-header-actions')?.classList.add('is-empty');
  const userWrap = $('#auth-user-wrap');
  const userInput = $('#auth-user');
  const nameWrap = $('#auth-name-wrap');
  const pw2Wrap = $('#auth-pw2-wrap');
  const pw2 = $('#auth-pw2');
  const pw = $('#auth-pw');

  if (mode === 'setup') {
    $('#auth-title').textContent = 'Khởi tạo Super Admin đầu tiên';
    $('#auth-desc').textContent = 'Hệ thống chưa có tài khoản nào. Tạo tài khoản quản trị đầu tiên (mật khẩu ≥ 10 ký tự). Form này tự khóa vĩnh viễn sau khi thiết lập.';
    $('#auth-submit').textContent = 'Tạo tài khoản Super Admin';
    userWrap.hidden = false;
    userInput.required = true;
    nameWrap.hidden = false;
    pw2Wrap.hidden = false;
    pw2.required = true;
    pw.setAttribute('autocomplete', 'new-password');
  } else {
    $('#auth-title').textContent = 'Đăng nhập quản trị';
    $('#auth-desc').textContent = mode === 'env' ? 'Đăng nhập bằng mật khẩu quản trị cấu hình trong biến môi trường.' : 'Đăng nhập bằng tài khoản quản trị của bạn.';
    $('#auth-submit').textContent = 'Đăng nhập';
    userWrap.hidden = mode === 'env';
    userInput.required = mode !== 'env';
    nameWrap.hidden = true;
    pw2Wrap.hidden = true;
    pw2.required = false;
    pw.setAttribute('autocomplete', 'current-password');
  }
}

async function enterPanel(status) {
  state.currentUser = status.user;
  state.currentMode = status.mode;
  state.D = await loadSiteData();
  syncAdminBrand(state.D.settings);
  const hRes = await apiFetch('admin/health');
  if (hRes.ok) state.healthInfo = await hRes.json();
  if (can('leads')) {
    const lRes = await apiFetch('admin/leads');
    if (lRes.ok) state.leads = await lRes.json();
  }
  await Promise.all([refreshMedia(), refreshUsersAndAudit(), refreshAnalytics(false)]);

  $('#auth-view').hidden = true;
  $('#panel').hidden = false;
  $('#logout-btn').hidden = false;
  $('#admin-header-actions')?.classList.remove('is-empty');
  $('#top-csv-btn').hidden = !can('leads');
  const uLabel = $('#current-user-label');
  uLabel.hidden = false;
  uLabel.textContent = `${state.currentUser.display_name} (${ROLE_LABELS[state.currentUser.role] || state.currentUser.role})`;
  $('#auth-mode-note').textContent =
    state.healthInfo?.storageMode === 'persistent_d1'
      ? 'Kết nối dữ liệu bền vững: Cloudflare D1.'
      : 'Chế độ Preview cục bộ (in-memory RAM). Khi deploy lên Cloudflare Pages, dữ liệu sẽ lưu bền vững trên D1.';

  renderSidebar();
  const firstAllowed = FLAT_NAV.find((i) => can(i.perm))?.id || 'overview';
  switchTab(can(FLAT_NAV.find((n) => n.id === state.activeTab)?.perm || 'dashboard') ? state.activeTab : firstAllowed);
}

async function boot() {
  $('#logout-btn').addEventListener('click', async () => {
    await apiFetch('logout', {});
    state.currentUser = null;
    state.leads = [];
    $('#auth-pw').value = '';
    $('#auth-pw2').value = '';
    showAuthScreen(state.currentMode === 'env' ? 'env' : 'login');
  });

  $('#auth-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const msg = $('#auth-msg');
    const pw = $('#auth-pw').value;
    const pw2 = $('#auth-pw2').value;
    msg.className = 'form-feedback';
    msg.textContent = '';

    if (state.authMode === 'setup') {
      if (pw.length < 10) { msg.className = 'form-feedback is-err'; msg.textContent = 'Mật khẩu cần ít nhất 10 ký tự.'; return; }
      if (pw !== pw2) { msg.className = 'form-feedback is-err'; msg.textContent = 'Mật khẩu xác nhận không khớp.'; return; }
    }

    const res = await apiFetch(state.authMode === 'setup' ? 'setup' : 'login', {
      username: $('#auth-user').value.trim(),
      display_name: $('#auth-display').value.trim(),
      password: pw,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      msg.className = 'form-feedback is-err';
      msg.textContent = data.error || 'Không thể xác thực.';
      return;
    }
    const statusRes = await apiFetch('auth-status');
    const status = await statusRes.json();
    await enterPanel(status);
  });

  try {
    const publicData = await loadSiteData().catch(() => null);
    if (publicData?.settings) syncAdminBrand(publicData.settings);
    const res = await apiFetch('auth-status');
    const status = await res.json();
    if (status.authenticated) {
      await enterPanel(status);
    } else {
      showAuthScreen(status.mode === 'setup' ? 'setup' : status.mode);
    }
  } catch {
    showAuthScreen('login');
    $('#auth-msg').className = 'form-feedback is-err';
    $('#auth-msg').textContent = 'Không thể kết nối máy chủ.';
  }
}

boot();
