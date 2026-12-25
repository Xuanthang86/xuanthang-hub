import { ANALYTICS_DEVICE_LABELS, ANALYTICS_SOURCE_LABELS, LEAD_STATUSES, apiFetch, formatAnalyticsPathLabel } from '../shared.js?v=20261225p';
import { renderBreakdownBars, renderFunnelChart, renderTimeSeriesChart } from './charts.js?v=20261225n';
import { $, ADMIN_ICONS, confirmActionButton, el, field, statusBadge, svgIcon, toast } from './dom.js?v=20261225k';

const PAGE_SIZE = 15;

const RANGE_PRESETS = [
  { id: 'today', label: 'Hôm nay' },
  { id: 'yesterday', label: 'Hôm qua' },
  { id: '7d', label: '7 ngày' },
  { id: '30d', label: '30 ngày' },
  { id: '90d', label: '90 ngày' },
  { id: 'this_month', label: 'Tháng này' },
  { id: 'last_month', label: 'Tháng trước' },
];

function trendPill(delta) {
  if (delta === null || delta === undefined) {
    return el('span', { class: 'trend-pill trend-flat', text: 'Mới kỳ này' });
  }
  if (delta > 0) return el('span', { class: 'trend-pill trend-up', text: `▲ +${delta}%` });
  if (delta < 0) return el('span', { class: 'trend-pill trend-down', text: `▼ ${delta}%` });
  return el('span', { class: 'trend-pill trend-flat', text: '0%' });
}

function kpiTile(label, value, iconDef, accentCls, subText = '', trend = undefined) {
  return el(
    'div',
    { class: `stat-tile ${accentCls}` },
    el('div', { class: 'stat-tile-top' }, el('span', { class: 'stat-label', text: label }), el('span', { class: 'icon-box icon-box-sm' }, svgIcon(iconDef, 16))),
    el('span', { class: 'stat-value tabular', text: value }),
    subText || trend !== undefined
      ? el('div', { class: 'stat-sub-row' }, el('span', { text: subText }), trend !== undefined ? trendPill(trend) : null)
      : null
  );
}

const CALENDAR_ICON_PATH = [
  ['rect', { x: 3, y: 4, width: 18, height: 18, rx: 2, ry: 2 }],
  ['line', { x1: 16, y1: 2, x2: 16, y2: 6 }],
  ['line', { x1: 8, y1: 2, x2: 8, y2: 6 }],
  ['line', { x1: 3, y1: 10, x2: 21, y2: 10 }],
];

function wrapDateInput(inputEl) {
  return el(
    'div',
    { class: 'admin-date-wrap' },
    el('span', { class: 'admin-date-icon', 'aria-hidden': 'true' }, svgIcon(CALENDAR_ICON_PATH, 15)),
    inputEl
  );
}

