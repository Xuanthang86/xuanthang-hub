import {
  LEAD_STATUSES,
  PROJECT_STATUSES,
  ROLE_LABELS,
  USER_ROLES,
  apiFetch,
  hasPermission,
  loadSiteData,
} from './shared.js';

const $ = (s) => document.querySelector(s);
let D = null;
let currentUser = null;
let currentMode = 'login';
let authMode = 'login';
let activeTab = 'overview';

let leads = [];
let leadSearch = '';
let leadStatusFilter = '';
let leadPage = 1;
let selectedLeadDetail = null;
const PAGE_SIZE = 15;

let mediaItems = [];
let mediaSearch = '';
let usersList = [];
let auditLogs = [];
let healthInfo = null;

function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') node.className = v;
    else if (k === 'text') node.textContent = v;
    else if (k.startsWith('on') && typeof v === 'function') {
      node.addEventListener(k.slice(2).toLowerCase(), v);
    } else if (v !== undefined && v !== null && v !== false) {
      node.setAttribute(k, v === true ? '' : String(v));
    }
  }
  for (const ch of children) {
    if (ch === null || ch === undefined || ch === false) continue;
    node.append(typeof ch === 'string' ? document.createTextNode(ch) : ch);
  }
  return node;
}

function toast(msg, isError = false) {
  const node = $('#admin-toast');
  node.hidden = false;
  node.className = `form-feedback admin-toast ${isError ? 'is-err' : 'is-ok'}`;
  node.textContent = msg;
}

function clearToast() {
  const node = $('#admin-toast');
  node.hidden = true;
  node.textContent = '';
}

function field(label, input, hint = '') {
  return el('div', { class: 'field' }, el('label', { text: label }), input, hint ? el('span', { class: 'field-hint', text: hint }) : null);
}

function confirmActionButton(label, confirmLabel, cls, onConfirm) {
  let armed = false;
  const btn = el('button', { type: 'button', class: cls }, label);
  btn.addEventListener('click', async () => {
    if (!armed) {
      armed = true;
      btn.textContent = confirmLabel;
      setTimeout(() => {
        if (armed) {
          armed = false;
          btn.textContent = label;
        }
      }, 4000);
      return;
    }
    armed = false;
    btn.textContent = label;
    await onConfirm();
  });
  return btn;
}

const can = (perm) => Boolean(currentUser && hasPermission(currentUser.role, perm));

async function saveContent(key, value) {
  const res = await apiFetch('admin/content', { key, value });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    toast(data.error || 'Lưu thất bại.', true);
    return false;
  }
  D[key] = data.value ?? value;
  toast('Đã lưu thay đổi.');
  return true;
}

const NAV_ITEMS = [
  { id: 'overview', label: 'Tổng quan', perm: 'dashboard' },
  { id: 'leads', label: 'Khách hàng (CRM)', perm: 'leads' },
  { id: 'home', label: 'Trang chủ & Hero', perm: 'content' },
  { id: 'projects', label: 'Dự án', perm: 'content' },
  { id: 'solutions', label: 'Giải pháp', perm: 'content' },
  { id: 'services', label: 'Dịch vụ', perm: 'content' },
  { id: 'plans', label: 'Bảng giá', perm: 'content' },
  { id: 'posts', label: 'Kiến thức (Blog)', perm: 'content' },
  { id: 'media', label: 'Thư viện Media', perm: 'media' },
  { id: 'users', label: 'Tài khoản & Audit', perm: 'users' },
  { id: 'settings', label: 'Cài đặt, SEO & Pháp lý', perm: 'content' },
  { id: 'system', label: 'Hệ thống & Sao lưu', perm: 'dashboard' },
];

function renderSidebar() {
  const items = NAV_ITEMS.filter((i) => can(i.perm));
  $('#admin-sidebar').replaceChildren(
    ...items.map((item) =>
      el(
        'button',
        {
          type: 'button',
          class: `sidebar-btn${activeTab === item.id ? ' is-active' : ''}`,
          'data-tab': item.id,
          onClick: () => switchTab(item.id),
        },
        item.label
      )
    )
  );
}

function switchTab(id) {
  activeTab = id;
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
  switch (activeTab) {
    case 'overview': renderOverview(); break;
    case 'leads': renderLeads(); break;
    case 'home': renderHomeEditor(); break;
    case 'projects': renderProjects(); break;
    case 'solutions': renderSolutions(); break;
    case 'services': renderServices(); break;
    case 'plans': renderPlans(); break;
    case 'posts': renderPosts(); break;
    case 'media': renderMedia(); break;
    case 'users': renderUsers(); break;
    case 'settings': renderSettings(); break;
    case 'system': renderSystem(); break;
  }
}

function renderOverview() {
  const box = $('#tab-overview');
  const activeProjects = (D.projects || []).filter((p) => !p.hidden && p.status !== 'Tạm ẩn').length;
  const pubPosts = (D.posts || []).filter((p) => p.published).length;
  const newLeads = leads.filter((l) => l.status === 'Mới').length;
  const activeLeads = leads.filter((l) => ['Đã tiếp nhận', 'Đang tư vấn', 'Đang khảo sát', 'Đang thương lượng'].includes(l.status)).length;
  const quotedLeads = leads.filter((l) => l.status === 'Đã báo giá').length;
  const closedLeads = leads.filter((l) => l.status === 'Chốt').length;

  const stats = el(
    'div',
    { class: 'stats-row' },
    el('div', { class: 'stat-tile' }, el('span', { class: 'stat-label', text: 'Dự án đang hiển thị' }), el('span', { class: 'stat-value tabular', text: `${activeProjects}/${(D.projects || []).length}` })),
    el('div', { class: 'stat-tile' }, el('span', { class: 'stat-label', text: 'Dịch vụ / Gói giá' }), el('span', { class: 'stat-value tabular', text: `${(D.services || []).length} / ${(D.plans || []).length}` })),
    el('div', { class: 'stat-tile' }, el('span', { class: 'stat-label', text: 'Bài viết đã đăng' }), el('span', { class: 'stat-value tabular', text: `${pubPosts}/${(D.posts || []).length}` })),
    el('div', { class: 'stat-tile' }, el('span', { class: 'stat-label', text: 'Yêu cầu tư vấn (Mới)' }), el('span', { class: 'stat-value tabular', text: can('leads') ? `${leads.length} (${newLeads})` : '—' }))
  );

  const blocks = [stats];

  if (can('leads')) {
    const counts = LEAD_STATUSES.map((s) => ({ status: s, n: leads.filter((l) => l.status === s).length }));
    const maxN = Math.max(1, ...counts.map((c) => c.n));
    blocks.push(
      el(
        'div',
        { class: 'editor-card', style: 'margin-bottom:16px' },
        el('h2', { text: 'Phân bổ khách hàng tiềm năng (dữ liệu thực tế)' }),
        el('p', { class: 'muted', text: `Mới: ${newLeads} · Đang xử lý: ${activeLeads} · Đã báo giá: ${quotedLeads} · Đã chốt: ${closedLeads}` }),
        el(
          'div',
          { class: 'bar-chart' },
          ...counts.map((c) =>
            el(
              'div',
              { class: 'bar-row' },
              el('span', { text: c.status }),
              el('div', { class: 'bar-track' }, el('div', { class: 'bar-fill', style: `width:${Math.round((c.n / maxN) * 100)}%` })),
              el('span', { class: 'tabular', style: 'text-align:right', text: String(c.n) })
            )
          )
        )
      )
    );
  }

  if (can('audit') && auditLogs.length) {
    blocks.push(
      el(
        'div',
        { class: 'editor-card' },
        el('h2', { text: 'Hoạt động gần đây' }),
        el(
          'ul',
          { class: 'timeline-list' },
          ...auditLogs.slice(0, 8).map((a) =>
            el('li', {}, el('strong', { text: a.username }), ` · ${a.action} (${a.target}) — `, el('span', { class: 'muted', text: `${a.detail} · ${a.created}` }))
          )
        )
      )
    );
  }

  box.replaceChildren(...blocks);
}

