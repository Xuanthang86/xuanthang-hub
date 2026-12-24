import { LEAD_STATUSES, apiFetch } from '../shared.js';
import { $, ADMIN_ICONS, confirmActionButton, el, field, statusBadge, svgIcon, toast } from './dom.js';

const PAGE_SIZE = 15;

export function renderOverview(state, can) {
  const box = $('#tab-overview');
  const D = state.D;
  const leads = state.leads;
  const activeProjects = (D.projects || []).filter((p) => !p.hidden && p.status !== 'Tạm ẩn').length;
  const activeServices = (D.services || []).filter((s) => s.published !== false).length;
  const activeSolutions = (D.solutions || []).filter((s) => s.published !== false).length;
  const activePlans = (D.plans || []).filter((p) => p.published !== false).length;
  const pubPosts = (D.posts || []).filter((p) => p.published).length;
  const newLeads = leads.filter((l) => l.status === 'Mới').length;
  const activeLeads = leads.filter((l) => ['Đã tiếp nhận', 'Đang tư vấn', 'Đang khảo sát', 'Đang thương lượng'].includes(l.status)).length;
  const quotedLeads = leads.filter((l) => l.status === 'Đã báo giá').length;
  const closedLeads = leads.filter((l) => l.status === 'Chốt').length;

  const tile = (label, value, iconDef) =>
    el(
      'div',
      { class: 'stat-tile' },
      el('div', { class: 'stat-tile-top' }, el('span', { class: 'stat-label', text: label }), el('span', { class: 'icon-box icon-box-sm' }, svgIcon(iconDef, 16))),
      el('span', { class: 'stat-value tabular', text: value })
    );

  const stats = el(
    'div',
    { class: 'stats-row' },
    tile('Dịch vụ / Giải pháp', `${activeServices} / ${activeSolutions}`, ADMIN_ICONS.services),
    tile('Gói dịch vụ / Dự án tham khảo', `${activePlans} / ${activeProjects}`, ADMIN_ICONS.plans),
    tile('Bài viết đã đăng', `${pubPosts}/${(D.posts || []).length}`, ADMIN_ICONS.posts),
    tile('Yêu cầu tư vấn (Mới)', can('leads') ? `${leads.length} (${newLeads})` : '—', ADMIN_ICONS.leads)
  );

  const blocks = [];
  if (state.healthInfo?.storageMode && state.healthInfo.storageMode !== 'persistent_d1') {
    blocks.push(
      el(
        'div',
        { class: 'preview-banner', role: 'status' },
        el('strong', { text: 'Lưu ý môi trường Preview: ' }),
        'Hệ thống đang chạy bằng cơ sở dữ liệu tạm trong RAM (in-memory). Các thay đổi sẽ mất khi khởi động lại máy chủ Preview. Khi triển khai lên Cloudflare Pages với D1 binding, dữ liệu sẽ được lưu bền vững.'
      )
    );
  }
  blocks.push(stats);

  if (can('leads')) {
    const counts = LEAD_STATUSES.map((s) => ({ status: s, n: leads.filter((l) => l.status === s).length }));
    const maxN = Math.max(1, ...counts.map((c) => c.n));
    blocks.push(
      el(
        'div',
        { class: 'editor-card', style: 'margin-bottom:18px' },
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

  if (can('audit') && state.auditLogs.length) {
    blocks.push(
      el(
        'div',
        { class: 'editor-card' },
        el('h2', { text: 'Hoạt động gần đây' }),
        el(
          'ul',
          { class: 'timeline-list' },
          ...state.auditLogs.slice(0, 8).map((a) =>
            el('li', {}, el('strong', { text: a.username }), ` · ${a.action} (${a.target}) — `, el('span', { class: 'muted', text: `${a.detail} · ${a.created}` }))
          )
        )
      )
    );
  }

  box.replaceChildren(...blocks);
}

export function renderLeads(state, can) {
  const box = $('#tab-leads');
  const qIn = el('input', { type: 'search', value: state.leadSearch, placeholder: 'Tìm tên, SĐT, email, dịch vụ…' });
  qIn.addEventListener('input', () => {
    state.leadSearch = qIn.value;
    state.leadPage = 1;
    renderLeads(state, can);
  });

  const stSel = el('select', {});
  stSel.append(new Option('Tất cả trạng thái', '', false, !state.leadStatusFilter));
  LEAD_STATUSES.forEach((s) => stSel.append(new Option(s, s, false, state.leadStatusFilter === s)));
  stSel.addEventListener('change', () => {
    state.leadStatusFilter = stSel.value;
    state.leadPage = 1;
    renderLeads(state, can);
  });

  const q = state.leadSearch.trim().toLowerCase();
  const filtered = state.leads.filter((l) => {
    if (state.leadStatusFilter && l.status !== state.leadStatusFilter) return false;
    if (!q) return true;
    return `${l.name} ${l.contact} ${l.phone} ${l.email} ${l.pick} ${l.note} ${l.memo} ${l.assigned_to}`.toLowerCase().includes(q);
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  if (state.leadPage > totalPages) state.leadPage = totalPages;
  const pageRows = filtered.slice((state.leadPage - 1) * PAGE_SIZE, state.leadPage * PAGE_SIZE);

  const openLeadDetail = async (id) => {
    const res = await apiFetch(`admin/lead/${id}`);
    if (!res.ok) return toast('Không tải được chi tiết yêu cầu.', true);
    state.selectedLeadDetail = await res.json();
    renderLeads(state, can);
  };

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
            el('td', {}, statusBadge(l.status), l.assigned_to ? el('div', { class: 'field-hint', style: 'margin-top:4px', text: `Phụ trách: ${l.assigned_to}` }) : null),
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
                        state.leads = state.leads.filter((x) => x.id !== l.id);
                        if (state.selectedLeadDetail?.lead?.id === l.id) state.selectedLeadDetail = null;
                        toast(`Đã xóa yêu cầu #${l.id}.`);
                        renderLeads(state, can);
                      }
                    })
                  : null
              )
            )
          )
        )
      : [el('tr', {}, el('td', { colspan: '5', class: 'muted', text: 'Không có yêu cầu nào.' }))])
  );

  const detailPanel = state.selectedLeadDetail ? renderLeadDetailBox(state, can, state.selectedLeadDetail, openLeadDetail) : null;

  const pager = el(
    'div',
    { class: 'admin-toolbar', style: 'margin-top:12px' },
    el('span', { class: 'field-hint tabular', text: `Hiển thị ${pageRows.length}/${filtered.length} · Trang ${state.leadPage}/${totalPages}` }),
    el(
      'div',
      { class: 'lead-btn-row' },
      el('button', { type: 'button', class: 'btn btn-outline btn-sm', disabled: state.leadPage <= 1, onClick: () => { state.leadPage -= 1; renderLeads(state, can); } }, 'Trước'),
      el('button', { type: 'button', class: 'btn btn-outline btn-sm', disabled: state.leadPage >= totalPages, onClick: () => { state.leadPage += 1; renderLeads(state, can); } }, 'Sau')
    )
  );

  box.replaceChildren(
    el('div', { class: 'admin-toolbar' }, el('div', { class: 'admin-toolbar-group' }, qIn, stSel), el('a', { class: 'btn btn-soft btn-sm', href: '/api/admin/csv', download: 'leads-xuanthang.csv' }, 'Xuất CSV')),
    el('div', { class: 'table-wrap' }, el('table', { class: 'data-table' }, el('thead', {}, el('tr', {}, el('th', { text: 'Khách hàng' }), el('th', { text: 'Nhu cầu' }), el('th', { text: 'Trạng thái' }), el('th', { text: 'Thời gian' }), el('th', { text: 'Thao tác' }))), tbody)),
    pager,
    detailPanel
  );
}

function renderLeadDetailBox(state, can, detail, openLeadDetail) {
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
      el('div', { class: 'editor-card-title' }, el('h3', { text: `Chi tiết #${l.id} — ${l.name}` }), statusBadge(l.status)),
      el('button', { type: 'button', class: 'btn btn-outline btn-sm', onClick: () => { state.selectedLeadDetail = null; renderLeads(state, can); } }, 'Đóng')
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
              const target = state.leads.find((x) => x.id === l.id);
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