export function renderOverview(state, can, switchTab, refreshAnalytics) {
  const box = $('#tab-overview');
  const D = state.D;
  const leads = state.leads || [];
  const ana = state.analyticsData;
  const sum = ana?.summary;
  const activeRange = state.analyticsRange || '30d';
  const activeRangeLabel = RANGE_PRESETS.find((p) => p.id === activeRange)?.label || (activeRange === 'custom' ? 'Tùy chỉnh' : '30 ngày');

  const activeServices = (D.services || []).filter((s) => s.published !== false).length;
  const activePlans = (D.plans || []).filter((p) => p.published !== false).length;
  const activeProjects = (D.projects || []).filter((p) => !p.hidden && p.status !== 'Tạm ẩn').length;
  const pubPosts = (D.posts || []).filter((p) => p.published).length;
  const newLeads = leads.filter((l) => l.status === 'Mới').length;
  const closedLeads = leads.filter((l) => l.status === 'Chốt').length;

  const blocks = [];
  if (state.healthInfo?.storageMode && state.healthInfo.storageMode !== 'persistent_d1') {
    blocks.push(
      el(
        'div',
        { class: 'preview-banner', role: 'status' },
        el('strong', { text: 'Lưu ý môi trường Preview: ' }),
        'Hệ thống đang chạy bằng cơ sở dữ liệu tạm trong RAM (in-memory). Các thay đổi và sự kiện thống kê sẽ reset khi khởi động lại máy chủ Preview. Khi triển khai lên Cloudflare Pages với D1 binding, dữ liệu sẽ được lưu bền vững.'
      )
    );
  }

  if (can('analytics') && typeof refreshAnalytics === 'function') {
    const ovRangeSel = el('select', { class: 'admin-range-select', 'aria-label': 'Chọn khoảng thời gian xem tổng quan' });
    RANGE_PRESETS.forEach((p) => {
      ovRangeSel.append(new Option(p.label, p.id, false, activeRange === p.id));
    });
    if (activeRange === 'custom') {
      ovRangeSel.append(new Option('Tùy chỉnh', 'custom', false, true));
    }
    ovRangeSel.addEventListener('change', () => {
      if (ovRangeSel.value === 'custom') return;
      state.analyticsRange = ovRangeSel.value;
      refreshAnalytics(true);
    });
    blocks.push(
      el(
        'div',
        { class: 'overview-range-bar' },
        el(
          'div',
          { class: 'overview-range-info' },
          el('strong', { text: 'Tổng quan vận hành' }),
          ana?.range?.from && ana?.range?.to
            ? el('span', { class: 'field-hint tabular', text: `${ana.range.from} → ${ana.range.to}` })
            : null
        ),
        el(
          'div',
          { class: 'analytics-range-left' },
          el('label', { class: 'analytics-range-label', text: 'Thời gian:' }),
          ovRangeSel
        )
      )
    );
  }

  // Row 1: Executive KPI cards with real trends
  blocks.push(
    el(
      'div',
      { class: 'stats-row' },
      kpiTile(
        `Lượt xem trang (${activeRangeLabel})`,
        sum ? String(sum.pageviews) : '0',
        ADMIN_ICONS.analytics,
        'stat-tile-blue',
        sum ? `${sum.visitors} khách ẩn danh` : 'Chờ dữ liệu',
        sum?.trends?.pageviews
      ),
      kpiTile(
        'Phiên truy cập',
        sum ? String(sum.sessions) : '0',
        ADMIN_ICONS.overview,
        'stat-tile-cyan',
        sum ? `Thoát: ${sum.bounceRate}% · ${sum.avgViewsPerSession} trang/phiên` : 'Ẩn danh, không IP gốc',
        sum?.trends?.sessions
      ),
      kpiTile(
        'Nhấn CTA tư vấn',
        sum ? String(sum.ctaClicks) : '0',
        ADMIN_ICONS.services,
        'stat-tile-orange',
        sum ? `Tỷ lệ lead: ${sum.conversionRate}%` : `${activeServices} dịch vụ · ${activePlans} gói`,
        sum?.trends?.ctaClicks
      ),
      kpiTile(
        'Yêu cầu tư vấn (CRM)',
        can('leads') ? `${leads.length}` : '—',
        ADMIN_ICONS.leads,
        'stat-tile-green',
        can('leads') ? `Mới: ${newLeads} · Chốt: ${closedLeads}` : `${activeProjects} dự án · ${pubPosts} bài`,
        sum?.trends?.leads
      )
    )
  );

  // Row 2: Interactive Trend Chart
  blocks.push(
    el(
      'div',
      { class: 'editor-card', style: 'margin-bottom:18px' },
      el(
        'div',
        { class: 'editor-card-head' },
        el(
          'div',
          {},
          el('h2', { style: 'margin:0', text: 'Xu hướng truy cập & yêu cầu tư vấn' }),
          el('span', { class: 'field-hint', text: ana ? `Khoảng thời gian: ${ana.range.from} → ${ana.range.to} (so sánh cùng kỳ trước)` : 'Dữ liệu thực tế từ hệ thống thống kê nội bộ.' })
        ),
        can('analytics') && typeof switchTab === 'function'
          ? el('button', { type: 'button', class: 'btn btn-soft btn-sm', onClick: () => switchTab('analytics') }, 'Xem báo cáo chi tiết')
          : null
      ),
      renderTimeSeriesChart(ana?.daily || [])
    )
  );

  // Row 3: Sources & Devices
  blocks.push(
    el(
      'div',
      { class: 'analytics-grid-2' },
      el(
        'div',
        { class: 'editor-card' },
        el('h2', { text: 'Nguồn truy cập' }),
        el('p', { class: 'field-hint', text: 'Phân loại theo tên miền giới thiệu (referrer domain).' }),
        renderBreakdownBars(ana?.sources || [], {
          labelMap: ANALYTICS_SOURCE_LABELS,
          emptyText: 'Chưa có dữ liệu nguồn truy cập.',
        })
      ),
      el(
        'div',
        { class: 'editor-card' },
        el('h2', { text: 'Thiết bị truy cập' }),
        el('p', { class: 'field-hint', text: 'Nhóm thiết bị ẩn danh (không fingerprinting).' }),
        renderBreakdownBars(ana?.devices || [], {
          labelMap: ANALYTICS_DEVICE_LABELS,
          color: 'linear-gradient(90deg, var(--cyan), var(--sky))',
          emptyText: 'Chưa có dữ liệu thiết bị.',
        })
      )
    )
  );

  // Row 4: Top Pages & Top Services
  blocks.push(
    el(
      'div',
      { class: 'analytics-grid-2' },
      el(
        'div',
        { class: 'editor-card' },
        el('h2', { text: 'Trang được xem nhiều' }),
        renderBreakdownBars(
          (ana?.topPages || []).slice(0, 6).map((p) => ({
            key: formatAnalyticsPathLabel(p.path, state.D),
            count: p.views,
          })),
          { emptyText: 'Chưa có dữ liệu lượt xem trang.' }
        )
      ),
      el(
        'div',
        { class: 'editor-card' },
        el('h2', { text: 'Dịch vụ được quan tâm' }),
        renderBreakdownBars((ana?.topServices || []).slice(0, 6), {
          color: 'linear-gradient(90deg, var(--accent), #f5b07a)',
          emptyText: 'Chưa có lượt xem chi tiết dịch vụ.',
        })
      )
    )
  );

  // Row 5: Recent Leads & Audit Activity
  const recentLeadsCard = can('leads')
    ? el(
        'div',
        { class: 'editor-card' },
        el(
          'div',
          { class: 'editor-card-head' },
          el('h2', { style: 'margin:0', text: 'Yêu cầu tư vấn gần đây' }),
          typeof switchTab === 'function'
            ? el('button', { type: 'button', class: 'btn btn-outline btn-sm', onClick: () => switchTab('leads') }, 'Mở CRM')
            : null
        ),
        el(
          'ul',
          { class: 'timeline-list' },
          ...(leads.length
            ? leads.slice(0, 5).map((l) =>
                el(
                  'li',
                  {},
                  el('strong', { text: l.name }),
                  ' — ',
                  el('span', { text: l.pick || 'Tư vấn chung' }),
                  ' ',
                  statusBadge(l.status),
                  el('div', { class: 'field-hint tabular', style: 'margin-top:3px', text: `${l.contact || ''} · ${l.created || ''}` })
                )
              )
            : [el('li', { class: 'muted', text: 'Chưa có yêu cầu tư vấn nào.' })])
        )
      )
    : null;

  const auditCard = can('audit')
    ? el(
        'div',
        { class: 'editor-card' },
        el('h2', { text: 'Hoạt động quản trị gần đây' }),
        el(
          'ul',
          { class: 'timeline-list' },
          ...(state.auditLogs.length
            ? state.auditLogs.slice(0, 5).map((a) =>
                el('li', {}, el('strong', { text: a.username }), ` · ${a.action} (${a.target})`, el('div', { class: 'field-hint', text: `${a.detail} · ${a.created}` }))
              )
            : [el('li', { class: 'muted', text: 'Chưa có nhật ký hoạt động.' })])
        )
      )
    : null;

  if (recentLeadsCard || auditCard) {
    blocks.push(el('div', { class: 'analytics-grid-2' }, recentLeadsCard, auditCard));
  }

  box.replaceChildren(...blocks);
}