function renderLeads() {
  const box = $('#tab-leads');
  const qIn = el('input', { type: 'search', value: leadSearch, placeholder: 'Tìm tên, SĐT, email, dịch vụ…' });
  qIn.addEventListener('input', () => {
    leadSearch = qIn.value;
    leadPage = 1;
    renderLeads();
  });

  const stSel = el('select', {});
  stSel.append(new Option('Tất cả trạng thái', '', false, !leadStatusFilter));
  LEAD_STATUSES.forEach((s) => stSel.append(new Option(s, s, false, leadStatusFilter === s)));
  stSel.addEventListener('change', () => {
    leadStatusFilter = stSel.value;
    leadPage = 1;
    renderLeads();
  });

  const q = leadSearch.trim().toLowerCase();
  const filtered = leads.filter((l) => {
    if (leadStatusFilter && l.status !== leadStatusFilter) return false;
    if (!q) return true;
    return `${l.name} ${l.contact} ${l.phone} ${l.email} ${l.pick} ${l.note} ${l.memo} ${l.assigned_to}`.toLowerCase().includes(q);
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  if (leadPage > totalPages) leadPage = totalPages;
  const pageRows = filtered.slice((leadPage - 1) * PAGE_SIZE, leadPage * PAGE_SIZE);

  const tbody = el(
    'tbody',
    {},
    ...(pageRows.length
      ? pageRows.map((l) =>
          el(
            'tr',
            {},
            el('td', {}, el('strong', { text: l.name }), el('div', { class: 'muted', text: l.contact || l.phone || l.email })),
            el('td', {}, el('div', { text: l.pick || 'Tư vấn chung' }), l.customer_type ? el('div', { class: 'field-hint', text: `${l.customer_type}${l.budget ? ' · ' + l.budget : ''}` }) : null),
            el('td', {}, el('div', { text: l.status }), l.assigned_to ? el('div', { class: 'field-hint', text: `Phụ trách: ${l.assigned_to}` }) : null),
            el('td', { class: 'tabular muted', text: l.created || '' }),
            el(
              'td',
              {},
              el(
                'div',
                { class: 'lead-btn-row' },
                el('button', { type: 'button', class: 'btn btn-outline btn-sm', onClick: () => openLeadDetail(l.id) }, 'Chi tiết'),
                can('leads_delete')
                  ? confirmActionButton('Xóa', 'Xác nhận xóa', 'btn btn-danger btn-sm', async () => {
                      const res = await apiFetch('admin/lead/delete', { id: l.id });
                      if (res.ok) {
                        leads = leads.filter((x) => x.id !== l.id);
                        if (selectedLeadDetail?.lead?.id === l.id) selectedLeadDetail = null;
                        toast(`Đã xóa yêu cầu #${l.id}.`);
                        renderLeads();
                      }
                    })
                  : null
              )
            )
          )
        )
      : [el('tr', {}, el('td', { colspan: '5', class: 'muted', text: 'Không có yêu cầu nào.' }))])
  );

  const detailPanel = selectedLeadDetail ? renderLeadDetailBox(selectedLeadDetail) : null;

  const pager = el(
    'div',
    { class: 'admin-toolbar', style: 'margin-top:12px' },
    el('span', { class: 'field-hint tabular', text: `Hiển thị ${pageRows.length}/${filtered.length} · Trang ${leadPage}/${totalPages}` }),
    el(
      'div',
      { class: 'lead-btn-row' },
      el('button', { type: 'button', class: 'btn btn-outline btn-sm', disabled: leadPage <= 1, onClick: () => { leadPage -= 1; renderLeads(); } }, 'Trước'),
      el('button', { type: 'button', class: 'btn btn-outline btn-sm', disabled: leadPage >= totalPages, onClick: () => { leadPage += 1; renderLeads(); } }, 'Sau')
    )
  );

  box.replaceChildren(
    el('div', { class: 'admin-toolbar' }, el('div', { class: 'admin-toolbar-group' }, qIn, stSel), el('a', { class: 'btn btn-outline btn-sm', href: '/api/admin/csv', download: 'leads-xuanthang.csv' }, 'Xuất CSV')),
    el('div', { class: 'table-wrap' }, el('table', { class: 'data-table' }, el('thead', {}, el('tr', {}, el('th', { text: 'Khách hàng' }), el('th', { text: 'Nhu cầu' }), el('th', { text: 'Trạng thái' }), el('th', { text: 'Thời gian' }), el('th', { text: 'Thao tác' }))), tbody)),
    pager,
    detailPanel
  );
}

async function openLeadDetail(id) {
  const res = await apiFetch(`admin/lead/${id}`);
  if (!res.ok) return toast('Không tải được chi tiết yêu cầu.', true);
  selectedLeadDetail = await res.json();
  renderLeads();
}

function renderLeadDetailBox(detail) {
  const l = detail.lead;
  const stSel = el('select', {});
  LEAD_STATUSES.forEach((s) => stSel.append(new Option(s, s, false, s === l.status)));
  const assignedIn = el('input', { value: l.assigned_to || '', placeholder: 'Tên người phụ trách' });
  const memoIn = el('textarea', { rows: '2' });
  memoIn.value = l.memo || '';
  const noteIn = el('textarea', { rows: '2', placeholder: 'Thêm ghi chú trao đổi mới…' });

  return el(
    'div',
    { class: 'crm-detail-box stack-form' },
    el(
      'div',
      { class: 'editor-card-head' },
      el('h3', { text: `Chi tiết #${l.id} — ${l.name}` }),
      el('button', { type: 'button', class: 'btn btn-outline btn-sm', onClick: () => { selectedLeadDetail = null; renderLeads(); } }, 'Đóng')
    ),
    el('p', { class: 'muted', text: `Liên hệ: ${l.contact || ''} | Zalo: ${l.zalo || '—'} | Email: ${l.email || '—'} | Lĩnh vực: ${l.industry || '—'} | Ngân sách: ${l.budget || '—'} | Thời gian: ${l.timeline || '—'}` }),
    l.note ? el('p', { class: 'preserve-lines', text: `Nội dung khách gửi: ${l.note}` }) : null,
    el('div', { class: 'form-row-2' }, field('Trạng thái xử lý', stSel), field('Người phụ trách', assignedIn)),
    field('Ghi chú tóm tắt', memoIn),
    el(
      'div',
      { class: 'lead-btn-row' },
      el(
        'button',
        {
          type: 'button',
          class: 'btn btn-primary btn-sm',
          onClick: async () => {
            const res = await apiFetch('admin/lead', { id: l.id, status: stSel.value, assigned_to: assignedIn.value.trim(), memo: memoIn.value.trim() });
            if (res.ok) {
              const target = leads.find((x) => x.id === l.id);
              if (target) {
                target.status = stSel.value;
                target.assigned_to = assignedIn.value.trim();
                target.memo = memoIn.value.trim();
              }
              toast('Đã cập nhật trạng thái khách hàng.');
              await openLeadDetail(l.id);
            } else {
              toast('Không thể cập nhật.', true);
            }
          },
        },
        'Lưu cập nhật'
      )
    ),
    el('hr', { style: 'border:0;border-top:1px solid var(--border);margin:8px 0' }),
    field('Thêm ghi chú nội bộ', noteIn),
    el(
      'button',
      {
        type: 'button',
        class: 'btn btn-outline btn-sm',
        style: 'justify-self:start',
        onClick: async () => {
          if (!noteIn.value.trim()) return;
          const res = await apiFetch('admin/lead/note', { lead_id: l.id, content: noteIn.value.trim() });
          if (res.ok) {
            toast('Đã thêm ghi chú.');
            await openLeadDetail(l.id);
          }
        },
      },
      'Lưu ghi chú'
    ),
    el('h3', { text: 'Ghi chú nội bộ' }),
    el('ul', { class: 'timeline-list' }, ...(detail.notes || []).map((n) => el('li', {}, el('strong', { text: n.author }), ` · ${n.created}: `, n.content))),
    el('h3', { text: 'Lịch sử trạng thái' }),
    el('ul', { class: 'timeline-list' }, ...(detail.history || []).map((h) => el('li', {}, el('strong', { text: h.actor }), ` · ${h.from_status || 'Mới'} → ${h.to_status} (${h.created})`)))
  );
}

function renderHomeEditor() {
  const box = $('#tab-home');
  const h = { ...(D.home || {}) };
  const kickerIn = el('input', { value: h.heroKicker || '' });
  const titleIn = el('input', { value: h.heroTitle || '' });
  const leadIn = el('textarea', { rows: '3' });
  leadIn.value = h.heroLead || '';
  const c1 = el('input', { value: h.heroPrimaryCta || '' });
  const c2 = el('input', { value: h.heroSecondaryCta || '' });
  const c3 = el('input', { value: h.heroTertiaryCta || '' });
  const i1 = el('input', { value: h.heroImageMain || '' });
  const i2 = el('input', { value: h.heroImageSub1 || '' });
  const i3 = el('input', { value: h.heroImageSub2 || '' });
  const sections = (h.sections || []).map((s) => ({ ...s }));

  const secList = el('div', { class: 'editor-list' });
  const drawSecs = () => {
    secList.replaceChildren(
      ...sections.map((s, idx) => {
        const chk = el('input', { type: 'checkbox', checked: s.visible !== false });
        chk.addEventListener('change', () => { s.visible = chk.checked; });
        return el(
          'div',
          { class: 'service-row' },
          el('label', { class: 'checkbox-row' }, chk, s.label),
          el(
            'div',
            { class: 'lead-btn-row' },
            el('button', { type: 'button', class: 'btn btn-outline btn-sm', disabled: idx === 0, onClick: () => { [sections[idx - 1], sections[idx]] = [sections[idx], sections[idx - 1]]; drawSecs(); } }, 'Lên'),
            el('button', { type: 'button', class: 'btn btn-outline btn-sm', disabled: idx === sections.length - 1, onClick: () => { [sections[idx + 1], sections[idx]] = [sections[idx], sections[idx + 1]]; drawSecs(); } }, 'Xuống')
          )
        );
      })
    );
  };
  drawSecs();

  box.replaceChildren(
    el(
      'form',
      {
        class: 'editor-card stack-form',
        onSubmit: async (e) => {
          e.preventDefault();
          await saveContent('home', {
            heroKicker: kickerIn.value.trim(),
            heroTitle: titleIn.value.trim(),
            heroLead: leadIn.value.trim(),
            heroPrimaryCta: c1.value.trim(),
            heroSecondaryCta: c2.value.trim(),
            heroTertiaryCta: c3.value.trim(),
            heroImageMain: i1.value.trim(),
            heroImageSub1: i2.value.trim(),
            heroImageSub2: i3.value.trim(),
            sections,
          });
        },
      },
      el('h2', { text: 'Cấu hình Hero & thứ tự trang chủ' }),
      field('Nhãn trên tiêu đề', kickerIn),
      field('Tiêu đề chính (Hero)', titleIn),
      field('Mô tả ngắn', leadIn),
      el('div', { class: 'form-row-2' }, field('CTA chính', c1), field('CTA phụ 1', c2)),
      field('CTA phụ 2', c3),
      el('div', { class: 'form-row-2' }, field('Ảnh chính Hero', i1), field('Ảnh phụ 1', i2)),
      field('Ảnh phụ 2', i3),
      el('h3', { text: 'Ẩn / hiện và sắp xếp các khu vực trang chủ' }),
      secList,
      el('button', { type: 'submit', class: 'btn btn-primary btn-sm', style: 'justify-self:start' }, 'Lưu trang chủ')
    )
  );
}

function renderProjects() {
  const box = $('#tab-projects');
  const items = D.projects || [];
  const addBtn = el('button', { type: 'button', class: 'btn btn-primary btn-sm', onClick: () => {
    D.projects = [{ id: `du-an-${Date.now().toString(36)}`, group: 'Website bán hàng', status: 'Đang phát triển', title: 'Dự án mới', desc: '', detail: '', mods: [], arch: '', fit: '', repo: '', demo: '', img: '', imgNote: '', order: items.length + 1, pin: false, hidden: true }, ...items];
    renderProjects();
  } }, 'Thêm dự án');

  const cards = items.map((p, idx) => {
    const idIn = el('input', { value: p.id || '' });
    const grpIn = el('input', { value: p.group || '' });
    const stSel = el('select', {});
    PROJECT_STATUSES.forEach((s) => stSel.append(new Option(s, s, false, s === (p.status || 'Đang phát triển'))));
    const ordIn = el('input', { type: 'number', value: String(p.order ?? idx + 1) });
    const titleIn = el('input', { value: p.title || '' });
    const descIn = el('textarea', { rows: '2' }); descIn.value = p.desc || '';
    const detailIn = el('textarea', { rows: '3' }); detailIn.value = p.detail || '';
    const modsIn = el('textarea', { rows: '3' }); modsIn.value = (p.mods || []).join('\n');
    const archIn = el('input', { value: p.arch || '' });
    const fitIn = el('input', { value: p.fit || '' });
    const demoIn = el('input', { value: p.demo || '', placeholder: 'Chỉ điền khi đã xác minh https://...' });
    const repoIn = el('input', { value: p.repo || '', placeholder: 'https://github.com/...' });
    const imgIn = el('input', { value: p.img || '', placeholder: '/assets/... hoặc https://...' });
    const imgNoteIn = el('input', { value: p.imgNote || '' });
    const pinIn = el('input', { type: 'checkbox', checked: Boolean(p.pin) });
    const hidIn = el('input', { type: 'checkbox', checked: Boolean(p.hidden) });

    return el(
      'div',
      { class: 'editor-card' },
      el(
        'div',
        { class: 'editor-card-head' },
        el('strong', { text: `${p.title} (${p.status || 'Đang phát triển'})${p.hidden ? ' · Ẩn' : ''}` }),
        el(
          'div',
          { class: 'lead-btn-row' },
          el('button', { type: 'button', class: 'btn btn-primary btn-sm', onClick: async () => {
            const next = [...D.projects];
            next[idx] = { id: idIn.value.trim(), group: grpIn.value.trim(), status: stSel.value, order: Number(ordIn.value) || 1, title: titleIn.value.trim(), desc: descIn.value.trim(), detail: detailIn.value.trim(), mods: modsIn.value.split('\n').map((x) => x.trim()).filter(Boolean), arch: archIn.value.trim(), fit: fitIn.value.trim(), demo: demoIn.value.trim(), repo: repoIn.value.trim(), img: imgIn.value.trim(), imgNote: imgNoteIn.value.trim(), pin: pinIn.checked, hidden: hidIn.checked };
            if (await saveContent('projects', next)) renderProjects();
          } }, 'Lưu'),
          confirmActionButton('Xóa', 'Xác nhận xóa', 'btn btn-danger btn-sm', async () => {
            if (await saveContent('projects', D.projects.filter((_, i) => i !== idx))) renderProjects();
          })
        )
      ),
      el(
        'div',
        { class: 'stack-form' },
        el('div', { class: 'form-row-2' }, field('Mã (slug)', idIn), field('Danh mục', grpIn)),
        el('div', { class: 'form-row-2' }, field('Trạng thái triển khai', stSel), field('Thứ tự', ordIn)),
        field('Tên sản phẩm', titleIn),
        field('Mô tả ngắn', descIn),
        field('Mô tả chi tiết', detailIn),
        el('div', { class: 'form-row-2' }, field('Công nghệ (đã xác minh)', archIn), field('Đối tượng phù hợp', fitIn)),
        field('Tính năng nổi bật (mỗi dòng 1 mục)', modsIn),
        el('div', { class: 'form-row-2' }, field('Link demo (https://)', demoIn), field('Link GitHub (https://)', repoIn)),
        el('div', { class: 'form-row-2' }, field('Ảnh đại diện', imgIn), field('Chú thích ảnh', imgNoteIn)),
        el('div', { class: 'lead-btn-row' }, el('label', { class: 'checkbox-row' }, pinIn, 'Đánh dấu nổi bật'), el('label', { class: 'checkbox-row' }, hidIn, 'Tạm ẩn'))
      )
    );
  });
  box.replaceChildren(el('div', { class: 'admin-toolbar' }, el('span', { class: 'muted', text: `${items.length} sản phẩm/dự án` }), addBtn), el('div', { class: 'editor-list' }, ...cards));
}

function renderSolutions() {
  const box = $('#tab-solutions');
  const items = D.solutions || [];
  const addBtn = el('button', { type: 'button', class: 'btn btn-primary btn-sm', onClick: () => {
    D.solutions = [...items, { id: `giai-phap-${Date.now().toString(36)}`, title: 'Giải pháp mới', summary: '', benefits: '', features: [], fit: '', scope: '', img: '', order: items.length + 1, published: true }];
    renderSolutions();
  } }, 'Thêm giải pháp');

  box.replaceChildren(
    el('div', { class: 'admin-toolbar' }, el('span', { class: 'muted', text: `${items.length} nhóm giải pháp` }), addBtn),
    el('div', { class: 'editor-list' }, ...items.map((s, idx) => {
      const idIn = el('input', { value: s.id || '' });
      const titleIn = el('input', { value: s.title || '' });
      const sumIn = el('textarea', { rows: '2' }); sumIn.value = s.summary || '';
      const benIn = el('textarea', { rows: '2' }); benIn.value = s.benefits || '';
      const featIn = el('textarea', { rows: '3' }); featIn.value = (s.features || []).join('\n');
      const fitIn = el('input', { value: s.fit || '' });
      const scopeIn = el('input', { value: s.scope || '' });
      const imgIn = el('input', { value: s.img || '' });
      const pubIn = el('input', { type: 'checkbox', checked: s.published !== false });
      return el('div', { class: 'editor-card' },
        el('div', { class: 'editor-card-head' }, el('strong', { text: s.title }), el('div', { class: 'lead-btn-row' },
          el('button', { type: 'button', class: 'btn btn-primary btn-sm', onClick: async () => {
            const next = [...D.solutions];
            next[idx] = { id: idIn.value.trim(), title: titleIn.value.trim(), summary: sumIn.value.trim(), benefits: benIn.value.trim(), features: featIn.value.split('\n').map((f) => f.trim()).filter(Boolean), fit: fitIn.value.trim(), scope: scopeIn.value.trim(), img: imgIn.value.trim(), order: s.order || idx + 1, published: pubIn.checked };
            if (await saveContent('solutions', next)) renderSolutions();
          } }, 'Lưu'),
          confirmActionButton('Xóa', 'Xác nhận xóa', 'btn btn-danger btn-sm', async () => {
            if (await saveContent('solutions', D.solutions.filter((_, i) => i !== idx))) renderSolutions();
          })
        )),
        el('div', { class: 'stack-form' },
          el('div', { class: 'form-row-2' }, field('Mã (slug)', idIn), field('Tiêu đề', titleIn)),
          field('Tóm tắt', sumIn),
          field('Lợi ích chính', benIn),
          field('Chức năng (mỗi dòng 1 mục)', featIn),
          el('div', { class: 'form-row-2' }, field('Đối tượng phù hợp', fitIn), field('Ảnh đại diện', imgIn)),
          field('Phạm vi triển khai', scopeIn),
          el('label', { class: 'checkbox-row' }, pubIn, 'Hiển thị công khai')
        )
      );
    }))
  );
}

function renderServices() {
  const box = $('#tab-services');
  const items = D.services || [];
  const addBtn = el('button', { type: 'button', class: 'btn btn-primary btn-sm', onClick: () => {
    D.services = [...items, { id: `dich-vu-${Date.now().toString(36)}`, group: 'Website', title: 'Dịch vụ mới', desc: '', scope: '', published: true, order: items.length + 1 }];
    renderServices();
  } }, 'Thêm dịch vụ');

  box.replaceChildren(
    el('div', { class: 'admin-toolbar' }, el('span', { class: 'muted', text: `${items.length} dịch vụ` }), addBtn),
    el('div', { class: 'editor-list' }, ...items.map((s, idx) => {
      const grpIn = el('input', { value: s.group || '' });
      const titleIn = el('input', { value: s.title || '' });
      const descIn = el('input', { value: s.desc || '' });
      const scopeIn = el('input', { value: s.scope || '' });
      const pubIn = el('input', { type: 'checkbox', checked: s.published !== false });
      return el('div', { class: 'editor-card' },
        el('div', { class: 'editor-card-head' }, el('strong', { text: `${s.group} · ${s.title}` }), el('div', { class: 'lead-btn-row' },
          el('button', { type: 'button', class: 'btn btn-primary btn-sm', onClick: async () => {
            const next = [...D.services];
            next[idx] = { ...s, group: grpIn.value.trim(), title: titleIn.value.trim(), desc: descIn.value.trim(), scope: scopeIn.value.trim(), published: pubIn.checked };
            if (await saveContent('services', next)) renderServices();
          } }, 'Lưu'),
          confirmActionButton('Xóa', 'Xác nhận xóa', 'btn btn-danger btn-sm', async () => {
            if (await saveContent('services', D.services.filter((_, i) => i !== idx))) renderServices();
          })
        )),
        el('div', { class: 'stack-form' },
          el('div', { class: 'form-row-2' }, field('Nhóm', grpIn), field('Tên dịch vụ', titleIn)),
          field('Mô tả', descIn),
          field('Phạm vi', scopeIn),
          el('label', { class: 'checkbox-row' }, pubIn, 'Hiển thị công khai')
        )
      );
    }))
  );
}

function renderPlans() {
  const box = $('#tab-plans');
  const items = D.plans || [];
  const addBtn = el('button', { type: 'button', class: 'btn btn-primary btn-sm', onClick: () => {
    D.plans = [...items, { id: `goi-${Date.now().toString(36)}`, name: 'Gói mới', desc: '', priceType: 'contact', price: 'Liên hệ báo giá', features: '', ctaLabel: 'Nhận báo giá', hot: false, published: true, order: items.length + 1 }];
    renderPlans();
  } }, 'Thêm gói');

  box.replaceChildren(
    el('div', { class: 'admin-toolbar' }, el('span', { class: 'muted', text: `${items.length} gói dịch vụ` }), addBtn),
    el('div', { class: 'editor-list' }, ...items.map((x, idx) => {
      const nameIn = el('input', { value: x.name || '' });
      const descIn = el('input', { value: x.desc || '' });
      const ptSel = el('select', {});
      [['contact', 'Liên hệ báo giá'], ['fixed', 'Giá cố định'], ['range', 'Khoảng giá'], ['from', 'Giá từ']].forEach(([v, l]) => ptSel.append(new Option(l, v, false, (x.priceType || 'contact') === v)));
      const priceIn = el('input', { value: x.price || '' });
      const ctaIn = el('input', { value: x.ctaLabel || '' });
      const featIn = el('textarea', { rows: '4' }); featIn.value = x.features || '';
      const hotIn = el('input', { type: 'checkbox', checked: Boolean(x.hot) });
      const pubIn = el('input', { type: 'checkbox', checked: x.published !== false });
      return el('div', { class: 'editor-card' },
        el('div', { class: 'editor-card-head' }, el('strong', { text: `${x.name}${x.hot ? ' · Phổ biến' : ''}` }), el('div', { class: 'lead-btn-row' },
          el('button', { type: 'button', class: 'btn btn-primary btn-sm', onClick: async () => {
            const next = [...D.plans];
            next[idx] = { ...x, name: nameIn.value.trim(), desc: descIn.value.trim(), priceType: ptSel.value, price: priceIn.value.trim(), ctaLabel: ctaIn.value.trim(), features: featIn.value.trim(), hot: hotIn.checked, published: pubIn.checked };
            if (await saveContent('plans', next)) renderPlans();
          } }, 'Lưu'),
          confirmActionButton('Xóa', 'Xác nhận xóa', 'btn btn-danger btn-sm', async () => {
            if (await saveContent('plans', D.plans.filter((_, i) => i !== idx))) renderPlans();
          })
        )),
        el('div', { class: 'stack-form' },
          el('div', { class: 'form-row-2' }, field('Tên gói', nameIn), field('Hình thức giá', ptSel)),
          el('div', { class: 'form-row-2' }, field('Giá hiển thị', priceIn), field('Nhãn nút CTA', ctaIn)),
          field('Mô tả ngắn', descIn),
          field('Danh sách tính năng (mỗi dòng 1 mục)', featIn),
          el('div', { class: 'lead-btn-row' }, el('label', { class: 'checkbox-row' }, hotIn, 'Đánh dấu phổ biến'), el('label', { class: 'checkbox-row' }, pubIn, 'Hiển thị công khai'))
        )
      );
    }))
  );
}

function renderPosts() {
  const box = $('#tab-posts');
  const items = D.posts || [];
  const addBtn = el('button', { type: 'button', class: 'btn btn-primary btn-sm', onClick: () => {
    D.posts = [{ id: `bai-${Date.now().toString(36)}`, category: 'Kiến thức website', title: 'Bài viết mới', date: new Date().toISOString().slice(0, 10), img: '', excerpt: '', body: '', seoTitle: '', seoDescription: '', published: false }, ...items];
    renderPosts();
  } }, 'Thêm bài viết');

  box.replaceChildren(
    el('div', { class: 'admin-toolbar' }, el('span', { class: 'muted', text: `${items.length} bài viết` }), addBtn),
    el('div', { class: 'editor-list' }, ...items.map((x, idx) => {
      const idIn = el('input', { value: x.id || '' });
      const catIn = el('input', { value: x.category || 'Kiến thức website' });
      const dateIn = el('input', { type: 'date', value: x.date || '' });
      const titleIn = el('input', { value: x.title || '' });
      const imgIn = el('input', { value: x.img || '' });
      const exIn = el('input', { value: x.excerpt || '' });
      const bodyIn = el('textarea', { rows: '6' }); bodyIn.value = x.body || '';
      const seoT = el('input', { value: x.seoTitle || '' });
      const seoD = el('input', { value: x.seoDescription || '' });
      const pubIn = el('input', { type: 'checkbox', checked: Boolean(x.published) });

      return el('div', { class: 'editor-card' },
        el('div', { class: 'editor-card-head' }, el('strong', { text: `${x.title}${x.published ? '' : ' (Nháp)'}` }), el('div', { class: 'lead-btn-row' },
          el('button', { type: 'button', class: 'btn btn-primary btn-sm', onClick: async () => {
            const next = [...D.posts];
            next[idx] = { id: idIn.value.trim(), category: catIn.value.trim(), date: dateIn.value, title: titleIn.value.trim(), img: imgIn.value.trim(), excerpt: exIn.value.trim(), body: bodyIn.value.trim(), seoTitle: seoT.value.trim(), seoDescription: seoD.value.trim(), published: pubIn.checked };
            if (await saveContent('posts', next)) renderPosts();
          } }, 'Lưu'),
          confirmActionButton('Xóa', 'Xác nhận xóa', 'btn btn-danger btn-sm', async () => {
            if (await saveContent('posts', D.posts.filter((_, i) => i !== idx))) renderPosts();
          })
        )),
        el('div', { class: 'stack-form' },
          el('div', { class: 'form-row-2' }, field('Slug', idIn), field('Danh mục', catIn)),
          el('div', { class: 'form-row-2' }, field('Ngày đăng', dateIn), field('Ảnh đại diện', imgIn)),
          field('Tiêu đề', titleIn),
          field('Tóm tắt', exIn),
          el('div', { class: 'lead-btn-row' },
            el('button', { type: 'button', class: 'btn btn-outline btn-sm', onClick: () => { bodyIn.value += '\n## Tiêu đề mục\n'; } }, '+ Tiêu đề H2'),
            el('button', { type: 'button', class: 'btn btn-outline btn-sm', onClick: () => { bodyIn.value += '\n- Ý gạch đầu dòng'; } }, '+ Danh sách')
          ),
          field('Nội dung (hỗ trợ ## tiêu đề và - danh sách an toàn)', bodyIn),
          el('div', { class: 'form-row-2' }, field('SEO Title', seoT), field('SEO Description', seoD)),
          el('label', { class: 'checkbox-row' }, pubIn, 'Xuất bản công khai')
        )
      );
    }))
  );
}

function renderMedia() {
  const box = $('#tab-media');
  const urlIn = el('input', { placeholder: 'https://... hoặc /assets/ten-anh.jpg' });
  const nameIn = el('input', { placeholder: 'Tên gợi nhớ' });
  const catIn = el('input', { value: 'Dự án', placeholder: 'Danh mục' });
  const altIn = el('input', { placeholder: 'Mô tả alt cho SEO' });

  const addForm = el('form', {
    class: 'editor-card stack-form',
    style: 'margin-bottom:20px',
    onSubmit: async (e) => {
      e.preventDefault();
      const res = await apiFetch('admin/media', { url: urlIn.value.trim(), name: nameIn.value.trim(), category: catIn.value.trim(), alt: altIn.value.trim() });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        toast('Đã thêm ảnh vào thư viện.');
        urlIn.value = ''; nameIn.value = ''; altIn.value = '';
        await refreshMedia();
        renderMedia();
      } else toast(data.error || 'Không thêm được ảnh.', true);
    },
  },
    el('h2', { text: 'Thêm hình ảnh (URL HTTPS an toàn hoặc /assets/)' }),
    el('div', { class: 'form-row-2' }, field('URL hình ảnh', urlIn), field('Tên ảnh', nameIn)),
    el('div', { class: 'form-row-2' }, field('Danh mục', catIn), field('Alt text (SEO)', altIn)),
    el('button', { type: 'submit', class: 'btn btn-primary btn-sm', style: 'justify-self:start' }, 'Lưu vào thư viện')
  );

  const qIn = el('input', { type: 'search', value: mediaSearch, placeholder: 'Tìm ảnh theo tên hoặc URL…' });
  qIn.addEventListener('input', () => { mediaSearch = qIn.value; renderMedia(); });
  const q = mediaSearch.trim().toLowerCase();
  const list = mediaItems.filter((m) => !q || `${m.name} ${m.url} ${m.category}`.toLowerCase().includes(q));

  const grid = el('div', { class: 'media-grid' },
    ...list.map((m) => {
      const img = el('img', { src: m.url, alt: m.alt || m.name, loading: 'lazy', referrerpolicy: 'no-referrer' });
      return el('div', { class: 'media-card' }, img,
        el('div', { class: 'media-card-body' },
          el('strong', { text: m.name }),
          el('span', { class: 'field-hint', text: `${m.category} · ${m.usageCount || 0} nơi đang dùng` }),
          el('input', { value: m.url, readonly: true, 'aria-label': 'Đường dẫn ảnh' }),
          el('div', { class: 'lead-btn-row' },
            confirmActionButton('Xóa', 'Xác nhận xóa', 'btn btn-danger btn-sm', async () => {
              const res = await apiFetch('admin/media/delete', { id: m.id });
              const data = await res.json().catch(() => ({}));
              if (res.ok) {
                toast('Đã xóa ảnh.');
                await refreshMedia();
                renderMedia();
              } else toast(data.error || 'Không thể xóa ảnh đang sử dụng.', true);
            })
          )
        )
      );
    })
  );

  box.replaceChildren(addForm, el('div', { class: 'admin-toolbar' }, qIn), grid);
}

function renderUsers() {
  const box = $('#tab-users');
  const uIn = el('input', { placeholder: 'ten-dang-nhap (ít nhất 3 ký tự)' });
  const dIn = el('input', { placeholder: 'Tên hiển thị' });
  const eIn = el('input', { type: 'email', placeholder: 'Email (tùy chọn)' });
  const rSel = el('select', {});
  USER_ROLES.forEach((r) => rSel.append(new Option(ROLE_LABELS[r], r)));
  const pIn = el('input', { type: 'password', placeholder: 'Mật khẩu tối thiểu 10 ký tự' });

  const createForm = el('form', {
    class: 'editor-card stack-form',
    style: 'margin-bottom:20px',
    onSubmit: async (e) => {
      e.preventDefault();
      const res = await apiFetch('admin/users', { username: uIn.value.trim(), display_name: dIn.value.trim(), email: eIn.value.trim(), role: rSel.value, password: pIn.value });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        toast('Đã tạo tài khoản.');
        uIn.value = ''; dIn.value = ''; eIn.value = ''; pIn.value = '';
        await refreshUsersAndAudit();
        renderUsers();
      } else toast(data.error || 'Không thể tạo tài khoản.', true);
    },
  },
    el('h2', { text: 'Tạo tài khoản nhân viên / phân quyền RBAC' }),
    el('div', { class: 'form-row-2' }, field('Tên đăng nhập', uIn), field('Tên hiển thị', dIn)),
    el('div', { class: 'form-row-2' }, field('Vai trò', rSel), field('Email', eIn)),
    field('Mật khẩu ban đầu', pIn),
    el('button', { type: 'submit', class: 'btn btn-primary btn-sm', style: 'justify-self:start' }, 'Tạo tài khoản')
  );

  const userTable = el('div', { class: 'table-wrap', style: 'margin-bottom:20px' },
    el('table', { class: 'data-table' },
      el('thead', {}, el('tr', {}, el('th', { text: 'Tài khoản' }), el('th', { text: 'Vai trò' }), el('th', { text: 'Trạng thái' }), el('th', { text: 'Thao tác' }))),
      el('tbody', {}, ...usersList.map((u) =>
        el('tr', {},
          el('td', {}, el('strong', { text: u.username }), el('div', { class: 'field-hint', text: u.display_name })),
          el('td', { text: ROLE_LABELS[u.role] || u.role }),
          el('td', { text: u.active ? 'Đang hoạt động' : 'Đã khóa' }),
          el('td', {}, el('div', { class: 'lead-btn-row' },
            el('button', { type: 'button', class: 'btn btn-outline btn-sm', onClick: async () => {
              const res = await apiFetch('admin/users/revoke', { id: u.id });
              toast(res.ok ? 'Đã thu hồi toàn bộ phiên đăng nhập.' : 'Thao tác thất bại.', !res.ok);
            } }, 'Thu hồi phiên'),
            u.id !== currentUser?.id ? el('button', { type: 'button', class: 'btn btn-outline btn-sm', onClick: async () => {
              const res = await apiFetch('admin/users', { id: u.id, display_name: u.display_name, email: u.email, role: u.role, active: u.active ? 0 : 1 });
              if (res.ok) { toast('Đã cập nhật trạng thái tài khoản.'); await refreshUsersAndAudit(); renderUsers(); }
            } }, u.active ? 'Khóa' : 'Mở khóa') : null
          ))
        )
      ))
    )
  );

  const auditTable = el('div', { class: 'editor-card' },
    el('h2', { text: 'Nhật ký thao tác (Audit Logs)' }),
    el('ul', { class: 'timeline-list' }, ...(auditLogs.length ? auditLogs.slice(0, 40).map((a) =>
      el('li', {}, el('strong', { text: a.username }), ` · ${a.action} · ${a.target} — `, el('span', { class: 'muted', text: `${a.detail} (${a.created})` }))
    ) : [el('li', { class: 'muted', text: 'Chưa có nhật ký.' })]))
  );

  box.replaceChildren(createForm, userTable, auditTable);
}

function renderSettings() {
  const box = $('#tab-settings');
  const s = D.settings || {};
  const fields = {
    name: el('input', { value: s.name || '' }),
    tagline: el('input', { value: s.tagline || '' }),
    domain: el('input', { value: s.domain || 'https://xuanthang.io.vn' }),
    phone: el('input', { value: s.phone || '' }),
    zalo: el('input', { value: s.zalo || '' }),
    email: el('input', { type: 'email', value: s.email || '' }),
    facebook: el('input', { value: s.facebook || '', placeholder: 'https://facebook.com/...' }),
    address: el('input', { value: s.address || '' }),
    seoTitle: el('input', { value: s.seoTitle || '' }),
    seoDescription: el('textarea', { rows: '2' }),
    ogImage: el('input', { value: s.ogImage || '' }),
    footerNote: el('input', { value: s.footerNote || '' }),
  };
  fields.seoDescription.value = s.seoDescription || '';

  const form = el('form', {
    class: 'editor-card stack-form',
    onSubmit: async (e) => {
      e.preventDefault();
      await saveContent('settings', {
        ...s,
        name: fields.name.value.trim(),
        tagline: fields.tagline.value.trim(),
        domain: fields.domain.value.trim(),
        phone: fields.phone.value.trim(),
        zalo: fields.zalo.value.trim(),
        email: fields.email.value.trim(),
        facebook: fields.facebook.value.trim(),
        address: fields.address.value.trim(),
        seoTitle: fields.seoTitle.value.trim(),
        seoDescription: fields.seoDescription.value.trim(),
        ogImage: fields.ogImage.value.trim(),
        footerNote: fields.footerNote.value.trim(),
      });
    },
  },
    el('h2', { text: 'Thông tin website & SEO mặc định' }),
    el('div', { class: 'form-row-2' }, field('Tên thương hiệu', fields.name), field('Tên miền chính', fields.domain)),
    field('Tagline', fields.tagline),
    el('div', { class: 'form-row-2' }, field('Điện thoại', fields.phone), field('Zalo', fields.zalo)),
    el('div', { class: 'form-row-2' }, field('Email', fields.email), field('Facebook (https://)', fields.facebook)),
    field('Địa chỉ (tùy chọn)', fields.address),
    field('SEO Title mặc định', fields.seoTitle),
    field('SEO Description mặc định', fields.seoDescription),
    el('div', { class: 'form-row-2' }, field('Ảnh Open Graph', fields.ogImage), field('Ghi chú chân trang', fields.footerNote)),
    el('button', { type: 'submit', class: 'btn btn-primary btn-sm', style: 'justify-self:start' }, 'Lưu cài đặt')
  );

  const pageInputs = Object.entries(D.pages || {}).map(([title, content]) => {
    const area = el('textarea', { rows: '4' });
    area.value = content || '';
    return { title, area };
  });
  const legalCard = el('div', { class: 'editor-card stack-form' },
    el('h2', { text: 'Trang pháp lý & chính sách' }),
    ...pageInputs.map((x) => field(x.title, x.area)),
    el('button', { type: 'button', class: 'btn btn-primary btn-sm', style: 'justify-self:start', onClick: async () => {
      const next = {};
      for (const x of pageInputs) next[x.title] = x.area.value.trim();
      await saveContent('pages', next);
    } }, 'Lưu trang pháp lý')
  );

  box.replaceChildren(el('div', { class: 'editor-list' }, form, legalCard));
}