export function renderAnalytics(state, can, refreshAnalytics) {
  const box = $('#tab-analytics');
  if (!can('analytics')) {
    box.replaceChildren(el('div', { class: 'empty-state', text: 'Bạn không có quyền xem báo cáo thống kê.' }));
    return;
  }

  const ana = state.analyticsData;
  const sum = ana?.summary;
  const csvParams = new URLSearchParams({ range: state.analyticsRange || '30d' });
  if (state.analyticsRange === 'custom' && state.analyticsFrom && state.analyticsTo) {
    csvParams.set('from', state.analyticsFrom);
    csvParams.set('to', state.analyticsTo);
  }

  const fromIn = el('input', { type: 'date', value: state.analyticsFrom || ana?.range?.from || '' });
  const toIn = el('input', { type: 'date', value: state.analyticsTo || ana?.range?.to || '' });

  const rangeSel = el('select', { class: 'admin-range-select', 'aria-label': 'Chọn khoảng thời gian' });
  RANGE_PRESETS.forEach((p) => {
    rangeSel.append(new Option(p.label, p.id, false, state.analyticsRange === p.id));
  });
  if (state.analyticsRange === 'custom') {
    rangeSel.append(new Option('Tùy chỉnh', 'custom', false, true));
  }
  rangeSel.addEventListener('change', () => {
    if (rangeSel.value === 'custom') return;
    state.analyticsRange = rangeSel.value;
    refreshAnalytics(true);
  });

  const rangeBar = el(
    'div',
    { class: 'analytics-range-bar' },
    el(
      'div',
      { class: 'analytics-range-left' },
      el('label', { class: 'analytics-range-label', text: 'Khoảng thời gian:' }),
      rangeSel
    ),
    el(
      'div',
      { class: 'range-custom-wrap' },
      wrapDateInput(fromIn),
      el('span', { class: 'muted', text: '→' }),
      wrapDateInput(toIn),
      el(
        'button',
        {
          type: 'button',
          class: 'btn btn-outline btn-sm',
          onClick: () => {
            if (!fromIn.value || !toIn.value || fromIn.value > toIn.value) {
              return toast('Vui lòng chọn khoảng ngày hợp lệ.', true);
            }
            state.analyticsRange = 'custom';
            state.analyticsFrom = fromIn.value;
            state.analyticsTo = toIn.value;
            refreshAnalytics(true);
          },
        },
        'Áp dụng'
      ),
      el(
        'a',
        {
          class: 'btn btn-soft btn-sm',
          href: `/api/admin/analytics/csv?${csvParams.toString()}`,
          download: `analytics-${ana?.range?.from || 'report'}.csv`,
        },
        'Xuất CSV'
      )
    )
  );

  if (state.analyticsLoading && !ana) {
    box.replaceChildren(rangeBar, el('div', { class: 'empty-state', text: 'Đang tải dữ liệu thống kê…' }));
    return;
  }

  const kpis = el(
    'div',
    { class: 'stats-row' },
    kpiTile('Lượt xem trang', String(sum?.pageviews ?? 0), ADMIN_ICONS.analytics, 'stat-tile-blue', `Kỳ trước: ${sum?.prev?.pageviews ?? 0}`, sum?.trends?.pageviews),
    kpiTile('Phiên / Khách ẩn danh', `${sum?.sessions ?? 0} / ${sum?.visitors ?? 0}`, ADMIN_ICONS.overview, 'stat-tile-cyan', `Thoát: ${sum?.bounceRate ?? 0}% · TB ${sum?.avgViewsPerSession ?? 0}/phiên`, sum?.trends?.sessions),
    kpiTile('CTA / Bắt đầu form', `${sum?.ctaClicks ?? 0} / ${sum?.formStarts ?? 0}`, ADMIN_ICONS.services, 'stat-tile-orange', `Gửi thành công: ${sum?.formSubmits ?? 0}`, sum?.trends?.ctaClicks),
    kpiTile('Leads & Chuyển đổi', `${sum?.leads ?? 0} (${sum?.conversionRate ?? 0}%)`, ADMIN_ICONS.leads, 'stat-tile-green', `Kỳ trước: ${sum?.prev?.leads ?? 0} lead`, sum?.trends?.leads)
  );

  const trendCard = el(
    'div',
    { class: 'editor-card', style: 'margin-bottom:18px' },
    el('h2', { text: `Diễn biến theo ngày (${ana?.range?.from || ''} → ${ana?.range?.to || ''})` }),
    renderTimeSeriesChart(ana?.daily || [])
  );

  const funnelCard = el(
    'div',
    { class: 'editor-card', style: 'margin-bottom:18px' },
    el('h2', { text: 'Phễu chuyển đổi (Conversion Funnel)' }),
    el('p', { class: 'field-hint', text: 'Theo dõi hành trình từ lượt truy cập → xem dịch vụ/bảng giá → nhấn CTA → điền form → gửi yêu cầu.' }),
    renderFunnelChart(ana?.funnel || [])
  );

  const topPagesTable = el(
    'div',
    { class: 'editor-card', style: 'margin-bottom:18px' },
    el('h2', { text: 'Trang được xem nhiều & Tỷ lệ thoát trang' }),
    ana?.topPages?.length
      ? el(
          'div',
          { class: 'table-wrap' },
          el(
            'table',
            { class: 'data-table' },
            el('thead', {}, el('tr', {}, el('th', { text: 'Trang' }), el('th', { text: 'Lượt xem' }), el('th', { text: 'Phiên' }), el('th', { text: 'Thoát' }), el('th', { text: 'Tỷ lệ thoát' }))),
            el(
              'tbody',
              {},
              ...ana.topPages.map((p) => {
                const pageLabel = formatAnalyticsPathLabel(p.path, state.D);
                return el(
                  'tr',
                  {},
                  el(
                    'td',
                    {},
                    el('div', { style: 'font-weight:600;color:var(--primary-dark)', text: pageLabel })
                  ),
                  el('td', { class: 'tabular', text: String(p.views) }),
                  el('td', { class: 'tabular', text: String(p.sessions) }),
                  el('td', { class: 'tabular', text: String(p.exits) }),
                  el('td', { class: 'tabular', text: `${p.exitRate}%` })
                );
              })
            )
          )
        )
      : el('div', { class: 'chart-empty', text: 'Chưa có dữ liệu lượt xem trang.' })
  );

  const gridSourceDevice = el(
    'div',
    { class: 'analytics-grid-2' },
    el('div', { class: 'editor-card' }, el('h2', { text: 'Nguồn truy cập' }), renderBreakdownBars(ana?.sources || [], { labelMap: ANALYTICS_SOURCE_LABELS })),
    el('div', { class: 'editor-card' }, el('h2', { text: 'Thiết bị' }), renderBreakdownBars(ana?.devices || [], { labelMap: ANALYTICS_DEVICE_LABELS, color: 'linear-gradient(90deg, var(--cyan), var(--sky))' }))
  );

  const gridRefCta = el(
    'div',
    { class: 'analytics-grid-2' },
    el('div', { class: 'editor-card' }, el('h2', { text: 'Tên miền giới thiệu (Referrer)' }), renderBreakdownBars(ana?.referrers || [], { emptyText: 'Chưa có truy cập từ tên miền ngoài.' })),
    el('div', { class: 'editor-card' }, el('h2', { text: 'Nút CTA được nhấn nhiều' }), renderBreakdownBars(ana?.topCtas || [], { color: 'linear-gradient(90deg, var(--accent), #f5b07a)', emptyText: 'Chưa có lượt nhấn CTA.' }))
  );

  const gridContent = el(
    'div',
    { class: 'analytics-grid-2' },
    el('div', { class: 'editor-card' }, el('h2', { text: 'Dịch vụ được xem nhiều' }), renderBreakdownBars(ana?.topServices || [], { emptyText: 'Chưa có lượt xem chi tiết dịch vụ.' })),
    el('div', { class: 'editor-card' }, el('h2', { text: 'Giải pháp được xem nhiều' }), renderBreakdownBars(ana?.topSolutions || [], { emptyText: 'Chưa có lượt xem chi tiết giải pháp.' }))
  );

  const gridPortfolioBlog = el(
    'div',
    { class: 'analytics-grid-2' },
    el('div', { class: 'editor-card' }, el('h2', { text: 'Dự án tham khảo được xem' }), renderBreakdownBars(ana?.topProjects || [], { emptyText: 'Chưa có lượt xem chi tiết dự án.' })),
    el('div', { class: 'editor-card' }, el('h2', { text: 'Bài viết Kiến thức được đọc' }), renderBreakdownBars(ana?.topPosts || [], { emptyText: 'Chưa có lượt đọc bài viết.' }))
  );

  const gridLeads = el(
    'div',
    { class: 'analytics-grid-2' },
    el('div', { class: 'editor-card' }, el('h2', { text: 'Phân bổ Lead theo trạng thái' }), renderBreakdownBars(ana?.leadBreakdown?.byStatus || [], { color: 'linear-gradient(90deg, var(--success), #34d399)', emptyText: 'Chưa có lead trong kỳ.' })),
    el('div', { class: 'editor-card' }, el('h2', { text: 'Dịch vụ / Gói khách quan tâm' }), renderBreakdownBars(ana?.leadBreakdown?.byPick || [], { emptyText: 'Chưa có lead trong kỳ.' }))
  );

  box.replaceChildren(
    rangeBar,
    kpis,
    trendCard,
    funnelCard,
    gridSourceDevice,
    topPagesTable,
    gridRefCta,
    gridContent,
    gridPortfolioBlog,
    gridLeads
  );
}