function renderSystem() {
  const box = $('#tab-system');
  const infoCard = el('div', { class: 'editor-card stack-form' },
    el('h2', { text: 'Trạng thái hệ thống' }),
    el('p', { text: `Lưu trữ: ${healthInfo?.database || 'Đang kiểm tra…'}` }),
    el('p', { class: 'muted tabular', text: healthInfo ? `Leads: ${healthInfo.counts.leads} · Tài khoản: ${healthInfo.counts.users} · Media: ${healthInfo.counts.media} · Nhật ký: ${healthInfo.counts.auditLogs} · Webhook: ${healthInfo.webhookConfigured ? 'Đã cấu hình' : 'Chưa cấu hình'}` : '' }),
    healthInfo?.storageMode === 'memory_preview'
      ? el('p', { class: 'form-feedback is-err', text: 'Lưu ý: Môi trường preview hiện dùng bộ nhớ RAM (reset khi khởi động lại), KHÔNG tương đương Production Cloudflare D1.' })
      : null,
    can('backup') ? el('a', { class: 'btn btn-outline btn-sm', style: 'justify-self:start', href: '/api/admin/backup', download: 'xuanthang-hub-backup.json' }, 'Tải bản sao lưu JSON') : null
  );

  const blocks = [infoCard];
  if (can('restore')) {
    const area = el('textarea', { class: 'code-area', placeholder: 'Dán nội dung object "content" từ file backup JSON để khôi phục CMS (không ghi đè tài khoản/session)...' });
    const chk = el('input', { type: 'checkbox' });
    blocks.push(
      el('div', { class: 'editor-card stack-form' },
        el('h2', { text: 'Khôi phục nội dung CMS (có xác nhận)' }),
        el('p', { class: 'muted', text: 'Chỉ khôi phục dữ liệu nội dung CMS được kiểm tra schema hợp lệ. Không ghi đè tài khoản quản trị hay session.' }),
        area,
        el('label', { class: 'checkbox-row' }, chk, 'Tôi xác nhận muốn khôi phục các mục nội dung CMS trong JSON này.'),
        el('button', { type: 'button', class: 'btn btn-danger btn-sm', style: 'justify-self:start', onClick: async () => {
          if (!chk.checked) return toast('Vui lòng tick xác nhận trước khi khôi phục.', true);
          try {
            const parsed = JSON.parse(area.value);
            const contentObj = parsed.content && typeof parsed.content === 'object' ? parsed.content : parsed;
            const res = await apiFetch('admin/restore', { confirm: true, content: contentObj });
            const data = await res.json().catch(() => ({}));
            if (res.ok) {
              D = await loadSiteData();
              toast(`Đã khôi phục: ${(data.restoredKeys || []).join(', ')}`);
            } else toast(data.error || 'Khôi phục thất bại.', true);
          } catch { toast('JSON không hợp lệ.', true); }
        } }, 'Thực hiện khôi phục')
      )
    );
  }
  box.replaceChildren(...blocks);
}

async function refreshMedia() {
  if (!can('media')) return;
  const r = await apiFetch('admin/media');
  if (r.ok) mediaItems = await r.json();
}

async function refreshUsersAndAudit() {
  if (can('users')) {
    const u = await apiFetch('admin/users');
    if (u.ok) usersList = await u.json();
  }
  if (can('audit')) {
    const a = await apiFetch('admin/audit');
    if (a.ok) auditLogs = await a.json();
  }
}

function showAuthScreen(mode) {
  authMode = mode;
  $('#auth-view').hidden = false;
  $('#panel').hidden = true;
  $('#logout-btn').hidden = true;
  $('#current-user-label').hidden = true;
  const userWrap = $('#auth-user-wrap');
  const nameWrap = $('#auth-name-wrap');
  const pw2Wrap = $('#auth-pw2-wrap');
  const pw2 = $('#auth-pw2');
  const pw = $('#auth-pw');

  if (mode === 'setup') {
    $('#auth-title').textContent = 'Khởi tạo Super Admin đầu tiên';
    $('#auth-desc').textContent = 'Hệ thống chưa có tài khoản nào. Tạo tài khoản quản trị đầu tiên (mật khẩu ≥ 10 ký tự). Form này tự khóa vĩnh viễn sau khi thiết lập.';
    $('#auth-submit').textContent = 'Tạo tài khoản Super Admin';
    userWrap.hidden = false;
    nameWrap.hidden = false;
    pw2Wrap.hidden = false;
    pw2.required = true;
    pw.setAttribute('autocomplete', 'new-password');
  } else {
    $('#auth-title').textContent = 'Đăng nhập quản trị';
    $('#auth-desc').textContent = mode === 'env' ? 'Đăng nhập bằng mật khẩu quản trị cấu hình trong biến môi trường.' : 'Đăng nhập bằng tài khoản quản trị của bạn.';
    $('#auth-submit').textContent = 'Đăng nhập';
    userWrap.hidden = mode === 'env';
    nameWrap.hidden = true;
    pw2Wrap.hidden = true;
    pw2.required = false;
    pw.setAttribute('autocomplete', 'current-password');
  }
}