export function renderLeads(state, can) {
  const box = $('#tab-leads');
  const tableWrap = el('div', {});
  const pagerWrap = el('div', {});
  const detailWrap = el('div', {});

  const uniqueSources = [...new Set(state.leads.map((l) => l.source).filter(Boolean))];
  const uniquePicks = [...new Set(state.leads.map((l) => l.pick || 'Tư vấn chung'))];
  const uniqueAssigned = [...new Set(state.leads.map((l) => l.assigned_to).filter(Boolean))];

  const qIn = el('input', { type: 'search', value: state.leadSearch, placeholder: 'Tìm tên, SĐT, email, ghi chú…' });
  const stSel = el('select', {});
  stSel.append(new Option('Tất cả trạng thái', '', false, !state.leadStatusFilter));
  LEAD_STATUSES.forEach((s) => stSel.append(new Option(s, s, false, state.leadStatusFilter === s)));

  const srcSel = el('select', {});
  srcSel.append(new Option('Tất cả nguồn', '', false, !state.leadSourceFilter));
  uniqueSources.forEach((s) => srcSel.append(new Option(s, s, false, state.leadSourceFilter === s)));

  const pickSel = el('select', {});
  pickSel.append(new Option('Tất cả dịch vụ / gói', '', false, !state.leadPickFilter));
  uniquePicks.forEach((p) => pickSel.append(new Option(p.length > 36 ? `${p.slice(0, 36)}…` : p, p, false, state.leadPickFilter === p)));

  const assignSel = el('select', {});
  assignSel.append(new Option('Tất cả phụ trách', '', false, !state.leadAssignedFilter));
  assignSel.append(new Option('Chưa phân công', '__none__', false, state.leadAssignedFilter === '__none__'));
  uniqueAssigned.forEach((a) => assignSel.append(new Option(a, a, false, state.leadAssignedFilter === a)));

  const dateIn = el('input', { type: 'date', value: state.leadDateFilter || '', 'aria-label': 'Lọc theo ngày tạo' });

  const openLeadDetail = async (id) => {
    const res = await apiFetch(`admin/lead/${id}`);
    if (!res.ok) return toast('Không tải được chi tiết yêu cầu.', true);
    state.selectedLeadDetail = await res.json();
    drawLeadsList();
  };

  const drawLeadsList = () => {
    const q = state.leadSearch.trim().toLowerCase();
    const filtered = state.leads.filter((l) => {
      if (state.leadStatusFilter && l.status !== state.leadStatusFilter) return false;
      if (state.leadSourceFilter && (l.source || '') !== state.leadSourceFilter) return false;
      if (state.leadPickFilter && (l.pick || 'Tư vấn chung') !== state.leadPickFilter) return false;
      if (state.leadAssignedFilter === '__none__' && l.assigned_to) return false;
      if (state.leadAssignedFilter && state.leadAssignedFilter !== '__none__' && l.assigned_to !== state.leadAssignedFilter) return false;
      if (state.leadDateFilter && !String(l.created || '').startsWith(state.leadDateFilter)) return false;
      if (!q) return true;
      return `${l.name} ${l.contact} ${l.phone} ${l.email} ${l.pick} ${l.note} ${l.memo} ${l.assigned_to}`.toLowerCase().includes(q);
    });

    const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    if (state.leadPage > totalPages) state.leadPage = totalPages;
    const pageRows = filtered.slice((state.leadPage - 1) * PAGE_SIZE, state.leadPage * PAGE_SIZE);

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
                          drawLeadsList();
                        }
                      }, `Bạn có chắc chắn muốn xóa yêu cầu của "${l.name}" (#${l.id})?`)
                    : null
                )
              )
            )
          )
        : [el('tr', {}, el('td', { colspan: '5', class: 'muted', text: 'Không có yêu cầu nào khớp bộ lọc.' }))])
    );

    tableWrap.replaceChildren(
      el(
        'div',
        { class: 'table-wrap' },
        el(
          'table',
          { class: 'data-table' },
          el('thead', {}, el('tr', {}, el('th', { text: 'Khách hàng' }), el('th', { text: 'Nhu cầu' }), el('th', { text: 'Trạng thái' }), el('th', { text: 'Thời gian' }), el('th', { text: 'Thao tác' }))),
          tbody
        )
      )
    );

    pagerWrap.replaceChildren(
      el(
        'div',
        { class: 'admin-toolbar', style: 'margin-top:12px' },
        el('span', { class: 'field-hint tabular', text: `Hiển thị ${pageRows.length}/${filtered.length} · Trang ${state.leadPage}/${totalPages}` }),
        el(
          'div',
          { class: 'lead-btn-row' },
          el('button', { type: 'button', class: 'btn btn-outline btn-sm', disabled: state.leadPage <= 1, onClick: () => { state.leadPage -= 1; drawLeadsList(); } }, 'Trước'),
          el('button', { type: 'button', class: 'btn btn-outline btn-sm', disabled: state.leadPage >= totalPages, onClick: () => { state.leadPage += 1; drawLeadsList(); } }, 'Sau')
        )
      )
    );

    detailWrap.replaceChildren(
      ...(state.selectedLeadDetail ? [renderLeadDetailBox(state, can, state.selectedLeadDetail, openLeadDetail, drawLeadsList)] : [])
    );
  };

  qIn.addEventListener('input', () => { state.leadSearch = qIn.value; state.leadPage = 1; drawLeadsList(); });
  stSel.addEventListener('change', () => { state.leadStatusFilter = stSel.value; state.leadPage = 1; drawLeadsList(); });
  srcSel.addEventListener('change', () => { state.leadSourceFilter = srcSel.value; state.leadPage = 1; drawLeadsList(); });
  pickSel.addEventListener('change', () => { state.leadPickFilter = pickSel.value; state.leadPage = 1; drawLeadsList(); });
  assignSel.addEventListener('change', () => { state.leadAssignedFilter = assignSel.value; state.leadPage = 1; drawLeadsList(); });
  dateIn.addEventListener('change', () => { state.leadDateFilter = dateIn.value; state.leadPage = 1; drawLeadsList(); });

  const resetBtn = el('button', {
    type: 'button',
    class: 'btn btn-outline btn-sm',
    onClick: () => {
      state.leadSearch = '';
      state.leadStatusFilter = '';
      state.leadSourceFilter = '';
      state.leadPickFilter = '';
      state.leadAssignedFilter = '';
      state.leadDateFilter = '';
      state.leadPage = 1;
      qIn.value = '';
      stSel.value = '';
      srcSel.value = '';
      pickSel.value = '';
      assignSel.value = '';
      dateIn.value = '';
      drawLeadsList();
    },
  }, 'Đặt lại');

  drawLeadsList();
  box.replaceChildren(
    el(
      'div',
      { class: 'admin-section-bar' },
      el('div', { class: 'admin-section-heading' }, el('h2', { text: 'Quản lý khách hàng (CRM)' }), el('span', { class: 'admin-count-badge', text: `${state.leads.length} yêu cầu` })),
      el('a', { class: 'btn btn-soft btn-sm', href: '/api/admin/csv', download: 'leads-xuanthang.csv' }, 'Xuất CSV')
    ),
    el(
      'div',
      { class: 'admin-toolbar-leads' },
      el('div', { class: 'leads-search-wrap' }, qIn),
      stSel,
      uniqueSources.length ? srcSel : null,
      pickSel,
      assignSel,
      wrapDateInput(dateIn),
      resetBtn
    ),
    tableWrap,
    pagerWrap,
    detailWrap
  );
}

function renderLeadDetailBox(state, can, detail, openLeadDetail, drawLeadsList) {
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
      el('button', { type: 'button', class: 'btn btn-outline btn-sm', onClick: () => { state.selectedLeadDetail = null; drawLeadsList(); } }, 'Đóng')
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