async function enterPanel(status) {
  currentUser = status.user;
  currentMode = status.mode;
  D = await loadSiteData();
  const hRes = await apiFetch('admin/health');
  if (hRes.ok) healthInfo = await hRes.json();
  if (can('leads')) {
    const lRes = await apiFetch('admin/leads');
    if (lRes.ok) leads = await lRes.json();
  }
  await Promise.all([refreshMedia(), refreshUsersAndAudit()]);

  $('#auth-view').hidden = true;
  $('#panel').hidden = false;
  $('#logout-btn').hidden = false;
  $('#top-csv-btn').hidden = !can('leads');
  const uLabel = $('#current-user-label');
  uLabel.hidden = false;
  uLabel.textContent = `${currentUser.display_name} (${ROLE_LABELS[currentUser.role] || currentUser.role})`;
  $('#auth-mode-note').textContent =
    healthInfo?.storageMode === 'persistent_d1'
      ? 'Kết nối dữ liệu bền vững: Cloudflare D1.'
      : 'Chế độ Preview cục bộ (in-memory RAM). Khi deploy lên Cloudflare Pages, dữ liệu sẽ lưu bền vững trên D1.';

  renderSidebar();
  const firstAllowed = NAV_ITEMS.find((i) => can(i.perm))?.id || 'overview';
  switchTab(can(NAV_ITEMS.find((n) => n.id === activeTab)?.perm || 'dashboard') ? activeTab : firstAllowed);
}

async function boot() {
  $('#logout-btn').addEventListener('click', async () => {
    await apiFetch('logout', {});
    currentUser = null;
    leads = [];
    $('#auth-pw').value = '';
    $('#auth-pw2').value = '';
    showAuthScreen(currentMode === 'env' ? 'env' : 'login');
  });

  $('#auth-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const msg = $('#auth-msg');
    const pw = $('#auth-pw').value;
    const pw2 = $('#auth-pw2').value;
    msg.className = 'form-feedback';
    msg.textContent = '';

    if (authMode === 'setup') {
      if (pw.length < 10) { msg.className = 'form-feedback is-err'; msg.textContent = 'Mật khẩu cần ít nhất 10 ký tự.'; return; }
      if (pw !== pw2) { msg.className = 'form-feedback is-err'; msg.textContent = 'Mật khẩu xác nhận không khớp.'; return; }
    }

    const res = await apiFetch(authMode === 'setup' ? 'setup' : 'login', {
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
