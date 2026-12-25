import { DEFAULT_BRAND, PLAN_COMPARE_ROWS, PLAN_COMPARE_VALUES, PROJECT_STATUSES, esc, safeHref } from '../shared.js?v=20261225p';
import { $, confirmActionButton, el, field, openAdminModal, statusBadge, toast } from './dom.js?v=20261225k';

function collapsibleCard({ open = false, title, meta = '', badges = [], actions = [], body = [] }) {
  const cleanBadges = badges.filter(Boolean);
  return el(
    'details',
    { class: 'admin-card-details', open: open ? true : undefined },
    el(
      'summary',
      {},
      el(
        'div',
        { class: 'admin-card-summary-left' },
        el(
          'div',
          { class: 'admin-card-summary-top' },
          el('strong', { text: title }),
          ...cleanBadges
        ),
        meta ? el('span', { class: 'admin-card-summary-meta', text: meta }) : null
      )
    ),
    el(
      'div',
      { class: 'admin-card-body' },
      actions.length ? el('div', { class: 'lead-btn-row', style: 'justify-content:flex-end' }, ...actions) : null,
      ...body
    )
  );
}

const parseLines = (raw) =>
  String(raw || '')
    .split('\n')
    .map((x) => x.trim())
    .filter(Boolean);

const parseCsvList = (raw) =>
  String(raw || '')
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean);

export function renderHomeEditor(state, saveContent) {
  const box = $('#tab-home');
  const h = { ...(state.D.home || {}) };
  const kickerIn = el('input', { value: h.heroKicker || '' });
  const titleIn = el('input', { value: h.heroTitle || '' });
  const leadIn = el('textarea', { rows: '3' });
  leadIn.value = h.heroLead || '';
  const c1 = el('input', { value: h.heroPrimaryCta || '' });
  const c2 = el('input', { value: h.heroSecondaryCta || '' });
  const c3 = el('input', { value: h.heroTertiaryCta || '' });
  const i1 = el('input', { value: h.heroImageMain || '', placeholder: '/assets/brand/hero-platform.svg' });
  const i2 = el('input', { value: h.heroImageSub1 || '', placeholder: 'Để trống nếu dùng 1 hình minh họa Hero' });
  const i3 = el('input', { value: h.heroImageSub2 || '', placeholder: 'Để trống nếu dùng 1 hình minh họa Hero' });
  const maxProjIn = el('input', {
    type: 'number',
    min: '1',
    max: '6',
    value: String(Math.min(6, Math.max(1, Number(h.maxHomeProjects) || 3))),
  });
  const sections = (h.sections || []).map((s) => ({ ...s }));

  const secList = el('div', { class: 'section-reorder-list' });
  const drawSecs = () => {
    secList.replaceChildren(
      ...sections.map((s, idx) => {
        const chk = el('input', { type: 'checkbox', checked: s.visible !== false });
        chk.addEventListener('change', () => { s.visible = chk.checked; });
        return el(
          'div',
          { class: 'section-reorder-row' },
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
          const maxHomeProjects = Math.min(6, Math.max(1, Math.round(Number(maxProjIn.value) || 3)));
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
            maxHomeProjects,
            sections,
          });
        },
      },
      el('h2', { text: 'Cấu hình Hero & thứ tự trang chủ' }),
      el('p', { class: 'field-hint', text: 'Gợi ý: giữ trang chủ tập trung vào dịch vụ & gói triển khai. Hình minh họa Hero nên dùng /assets/brand/hero-platform.svg và giới hạn 2–3 dự án tham khảo.' }),
      field('Nhãn trên tiêu đề', kickerIn),
      field('Tiêu đề chính (Hero)', titleIn),
      field('Mô tả ngắn', leadIn),
      el('div', { class: 'form-row-2' }, field('CTA chính', c1), field('CTA phụ 1', c2)),
      el('div', { class: 'form-row-2' }, field('CTA phụ 2', c3), field('Số dự án tham khảo tối đa trên trang chủ (1–6)', maxProjIn, 'Khuyến nghị 2–3 để trang chủ không nghiêng về showcase dự án.')),
      field('Hình minh họa chính Hero', i1),
      el('div', { class: 'form-row-2' }, field('Ảnh phụ 1 (tùy chọn)', i2), field('Ảnh phụ 2 (tùy chọn)', i3)),
      el('h3', { text: 'Ẩn / hiện và sắp xếp các khu vực trang chủ' }),
      secList,
      el('div', { class: 'admin-form-actions' }, el('button', { type: 'submit', class: 'btn btn-primary btn-sm' }, 'Lưu trang chủ'))
    )
  );
}

export function renderProjects(state, saveContent) {
  const box = $('#tab-projects');
  const items = state.D.projects || [];
  const addBtn = el('button', {
    type: 'button',
    class: 'btn btn-primary btn-sm',
    onClick: () => {
      state.D.projects = [
        { id: `du-an-${Date.now().toString(36)}`, group: 'Website bán hàng', status: 'Đang phát triển', title: 'Dự án tham khảo mới', desc: '', detail: '', mods: [], arch: '', fit: '', repo: '', demo: '', img: '', imgNote: 'Ảnh dự án tham khảo', order: items.length + 1, pin: false, hidden: true },
        ...items,
      ];
      renderProjects(state, saveContent);
    },
  }, '+ Thêm dự án tham khảo');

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
    const demoIn = el('input', { value: p.demo || '', placeholder: 'https://...' });
    const repoIn = el('input', { value: p.repo || '', placeholder: 'Lưu nội bộ (không hiển thị công khai)' });
    const imgIn = el('input', { value: p.img || '', placeholder: '/assets/... hoặc https://...' });
    const imgNoteIn = el('input', { value: p.imgNote || '' });
    const pinIn = el('input', { type: 'checkbox', checked: Boolean(p.pin) });
    const hidIn = el('input', { type: 'checkbox', checked: Boolean(p.hidden) });

    return collapsibleCard({
      open: idx === 0,
      title: p.title || 'Dự án tham khảo',
      meta: `${p.group || ''} · Thứ tự ${p.order ?? idx + 1}`,
      badges: [statusBadge(p.status || 'Đang phát triển'), p.pin ? statusBadge('Nổi bật') : null, p.hidden ? statusBadge('Ẩn') : null],
      actions: [
        p.id ? el('a', { class: 'btn btn-soft btn-sm', href: `/p/${p.id}`, target: '_blank', rel: 'noopener noreferrer' }, 'Xem trang ↗') : null,
        el('button', {
          type: 'button',
          class: 'btn btn-primary btn-sm',
          onClick: async () => {
            const next = [...state.D.projects];
            next[idx] = {
              id: idIn.value.trim(),
              group: grpIn.value.trim(),
              status: stSel.value,
              order: Number(ordIn.value) || 1,
              title: titleIn.value.trim(),
              desc: descIn.value.trim(),
              detail: detailIn.value.trim(),
              mods: parseLines(modsIn.value),
              arch: archIn.value.trim(),
              fit: fitIn.value.trim(),
              demo: demoIn.value.trim(),
              repo: repoIn.value.trim(),
              img: imgIn.value.trim(),
              imgNote: imgNoteIn.value.trim(),
              pin: pinIn.checked,
              hidden: hidIn.checked,
            };
            if (await saveContent('projects', next)) renderProjects(state, saveContent);
          },
        }, 'Lưu dự án'),
        confirmActionButton('Xóa', 'Xác nhận xóa', 'btn btn-danger btn-sm', async () => {
          if (await saveContent('projects', state.D.projects.filter((_, i) => i !== idx))) renderProjects(state, saveContent);
        }, `Bạn có chắc chắn muốn xóa dự án "${p.title || 'này'}"?`),
      ],
      body: [
        el('div', { class: 'form-row-2' }, field('Mã (slug)', idIn), field('Danh mục', grpIn)),
        el('div', { class: 'form-row-2' }, field('Trạng thái triển khai', stSel), field('Thứ tự', ordIn)),
        field('Tên dự án tham khảo', titleIn),
        field('Mô tả ngắn', descIn),
        field('Mô tả chi tiết', detailIn),
        el('div', { class: 'form-row-2' }, field('Nền tảng / Kiến trúc', archIn), field('Đối tượng phù hợp', fitIn)),
        field('Tính năng minh họa (mỗi dòng 1 mục)', modsIn),
        el('div', { class: 'form-row-2' }, field('Demo trực tiếp (https://)', demoIn), field('Repo nội bộ (không hiển thị public)', repoIn)),
        el('div', { class: 'form-row-2' }, field('Ảnh đại diện', imgIn), field('Chú thích ảnh', imgNoteIn)),
        el('div', { class: 'lead-btn-row' }, el('label', { class: 'checkbox-row' }, pinIn, 'Ưu tiên hiển thị trên trang chủ'), el('label', { class: 'checkbox-row' }, hidIn, 'Tạm ẩn')),
      ],
    });
  });

  box.replaceChildren(
    el(
      'div',
      { class: 'admin-section-bar' },
      el('div', { class: 'admin-section-heading' }, el('h2', { text: 'Quản lý Dự án tham khảo' }), el('span', { class: 'admin-count-badge', text: `${items.length} dự án` })),
      addBtn
    ),
    el('div', { class: 'editor-list admin-item-list' }, ...cards)
  );
}

export function renderSolutions(state, saveContent) {
  const box = $('#tab-solutions');
  const items = state.D.solutions || [];
  const addBtn = el('button', {
    type: 'button',
    class: 'btn btn-primary btn-sm',
    onClick: () => {
      state.D.solutions = [
        ...items,
        { id: `giai-phap-${Date.now().toString(36)}`, title: 'Giải pháp mới', summary: '', benefits: '', features: [], fit: '', scope: '', img: '', seoTitle: '', seoDescription: '', order: items.length + 1, published: true },
      ];
      renderSolutions(state, saveContent);
    },
  }, '+ Thêm giải pháp');

  box.replaceChildren(
    el(
      'div',
      { class: 'admin-section-bar' },
      el('div', { class: 'admin-section-heading' }, el('h2', { text: 'Quản lý Giải pháp' }), el('span', { class: 'admin-count-badge', text: `${items.length} nhóm giải pháp` })),
      addBtn
    ),
    el(
      'div',
      { class: 'editor-list admin-item-list' },
      ...items.map((s, idx) => {
        const idIn = el('input', { value: s.id || '' });
        const titleIn = el('input', { value: s.title || '' });
        const ordIn = el('input', { type: 'number', value: String(s.order ?? idx + 1) });
        const sumIn = el('textarea', { rows: '2' }); sumIn.value = s.summary || '';
        const benIn = el('textarea', { rows: '2' }); benIn.value = s.benefits || '';
        const featIn = el('textarea', { rows: '3' }); featIn.value = (s.features || []).join('\n');
        const fitIn = el('input', { value: s.fit || '' });
        const scopeIn = el('input', { value: s.scope || '' });
        const imgIn = el('input', { value: s.img || '', placeholder: '/assets/... hoặc để trống' });
        const seoT = el('input', { value: s.seoTitle || '' });
        const seoD = el('input', { value: s.seoDescription || '' });
        const pubIn = el('input', { type: 'checkbox', checked: s.published !== false });

        return collapsibleCard({
          open: idx === 0,
          title: s.title || 'Giải pháp',
          meta: `Thứ tự hiển thị: ${s.order ?? idx + 1}`,
          badges: [statusBadge(s.published !== false ? 'Công khai' : 'Ẩn')],
          actions: [
            s.id ? el('a', { class: 'btn btn-soft btn-sm', href: `/solutions/${s.id}`, target: '_blank', rel: 'noopener noreferrer' }, 'Xem trang ↗') : null,
            el('button', {
              type: 'button',
              class: 'btn btn-primary btn-sm',
              onClick: async () => {
                const next = [...state.D.solutions];
                next[idx] = {
                  id: idIn.value.trim(),
                  title: titleIn.value.trim(),
                  summary: sumIn.value.trim(),
                  benefits: benIn.value.trim(),
                  features: parseLines(featIn.value),
                  fit: fitIn.value.trim(),
                  scope: scopeIn.value.trim(),
                  img: imgIn.value.trim(),
                  seoTitle: seoT.value.trim(),
                  seoDescription: seoD.value.trim(),
                  order: Number(ordIn.value) || idx + 1,
                  published: pubIn.checked,
                };
                if (await saveContent('solutions', next)) renderSolutions(state, saveContent);
              },
            }, 'Lưu giải pháp'),
            confirmActionButton('Xóa', 'Xác nhận xóa', 'btn btn-danger btn-sm', async () => {
              if (await saveContent('solutions', state.D.solutions.filter((_, i) => i !== idx))) renderSolutions(state, saveContent);
            }, `Bạn có chắc chắn muốn xóa giải pháp "${s.title || 'này'}"?`),
          ],
          body: [
            el('div', { class: 'form-row-2' }, field('Mã (slug)', idIn), field('Thứ tự', ordIn)),
            field('Tiêu đề giải pháp', titleIn),
            field('Tóm tắt', sumIn),
            field('Lợi ích chính', benIn),
            field('Chức năng đề xuất (mỗi dòng 1 mục)', featIn),
            el('div', { class: 'form-row-2' }, field('Đối tượng phù hợp', fitIn), field('Ảnh đại diện', imgIn)),
            field('Phạm vi triển khai', scopeIn),
            el('div', { class: 'form-row-2' }, field('SEO Title', seoT), field('SEO Description', seoD)),
            el('label', { class: 'checkbox-row' }, pubIn, 'Hiển thị công khai'),
          ],
        });
      })
    )
  );
}

export function renderServices(state, saveContent) {
  const box = $('#tab-services');
  const items = state.D.services || [];
  const groups = Array.from(new Set(items.map((s) => s.group).filter(Boolean)));
  const countEl = el('span', { class: 'field-hint' });
  const listWrap = el('div', { class: 'editor-list admin-item-list' });

  const qIn = el('input', { type: 'search', value: state.serviceSearch || '', placeholder: 'Tìm tên, mô tả, slug dịch vụ…' });
  const gSel = el('select', {});
  gSel.append(new Option('Tất cả nhóm dịch vụ', '', false, !state.serviceGroupFilter));
  groups.forEach((g) => gSel.append(new Option(g, g, false, state.serviceGroupFilter === g)));

  const drawList = () => {
    const q = String(state.serviceSearch || '').trim().toLowerCase();
    const visible = items
      .map((s, idx) => ({ s, idx }))
      .filter(({ s }) => {
        if (state.serviceGroupFilter && s.group !== state.serviceGroupFilter) return false;
        if (!q) return true;
        return `${s.id} ${s.group} ${s.title} ${s.desc} ${s.problem} ${s.fit}`.toLowerCase().includes(q);
      });
    countEl.textContent = `${visible.length}/${items.length} dịch vụ`;

    const cards = visible.map(({ s, idx }, listIdx) => {
      const idIn = el('input', { value: s.id || '', placeholder: 'vd: website-doanh-nghiep' });
      const grpIn = el('input', { value: s.group || '' });
      const ordIn = el('input', { type: 'number', value: String(s.order ?? idx + 1) });
      const titleIn = el('input', { value: s.title || '' });
      const descIn = el('textarea', { rows: '2' }); descIn.value = s.desc || '';
      const probIn = el('textarea', { rows: '2' }); probIn.value = s.problem || '';
      const benIn = el('textarea', { rows: '2' }); benIn.value = s.benefits || '';
      const featIn = el('textarea', { rows: '4' }); featIn.value = (s.features || []).join('\n');
      const fitIn = el('input', { value: s.fit || '' });
      const scopeIn = el('input', { value: s.scope || '' });
      const procIn = el('input', { value: s.processNote || '' });
      const relIn = el('input', { value: (s.relatedPlans || []).join(', '), placeholder: 'vd: co-ban, tieu-chuan, nang-cao' });
      const imgIn = el('input', { value: s.img || '', placeholder: '/assets/brand/hero-platform.svg' });
      const seoT = el('input', { value: s.seoTitle || '' });
      const seoD = el('input', { value: s.seoDescription || '' });
      const pubIn = el('input', { type: 'checkbox', checked: s.published !== false });

      return collapsibleCard({
        open: listIdx === 0 && visible.length <= 4,
        title: s.title || 'Dịch vụ',
        meta: [s.group || 'Dịch vụ', `Thứ tự ${s.order ?? idx + 1}`].filter(Boolean).join(' · '),
        badges: [statusBadge(s.published !== false ? 'Công khai' : 'Ẩn')],
        actions: [
          s.id ? el('a', { class: 'btn btn-soft btn-sm', href: `/services/${s.id}`, target: '_blank', rel: 'noopener noreferrer' }, 'Xem trang ↗') : null,
          el('button', {
            type: 'button',
            class: 'btn btn-primary btn-sm',
            onClick: async () => {
              const next = [...state.D.services];
              next[idx] = {
                id: idIn.value.trim(),
                group: grpIn.value.trim(),
                order: Number(ordIn.value) || idx + 1,
                title: titleIn.value.trim(),
                desc: descIn.value.trim(),
                problem: probIn.value.trim(),
                benefits: benIn.value.trim(),
                features: parseLines(featIn.value),
                fit: fitIn.value.trim(),
                scope: scopeIn.value.trim(),
                processNote: procIn.value.trim(),
                relatedPlans: parseCsvList(relIn.value),
                img: imgIn.value.trim(),
                seoTitle: seoT.value.trim(),
                seoDescription: seoD.value.trim(),
                published: pubIn.checked,
              };
              if (await saveContent('services', next)) renderServices(state, saveContent);
            },
          }, 'Lưu dịch vụ'),
          confirmActionButton('Xóa', 'Xác nhận xóa', 'btn btn-danger btn-sm', async () => {
            if (await saveContent('services', state.D.services.filter((_, i) => i !== idx))) renderServices(state, saveContent);
          }, `Bạn có chắc chắn muốn xóa dịch vụ "${s.title || 'này'}"?`),
        ],
        body: [
          el('div', { class: 'form-row-2' }, field('Mã slug (URL /services/...)', idIn), field('Thứ tự', ordIn)),
          el('div', { class: 'form-row-2' }, field('Nhóm dịch vụ', grpIn), field('Tên dịch vụ', titleIn)),
          field('Mô tả ngắn', descIn),
          field('Bài toán giải quyết', probIn),
          field('Lợi ích mang lại', benIn),
          field('Hạng mục / tính năng (mỗi dòng 1 mục)', featIn),
          el('div', { class: 'form-row-2' }, field('Đối tượng phù hợp', fitIn), field('Phạm vi bàn giao', scopeIn)),
          el('div', { class: 'form-row-2' }, field('Ghi chú quy trình triển khai', procIn), field('Gói liên quan (slug cách nhau dấu phẩy)', relIn)),
          field('Ảnh / hình minh họa (tùy chọn)', imgIn),
          el('div', { class: 'form-row-2' }, field('SEO Title', seoT), field('SEO Description', seoD)),
          el('label', { class: 'checkbox-row' }, pubIn, 'Hiển thị công khai'),
        ],
      });
    });

    listWrap.replaceChildren(...(cards.length ? cards : [el('div', { class: 'empty-state', text: 'Không tìm thấy dịch vụ phù hợp bộ lọc.' })]));
  };

  qIn.addEventListener('input', () => {
    state.serviceSearch = qIn.value;
    drawList();
  });
  gSel.addEventListener('change', () => {
    state.serviceGroupFilter = gSel.value;
    drawList();
  });

  const addBtn = el('button', {
    type: 'button',
    class: 'btn btn-primary btn-sm',
    onClick: () => {
      state.D.services = [
        {
          id: `dich-vu-${Date.now().toString(36)}`,
          group: groups[0] || 'Thiết kế và phát triển website',
          title: 'Dịch vụ mới',
          desc: '',
          problem: '',
          benefits: '',
          features: [],
          fit: '',
          scope: '',
          processNote: '',
          relatedPlans: [],
          img: '',
          seoTitle: '',
          seoDescription: '',
          published: true,
          order: items.length + 1,
        },
        ...items,
      ];
      renderServices(state, saveContent);
    },
  }, '+ Thêm dịch vụ');

  drawList();
  box.replaceChildren(
    el(
      'div',
      { class: 'admin-section-bar' },
      el('div', { class: 'admin-section-heading' }, el('h2', { text: 'Quản lý Dịch vụ' }), el('span', { class: 'admin-count-badge', text: `${items.length} dịch vụ` })),
      addBtn
    ),
    el('div', { class: 'admin-toolbar' }, el('div', { class: 'admin-toolbar-group' }, qIn, gSel, countEl)),
    listWrap
  );
}

const vndFmt = new Intl.NumberFormat('vi-VN');
const formatVnd = (amount) => `${vndFmt.format(Math.max(0, Math.round(Number(amount) || 0)))}đ`;

function buildDefaultPricingDraft(plan) {
  if (plan && plan.pricing && typeof plan.pricing === 'object') {
    const vatRaw = plan.pricing.vatPercent !== undefined ? Number(plan.pricing.vatPercent) : 8;
    return {
      basePrice: Math.max(0, Math.round(Number(plan.pricing.basePrice) || 0)),
      discountPercent: Math.min(90, Math.max(0, Math.round((Number(plan.pricing.discountPercent) || 0) * 10) / 10)),
      vatPercent: Math.min(30, Math.max(0, Math.round((Number.isFinite(vatRaw) ? vatRaw : 0) * 10) / 10)),
      items: Array.isArray(plan.pricing.items)
        ? plan.pricing.items.map((it) => ({
            name: String(it?.name || ''),
            price: Math.max(0, Math.round(Number(it?.price) || 0)),
            included: it?.included !== false,
          }))
        : [],
    };
  }
  const sourceLines = parseLines(plan?.coreFeatures || plan?.features || '');
  return {
    basePrice: 0,
    discountPercent: 0,
    vatPercent: 8,
    items: sourceLines.slice(0, 40).map((name) => ({ name, price: 0, included: true })),
  };
}

function calcPricingTotals(draft) {
  const basePrice = Math.max(0, Math.round(Number(draft.basePrice) || 0));
  const includedItems = (draft.items || []).filter((it) => it.included !== false && String(it.name || '').trim());
  const addonsTotal = includedItems.reduce((sum, it) => sum + Math.max(0, Math.round(Number(it.price) || 0)), 0);
  const subtotal = basePrice + addonsTotal;
  const discountPercent = Math.min(90, Math.max(0, Math.round((Number(draft.discountPercent) || 0) * 10) / 10));
  const discountAmount = Math.round((subtotal * discountPercent) / 100);
  const afterDiscount = Math.max(0, subtotal - discountAmount);
  const vatRaw = draft.vatPercent !== undefined ? Number(draft.vatPercent) : 8;
  const vatPercent = Math.min(30, Math.max(0, Math.round((Number.isFinite(vatRaw) ? vatRaw : 0) * 10) / 10));
  const vatAmount = Math.round((afterDiscount * vatPercent) / 100);
  const total = afterDiscount + vatAmount;
  return {
    basePrice,
    includedCount: includedItems.length,
    includedItems,
    addonsTotal,
    subtotal,
    discountPercent,
    discountAmount,
    afterDiscount,
    vatPercent,
    vatAmount,
    total,
  };
}

function sanitizePricingDraft(draft) {
  const vatRaw = draft.vatPercent !== undefined ? Number(draft.vatPercent) : 8;
  return {
    basePrice: Math.max(0, Math.round(Number(draft.basePrice) || 0)),
    discountPercent: Math.min(90, Math.max(0, Math.round((Number(draft.discountPercent) || 0) * 10) / 10)),
    vatPercent: Math.min(30, Math.max(0, Math.round((Number.isFinite(vatRaw) ? vatRaw : 0) * 10) / 10)),
    items: (draft.items || [])
      .filter((it) => String(it.name || '').trim())
      .slice(0, 40)
      .map((it) => ({
        name: String(it.name || '').trim().slice(0, 140),
        price: Math.max(0, Math.round(Number(it.price) || 0)),
        included: it.included !== false,
      })),
  };
}

function slugifyFilePart(raw) {
  return (
    String(raw || 'bao-gia')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'bao-gia'
  );
}

function resolveQuoteLogoUrl(rawUrl) {
  const safe = safeHref(rawUrl || DEFAULT_BRAND.logoUrl, true);
  if (!safe) return '';
  if (safe.startsWith('data:') || /^https?:\/\//i.test(safe)) return safe;
  try {
    return new URL(safe, window.location.origin).href;
  } catch {
    return safe;
  }
}

function formatQuoteDate(date) {
  const d = String(date.getDate()).padStart(2, '0');
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const y = date.getFullYear();
  return `${d}/${m}/${y}`;
}

function buildQuoteCode(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `BG-${y}${m}${d}-${hh}${mm}`;
}

function buildQuoteDocumentHtml({ settings = {}, mode = 'single', activePlan = null, draft = null, allPlans = [], meta = {} }) {
  const brandName = settings.name || DEFAULT_BRAND.name;
  const tagline = settings.tagline || 'Kiến tạo giá trị số - Kết nối tương lai';
  const primary = /^#[0-9a-f]{6}$/i.test(String(settings.primaryColor || '')) ? settings.primaryColor : '#087fe5';
  const dark = /^#[0-9a-f]{6}$/i.test(String(settings.darkColor || '')) ? settings.darkColor : '#103653';
  const logoUrl = resolveQuoteLogoUrl(settings.logoUrl || DEFAULT_BRAND.logoUrl);
  const now = new Date();
  const issueDate = formatQuoteDate(now);
  const quoteCode = buildQuoteCode(now);
  const validDays = Math.min(365, Math.max(1, Math.round(Number(meta.validDays) || 15)));
  const customerName = String(meta.customerName || '').trim();
  const customerContact = String(meta.customerContact || '').trim();
  const noteText = String(meta.note || '').trim();
  const includeFeatures = meta.includeFeatures !== false;

  const contactBits = [
    settings.phone ? `Hotline: ${settings.phone}` : '',
    settings.zalo ? `Zalo: ${settings.zalo}` : '',
    settings.email ? `Email: ${settings.email}` : '',
    settings.domain ? settings.domain.replace(/^https?:\/\//i, '') : '',
  ].filter(Boolean);

  let bodySectionHtml = '';

  if (mode === 'all') {
    const published = (allPlans || []).filter((p) => p.published !== false);
    const rowsHtml = published
      .map((plan, idx) => {
        const hasPricing = plan.pricing && typeof plan.pricing === 'object';
        const pt = hasPricing ? calcPricingTotals(buildDefaultPricingDraft(plan)) : null;
        const priceDisplay = pt && pt.total > 0
          ? `${plan.priceType === 'from' ? 'Từ ' : ''}${formatVnd(pt.total)}`
          : (plan.price || 'Liên hệ báo giá');
        const vatSub = pt && pt.total > 0 ? `<div class="sub-note">Đã gồm VAT ${esc(String(pt.vatPercent))}%</div>` : '';
        const featList = includeFeatures
          ? parseLines(plan.features || plan.coreFeatures || '').slice(0, 6)
          : [];
        const featHtml = featList.length
          ? `<ul class="feat-list">${featList.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>`
          : '';
        return `<tr>
          <td class="col-num" data-label="STT">${idx + 1}</td>
          <td class="col-item">
            <div class="plan-row-head">
              <span class="mobile-idx">#${idx + 1}</span>
              <div class="plan-row-name">${esc(plan.name || 'Gói dịch vụ')}${plan.hot ? ' <span class="tag">Phổ biến</span>' : ''}</div>
            </div>
            ${plan.desc ? `<div class="plan-row-desc">${esc(plan.desc)}</div>` : ''}
            ${featHtml}
          </td>
          <td class="col-price" data-label="Chi phí">
            <div class="price-strong">${esc(priceDisplay)}</div>
            ${vatSub}
          </td>
        </tr>`;
      })
      .join('');

    bodySectionHtml = `
      <div class="section-label">Tổng hợp các gói dịch vụ &amp; chi phí tham khảo</div>
      <div class="table-wrap">
        <table class="quote-table">
          <thead>
            <tr>
              <th class="col-num">STT</th>
              <th class="col-item">Gói dịch vụ &amp; hạng mục chính</th>
              <th class="col-price">Chi phí</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml || '<tr><td colspan="3" class="empty-row">Chưa có gói dịch vụ nào để xuất báo giá.</td></tr>'}
          </tbody>
        </table>
      </div>
    `;
  } else {
    const t = calcPricingTotals(draft || buildDefaultPricingDraft(activePlan));
    const itemRows = [];
    itemRows.push(`<tr>
      <td class="col-num" data-label="STT">1</td>
      <td class="col-item">
        <div class="plan-row-head">
          <span class="mobile-idx">#1</span>
          <div class="plan-row-name">Chi phí nền gói ${esc(activePlan?.name || 'Gói dịch vụ')}</div>
        </div>
        ${activePlan?.desc ? `<div class="plan-row-desc">${esc(activePlan.desc)}</div>` : ''}
      </td>
      <td class="col-price" data-label="Đơn giá"><div class="price-strong">${esc(formatVnd(t.basePrice))}</div></td>
    </tr>`);

    t.includedItems.forEach((it, idx) => {
      itemRows.push(`<tr>
        <td class="col-num" data-label="STT">${idx + 2}</td>
        <td class="col-item">
          <div class="plan-row-head">
            <span class="mobile-idx">#${idx + 2}</span>
            <div class="plan-row-name">${esc(it.name.trim())}</div>
          </div>
        </td>
        <td class="col-price" data-label="Đơn giá">${it.price > 0 ? `<div class="price-strong">${esc(formatVnd(it.price))}</div>` : '<span class="muted-cell">Đã gồm trong gói</span>'}</td>
      </tr>`);
    });

    const summaryRows = [
      `<div class="sum-row"><span>Tạm tính (chưa gồm VAT)</span><strong>${esc(formatVnd(t.subtotal))}</strong></div>`,
    ];
    if (t.discountPercent > 0) {
      summaryRows.push(
        `<div class="sum-row is-discount"><span>Chiết khấu (${esc(String(t.discountPercent))}%)</span><strong>-${esc(formatVnd(t.discountAmount))}</strong></div>`,
        `<div class="sum-row"><span>Giá trị sau chiết khấu</span><strong>${esc(formatVnd(t.afterDiscount))}</strong></div>`
      );
    }
    summaryRows.push(
      `<div class="sum-row"><span>Thuế VAT (${esc(String(t.vatPercent))}%)</span><strong>${esc(formatVnd(t.vatAmount))}</strong></div>`,
      `<div class="sum-row is-total"><span>Tổng chi phí thanh toán (gồm VAT)</span><strong>${esc(formatVnd(t.total))}</strong></div>`
    );

    const extraCore = includeFeatures ? parseLines(activePlan?.coreFeatures || '').slice(0, 8) : [];
    const extraNote = extraCore.length && !t.includedItems.length
      ? `<div class="extra-box"><div class="section-label">Hạng mục nền tảng bao gồm</div><ul class="feat-list">${extraCore.map((f) => `<li>${esc(f)}</li>`).join('')}</ul></div>`
      : '';

    bodySectionHtml = `
      <div class="section-label">Chi tiết báo giá — Gói ${esc(activePlan?.name || 'Dịch vụ')}</div>
      <div class="table-wrap">
        <table class="quote-table">
          <thead>
            <tr>
              <th class="col-num">STT</th>
              <th class="col-item">Hạng mục / Chức năng triển khai</th>
              <th class="col-price">Đơn giá (VNĐ)</th>
            </tr>
          </thead>
          <tbody>
            ${itemRows.join('')}
          </tbody>
        </table>
      </div>
      ${extraNote}
      <div class="summary-wrap">
        <div class="summary-card">
          ${summaryRows.join('')}
        </div>
      </div>
    `;
  }

  return `<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Báo giá ${esc(brandName)} - ${esc(quoteCode)}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@600;700&display=swap" rel="stylesheet">
  <style>
    @page { size: A4; margin: 13mm 13mm 15mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: 'Manrope', system-ui, -apple-system, 'Segoe UI', Arial, sans-serif;
      color: #16293b;
      font-size: 13px;
      line-height: 1.55;
      background: #ffffff;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .sheet {
      max-width: 794px;
      margin: 0 auto;
      padding: 20px 24px 28px;
      background: #fff;
    }
    .top-bar {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 20px;
      padding-bottom: 16px;
      border-bottom: 2px solid ${primary};
    }
    .brand-col {
      display: flex;
      flex-direction: column;
      gap: 5px;
      max-width: 58%;
    }
    .brand-logo {
      height: 44px;
      width: auto;
      max-width: 210px;
      object-fit: contain;
      object-position: left center;
      display: block;
    }
    .brand-title-fallback {
      font-family: 'Plus Jakarta Sans', sans-serif;
      font-size: 20px;
      font-weight: 700;
      color: ${dark};
      margin: 0;
    }
    .brand-tagline {
      font-size: 11.5px;
      color: #466178;
    }
    .doc-col {
      text-align: right;
    }
    .doc-title {
      font-family: 'Plus Jakarta Sans', sans-serif;
      font-size: 21px;
      font-weight: 700;
      color: ${dark};
      letter-spacing: -0.02em;
      margin: 0 0 4px;
    }
    .doc-meta {
      font-size: 11.5px;
      color: #466178;
      line-height: 1.6;
    }
    .meta-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 14px;
      margin: 18px 0 20px;
    }
    .info-box {
      padding: 12px 14px;
      border-radius: 8px;
      background: #f4f9fe;
      border: 1px solid #d9e8f6;
    }
    .info-label {
      font-size: 10.5px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: ${primary};
      margin-bottom: 5px;
    }
    .info-val {
      font-size: 12.5px;
      color: #16293b;
      line-height: 1.55;
    }
    .section-label {
      font-family: 'Plus Jakarta Sans', sans-serif;
      font-size: 13.5px;
      font-weight: 700;
      color: ${dark};
      margin: 8px 0 10px;
    }
    .table-wrap {
      width: 100%;
      border: 1px solid #d9e6f2;
      border-radius: 8px;
      overflow: hidden;
      background: #ffffff;
    }
    .quote-table {
      width: 100%;
      border-collapse: collapse;
      border: 0;
    }
    .quote-table thead th {
      background: ${dark};
      color: #ffffff;
      font-size: 11.5px;
      font-weight: 600;
      padding: 10px 12px;
      text-align: left;
    }
    .quote-table tbody td {
      padding: 10px 12px;
      border-top: 1px solid #e5eef7;
      vertical-align: top;
      font-size: 12.5px;
      overflow-wrap: break-word;
    }
    .quote-table tbody tr:first-child td {
      border-top: 0;
    }
    .quote-table tbody tr:nth-child(even) td {
      background: #fafdff;
    }
    .col-num { width: 46px; text-align: center !important; color: #526a80; font-weight: 600; }
    .col-price { width: 165px; text-align: right !important; font-variant-numeric: tabular-nums; white-space: nowrap; }
    .plan-row-head { display: flex; align-items: baseline; gap: 6px; flex-wrap: wrap; }
    .mobile-idx {
      display: none;
      font-size: 10.5px;
      font-weight: 700;
      color: ${primary};
      background: #e6f2fe;
      padding: 1px 6px;
      border-radius: 999px;
      line-height: 1.4;
      flex-shrink: 0;
    }
    .plan-row-name { font-weight: 700; color: ${dark}; margin-bottom: 2px; }
    .plan-row-desc { font-size: 11.5px; color: #4f687e; margin-top: 3px; line-height: 1.5; }
    .tag {
      display: inline-block;
      margin-left: 6px;
      padding: 1px 7px;
      border-radius: 999px;
      background: #e3f2ff;
      color: ${primary};
      font-size: 10px;
      font-weight: 700;
      vertical-align: middle;
      white-space: nowrap;
    }
    .feat-list {
      margin: 6px 0 0;
      padding-left: 16px;
      font-size: 11.5px;
      color: #2f4960;
      line-height: 1.5;
    }
    .feat-list li { margin-bottom: 3px; }
    .price-strong { font-weight: 700; color: ${dark}; font-size: 13px; }
    .sub-note { font-size: 10.5px; color: #546e85; margin-top: 2px; }
    .muted-cell { font-size: 11.5px; color: #5a7288; font-style: italic; }
    .empty-row { text-align: center; color: #5a7288; padding: 22px; }
    .extra-box {
      margin-top: 14px;
      padding: 12px 14px;
      border-radius: 8px;
      background: #f8fbff;
      border: 1px solid #dfeaf4;
    }
    .extra-box .section-label { margin-top: 0; }
    .summary-wrap {
      display: flex;
      justify-content: flex-end;
      margin-top: 16px;
    }
    .summary-card {
      width: 340px;
      max-width: 100%;
      border: 1px solid #d5e5f5;
      border-radius: 8px;
      overflow: hidden;
      background: #fbfdff;
    }
    .sum-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      padding: 8px 14px;
      border-bottom: 1px solid #e6eff8;
      font-size: 12.5px;
      font-variant-numeric: tabular-nums;
    }
    .sum-row strong { white-space: nowrap; flex-shrink: 0; }
    .sum-row:last-child { border-bottom: 0; }
    .sum-row.is-discount strong { color: #168653; }
    .sum-row.is-total {
      background: ${primary};
      color: #ffffff;
      padding: 11px 14px;
      font-size: 13.5px;
      font-weight: 700;
    }
    .sum-row.is-total strong { font-size: 15px; }
    .note-box {
      margin-top: 20px;
      padding: 12px 14px;
      border-left: 3px solid ${primary};
      background: #f6faff;
      font-size: 11.5px;
      color: #365067;
      white-space: pre-line;
      line-height: 1.6;
      overflow-wrap: break-word;
    }
    .sign-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 24px;
      margin-top: 28px;
      page-break-inside: avoid;
      text-align: center;
    }
    .sign-col strong {
      display: block;
      font-size: 12px;
      color: ${dark};
      margin-bottom: 4px;
    }
    .sign-col span {
      font-size: 11px;
      color: #627a90;
    }
    .sign-space { height: 52px; }
    .doc-footer {
      margin-top: 22px;
      padding-top: 10px;
      border-top: 1px solid #dce8f3;
      text-align: center;
      font-size: 10.5px;
      color: #5b7388;
      overflow-wrap: break-word;
    }
    @media screen and (max-width: 600px) {
      .sheet {
        padding: 14px 12px 22px;
      }
      .top-bar {
        flex-direction: column;
        align-items: stretch;
        gap: 12px;
        padding-bottom: 12px;
      }
      .brand-col {
        max-width: 100%;
      }
      .brand-logo {
        height: 38px;
        max-width: 190px;
      }
      .doc-col {
        text-align: left;
        padding-top: 10px;
        border-top: 1px dashed #d5e5f5;
      }
      .doc-title {
        font-size: 18px;
        margin-bottom: 6px;
      }
      .doc-meta strong {
        white-space: nowrap;
      }
      .meta-grid {
        grid-template-columns: 1fr;
        gap: 10px;
        margin: 14px 0 16px;
      }
      .info-box {
        padding: 10px 12px;
      }
      .info-val {
        overflow-wrap: break-word;
      }
      .table-wrap {
        border: 0;
        border-radius: 0;
        overflow: visible;
        background: transparent;
      }
      .quote-table,
      .quote-table tbody {
        display: block;
        width: 100%;
      }
      .quote-table thead {
        display: none;
      }
      .quote-table tbody tr {
        display: block;
        border: 1px solid #d5e5f5;
        border-radius: 8px;
        background: #ffffff;
        margin-bottom: 10px;
        overflow: hidden;
      }
      .quote-table tbody tr:last-child {
        margin-bottom: 0;
      }
      .quote-table tbody tr:nth-child(even) td {
        background: transparent;
      }
      .quote-table tbody td {
        display: block;
        width: 100% !important;
        text-align: left !important;
        padding: 10px 12px;
        border-top: 0;
        white-space: normal;
      }
      .quote-table tbody td.col-num {
        display: none;
      }
      .mobile-idx {
        display: inline-block;
      }
      .quote-table tbody td.col-item {
        padding-bottom: 8px;
      }
      .quote-table tbody td.col-price {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 4px 10px;
        background: #f4f9fe !important;
        border-top: 1px dashed #d5e5f5;
        padding: 8px 12px;
      }
      .quote-table tbody td.col-price::before {
        content: attr(data-label);
        font-size: 11px;
        font-weight: 600;
        color: #526a80;
        margin-right: auto;
      }
      .quote-table tbody td.col-price .sub-note {
        width: 100%;
        text-align: right;
        margin-top: 0;
      }
      .tag {
        margin-left: 0;
      }
      .extra-box {
        padding: 10px 12px;
      }
      .summary-wrap {
        display: block;
        margin-top: 14px;
      }
      .summary-card {
        width: 100%;
      }
      .sum-row {
        padding: 8px 12px;
        font-size: 12px;
      }
      .sum-row.is-total {
        padding: 10px 12px;
        font-size: 12.5px;
      }
      .sum-row.is-total strong {
        font-size: 14px;
      }
      .note-box {
        margin-top: 14px;
        padding: 10px 12px;
      }
      .sign-grid {
        grid-template-columns: 1fr;
        gap: 14px;
        margin-top: 20px;
      }
      .sign-col {
        padding: 12px;
        border: 1px solid #e5eef7;
        border-radius: 8px;
        background: #fbfdff;
      }
      .sign-space {
        height: 40px;
      }
      .doc-footer {
        margin-top: 16px;
        font-size: 10.5px;
        line-height: 1.5;
      }
    }
    @media print {
      .sheet { max-width: none; padding: 0; }
      .top-bar { flex-direction: row; align-items: flex-start; }
      .brand-col { max-width: 58%; }
      .doc-col { text-align: right; border-top: 0; padding-top: 0; }
      .meta-grid { grid-template-columns: 1fr 1fr; }
      .summary-wrap { display: flex; justify-content: flex-end; }
      .summary-card { width: 340px; }
      .sign-grid { grid-template-columns: 1fr 1fr; }
      .mobile-idx { display: none; }
      tr { page-break-inside: avoid; }
    }
  </style>
</head>
<body>
  <div class="sheet">
    <header class="top-bar">
      <div class="brand-col">
        ${logoUrl ? `<img class="brand-logo" src="${esc(logoUrl)}" alt="${esc(brandName)}">` : `<div class="brand-title-fallback">${esc(brandName)}</div>`}
        <div class="brand-tagline">${esc(tagline)}</div>
      </div>
      <div class="doc-col">
        <h1 class="doc-title">BÁO GIÁ DỊCH VỤ</h1>
        <div class="doc-meta">
          Mã báo giá: <strong>${esc(quoteCode)}</strong><br>
          Ngày lập: <strong>${esc(issueDate)}</strong><br>
          Hiệu lực: <strong>${esc(String(validDays))} ngày</strong>
        </div>
      </div>
    </header>

    <section class="meta-grid">
      <div class="info-box">
        <div class="info-label">Đơn vị cung cấp</div>
        <div class="info-val">
          <strong>${esc(brandName)}</strong><br>
          ${contactBits.length ? esc(contactBits.join(' • ')) : 'Giải pháp website & phần mềm theo yêu cầu'}
          ${settings.address ? `<br>${esc(settings.address)}` : ''}
        </div>
      </div>
      <div class="info-box">
        <div class="info-label">Khách hàng / Đơn vị nhận</div>
        <div class="info-val">
          <strong>${esc(customerName || 'Quý khách hàng')}</strong><br>
          ${esc(customerContact || 'Trao đổi & xác nhận phạm vi qua kênh liên hệ')}
        </div>
      </div>
    </section>

    ${bodySectionHtml}

    ${noteText ? `<div class="note-box"><strong>Ghi chú &amp; điều khoản:</strong>\n${esc(noteText)}</div>` : ''}

    <section class="sign-grid">
      <div class="sign-col">
        <strong>XÁC NHẬN CỦA KHÁCH HÀNG</strong>
        <span>(Ký &amp; ghi rõ họ tên)</span>
        <div class="sign-space"></div>
      </div>
      <div class="sign-col">
        <strong>ĐẠI DIỆN ${esc(brandName.toUpperCase())}</strong>
        <span>(Người lập báo giá)</span>
        <div class="sign-space"></div>
      </div>
    </section>

    <footer class="doc-footer">
      Báo giá được xuất từ hệ thống quản trị ${esc(brandName)} ngày ${esc(issueDate)}.
      ${contactBits.length ? ` • ${esc(contactBits.join(' | '))}` : ''}
    </footer>
  </div>
</body>
</html>`;
}

function printQuotePdf(quoteHtml, fileTitle) {
  const prevTitle = document.title;
  const iframe = document.createElement('iframe');
  iframe.className = 'quote-print-frame';
  iframe.setAttribute('aria-hidden', 'true');
  iframe.tabIndex = -1;
  document.body.appendChild(iframe);

  const cleanup = () => {
    document.title = prevTitle;
    if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
  };

  iframe.addEventListener('load', () => {
    const win = iframe.contentWindow;
    if (!win) {
      cleanup();
      toast('Trình duyệt không hỗ trợ in trực tiếp. Vui lòng dùng nút "Tải file HTML".', true);
      return;
    }
    const imgs = [...(win.document?.images || [])];
    const waitImgs = imgs.map(
      (img) =>
        img.complete
          ? Promise.resolve()
          : new Promise((resolve) => {
              img.addEventListener('load', resolve, { once: true });
              img.addEventListener('error', resolve, { once: true });
              setTimeout(resolve, 1800);
            })
    );
    Promise.all(waitImgs).then(() => {
      setTimeout(() => {
        try {
          document.title = fileTitle;
          win.addEventListener('afterprint', () => setTimeout(cleanup, 300), { once: true });
          win.focus();
          win.print();
          setTimeout(cleanup, 60000);
        } catch {
          cleanup();
          toast('Không thể mở hộp thoại in PDF. Bạn có thể dùng nút "Tải file HTML".', true);
        }
      }, 300);
    });
  }, { once: true });

  iframe.srcdoc = quoteHtml;
}

function downloadQuoteHtml(quoteHtml, fileTitle) {
  const blob = new Blob([quoteHtml], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${fileTitle}.html`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast('Đã tải file báo giá (.html). Mở file và nhấn Ctrl+P → Lưu dưới dạng PDF.');
}

function openQuotePdfModal(state, { defaultMode = 'single', activePlan = null, draft = null, allPlans = [] }) {
  const settings = state.D?.settings || {};
  const todayPart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  let currentMode = activePlan ? defaultMode : 'all';

  const modeSel = el('select', { 'aria-label': 'Chọn phạm vi báo giá' });
  if (activePlan) {
    modeSel.append(new Option(`Báo giá chi tiết gói: ${activePlan.name || 'Gói đang chọn'}`, 'single', false, currentMode === 'single'));
  }
  modeSel.append(new Option('Bảng tổng hợp tất cả gói dịch vụ', 'all', false, currentMode === 'all'));

  const customerNameIn = el('input', { type: 'text', placeholder: 'Ví dụ: Công ty TNHH ABC / Anh Minh' });
  const customerContactIn = el('input', { type: 'text', placeholder: 'SĐT / Zalo / Email khách hàng' });
  const validDaysIn = el('input', { type: 'number', min: '1', max: '365', value: '15' });
  const includeFeatChk = el('input', { type: 'checkbox', checked: true });
  const noteIn = el('textarea', { rows: '2' });
  noteIn.value =
    'Chi phí trên áp dụng cho các hạng mục đã thống nhất trong bảng báo giá. Các khoản bên thứ ba (tên miền, máy chủ nâng cao hoặc API trả phí nếu có) sẽ được trao đổi và xác nhận riêng bằng văn bản.';

  const previewFrame = el('iframe', {
    class: 'quote-preview-iframe',
    title: 'Xem trước báo giá PDF',
    sandbox: '',
  });

  const buildCurrent = () => {
    const html = buildQuoteDocumentHtml({
      settings,
      mode: currentMode,
      activePlan,
      draft,
      allPlans,
      meta: {
        customerName: customerNameIn.value,
        customerContact: customerContactIn.value,
        validDays: validDaysIn.value,
        note: noteIn.value,
        includeFeatures: includeFeatChk.checked,
      },
    });
    const labelPart = currentMode === 'single' ? slugifyFilePart(activePlan?.name || 'goi-dich-vu') : 'bang-gia-cac-goi';
    const fileTitle = `bao-gia-${labelPart}-${todayPart}`;
    return { html, fileTitle };
  };

  const refreshPreview = () => {
    const { html } = buildCurrent();
    previewFrame.srcdoc = html;
  };

  modeSel.addEventListener('change', () => {
    currentMode = modeSel.value;
    refreshPreview();
  });
  [customerNameIn, customerContactIn, validDaysIn, noteIn].forEach((inp) => inp.addEventListener('input', refreshPreview));
  includeFeatChk.addEventListener('change', refreshPreview);

  let closeModal = () => {};
  const printBtn = el('button', {
    type: 'button',
    class: 'btn btn-primary btn-sm',
    onClick: () => {
      const { html, fileTitle } = buildCurrent();
      printQuotePdf(html, fileTitle);
    },
  }, 'In / Lưu PDF');

  const downloadBtn = el('button', {
    type: 'button',
    class: 'btn btn-soft btn-sm',
    onClick: () => {
      const { html, fileTitle } = buildCurrent();
      downloadQuoteHtml(html, fileTitle);
    },
  }, 'Tải file HTML');

  const closeBtn = el('button', {
    type: 'button',
    class: 'btn btn-outline btn-sm',
    onClick: () => closeModal(),
  }, 'Đóng');

  const bodyNodes = [
    el(
      'div',
      { class: 'quote-modal-controls' },
      el(
        'div',
        { class: 'form-row-2' },
        field('Phạm vi báo giá', modeSel),
        field('Hiệu lực báo giá (ngày)', validDaysIn)
      ),
      el(
        'div',
        { class: 'form-row-2' },
        field('Tên khách hàng / Đơn vị', customerNameIn),
        field('Liên hệ khách hàng (SĐT / Email)', customerContactIn)
      ),
      field('Ghi chú & điều khoản thanh toán', noteIn),
      el('label', { class: 'check-inline' }, includeFeatChk, el('span', { text: 'Hiển thị danh sách hạng mục chính trong bản PDF' }))
    ),
    el('div', { class: 'quote-preview-wrap' }, previewFrame),
    el(
      'div',
      { class: 'admin-modal-actions quote-modal-actions' },
      el('span', { class: 'field-hint', text: 'Chọn "Lưu dưới dạng PDF" (Save as PDF) trong hộp thoại in để xuất file PDF chuẩn A4.' }),
      el('div', { class: 'lead-btn-row' }, downloadBtn, printBtn, closeBtn)
    ),
  ];

  refreshPreview();
  const modal = openAdminModal({
    title: 'Xuất báo giá PDF gửi khách hàng',
    bodyNodes,
    maxWidth: '900px',
  });
  closeModal = modal.close;
}

function buildPricingCalculator(state, items, saveContent) {
  if (!items.length) return null;
  if (!state.pricingDrafts) state.pricingDrafts = {};
  const maxIdx = items.length - 1;
  if (typeof state.pricingPlanIdx !== 'number' || state.pricingPlanIdx < 0 || state.pricingPlanIdx > maxIdx) {
    state.pricingPlanIdx = 0;
  }
  const activeIdx = state.pricingPlanIdx;
  const activePlan = items[activeIdx];
  const draftKey = activePlan.id || `idx-${activeIdx}`;
  if (!state.pricingDrafts[draftKey]) {
    state.pricingDrafts[draftKey] = buildDefaultPricingDraft(activePlan);
  }
  const draft = state.pricingDrafts[draftKey];

  const planSel = el('select', { 'aria-label': 'Chọn gói để tính giá' });
  items.forEach((p, idx) => {
    planSel.append(new Option(`${p.name || 'Gói'} (${p.price || 'Liên hệ báo giá'})`, String(idx), false, idx === activeIdx));
  });
  planSel.addEventListener('change', () => {
    state.pricingPlanIdx = Number(planSel.value) || 0;
    renderPlans(state, saveContent);
  });

  const baseValEl = el('span', { class: 'pricing-summary-val' });
  const addonLabelEl = el('span', { text: 'Chức năng đã chọn' });
  const addonValEl = el('span', { class: 'pricing-summary-val' });
  const subValEl = el('span', { class: 'pricing-summary-val' });
  const discountLabelEl = el('span', { text: 'Chiết khấu' });
  const discountValEl = el('span', { class: 'pricing-summary-val pricing-discount-val' });
  const afterDiscountValEl = el('span', { class: 'pricing-summary-val' });
  const vatLabelEl = el('span', { text: 'Thuế VAT' });
  const vatValEl = el('span', { class: 'pricing-summary-val' });
  const totalValEl = el('strong', { class: 'pricing-total-value' });

  const updateSummary = () => {
    const t = calcPricingTotals(draft);
    baseValEl.textContent = formatVnd(t.basePrice);
    addonLabelEl.textContent = `Chức năng đã chọn (${t.includedCount})`;
    addonValEl.textContent = formatVnd(t.addonsTotal);
    subValEl.textContent = formatVnd(t.subtotal);
    discountLabelEl.textContent = `Chiết khấu (${t.discountPercent}%)`;
    discountValEl.textContent = t.discountAmount > 0 ? `-${formatVnd(t.discountAmount)}` : '0đ';
    afterDiscountValEl.textContent = formatVnd(t.afterDiscount);
    vatLabelEl.textContent = `Thuế VAT (${t.vatPercent}%)`;
    vatValEl.textContent = formatVnd(t.vatAmount);
    totalValEl.textContent = formatVnd(t.total);
  };

  const baseIn = el('input', {
    type: 'number',
    min: '0',
    step: '100000',
    value: String(draft.basePrice),
    placeholder: 'Ví dụ: 5000000',
    onInput: () => {
      draft.basePrice = Math.max(0, Number(baseIn.value) || 0);
      updateSummary();
    },
  });

  const discountIn = el('input', {
    type: 'number',
    min: '0',
    max: '90',
    step: '1',
    value: String(draft.discountPercent),
    placeholder: '0',
    onInput: () => {
      draft.discountPercent = Math.min(90, Math.max(0, Number(discountIn.value) || 0));
      updateSummary();
    },
  });

  const vatIn = el('input', {
    type: 'number',
    min: '0',
    max: '30',
    step: '0.5',
    value: String(draft.vatPercent ?? 8),
    placeholder: '8',
    onInput: () => {
      const raw = Number(vatIn.value);
      draft.vatPercent = Math.min(30, Math.max(0, Number.isFinite(raw) ? raw : 0));
      updateSummary();
    },
  });

  const itemsListEl = el('div', { class: 'pricing-items-list' });

  const renderItemRows = () => {
    if (!draft.items.length) {
      itemsListEl.replaceChildren(
        el('div', { class: 'pricing-empty', text: 'Chưa có hạng mục chức năng nào. Nhấn "+ Thêm chức năng" để bắt đầu tính giá.' })
      );
      updateSummary();
      return;
    }
    itemsListEl.replaceChildren(
      ...draft.items.map((item, itemIdx) => {
        const chk = el('input', {
          type: 'checkbox',
          checked: item.included !== false,
          'aria-label': `Tính chi phí cho ${item.name || 'chức năng'}`,
        });
        const nameIn = el('input', {
          type: 'text',
          value: item.name || '',
          placeholder: 'Tên chức năng / hạng mục',
          'aria-label': 'Tên chức năng',
        });
        const priceIn = el('input', {
          type: 'number',
          min: '0',
          step: '100000',
          value: String(item.price || 0),
          placeholder: 'Đơn giá (VNĐ)',
          'aria-label': 'Đơn giá chức năng',
        });
        const row = el('div', { class: `pricing-item-row ${item.included === false ? 'is-excluded' : ''}` });

        chk.addEventListener('change', () => {
          item.included = chk.checked;
          row.classList.toggle('is-excluded', !chk.checked);
          updateSummary();
        });
        nameIn.addEventListener('input', () => {
          item.name = nameIn.value;
          updateSummary();
        });
        priceIn.addEventListener('input', () => {
          item.price = Math.max(0, Number(priceIn.value) || 0);
          updateSummary();
        });

        const delBtn = el('button', {
          type: 'button',
          class: 'btn btn-danger btn-sm pricing-item-del',
          title: 'Xóa chức năng',
          onClick: () => {
            draft.items.splice(itemIdx, 1);
            renderItemRows();
          },
        }, 'Xóa');

        row.append(chk, nameIn, priceIn, delBtn);
        return row;
      })
    );
    updateSummary();
  };

  renderItemRows();

  const addItemBtn = el('button', {
    type: 'button',
    class: 'btn btn-soft btn-sm',
    onClick: () => {
      if (draft.items.length >= 40) {
        toast('Tối đa 40 hạng mục chức năng cho mỗi gói.', true);
        return;
      }
      draft.items.push({ name: '', price: 0, included: true });
      renderItemRows();
      const inputs = itemsListEl.querySelectorAll('.pricing-item-row input[type="text"]');
      if (inputs.length) inputs[inputs.length - 1].focus();
    },
  }, '+ Thêm chức năng');

  const syncFromPlanBtn = el('button', {
    type: 'button',
    class: 'btn btn-soft btn-sm',
    onClick: () => {
      const lines = parseLines(activePlan.coreFeatures || activePlan.features || '');
      if (!lines.length) {
        toast('Gói này chưa có danh sách tính năng để nạp.', true);
        return;
      }
      const existing = new Set(draft.items.map((it) => String(it.name || '').trim().toLowerCase()));
      let added = 0;
      lines.forEach((line) => {
        if (draft.items.length >= 40) return;
        if (!existing.has(line.toLowerCase())) {
          draft.items.push({ name: line, price: 0, included: true });
          existing.add(line.toLowerCase());
          added += 1;
        }
      });
      renderItemRows();
      toast(added > 0 ? `Đã nạp thêm ${added} tính năng từ gói "${activePlan.name}".` : 'Tất cả tính năng của gói đã có trong bảng tính.');
    },
  }, 'Nạp từ tính năng gói');

  const savePricing = async (applyToPublicPrice) => {
    const cleanPricing = sanitizePricingDraft(draft);
    const t = calcPricingTotals(cleanPricing);
    const next = [...state.D.plans];
    const current = next[activeIdx];
    const updatedPlan = { ...current, pricing: cleanPricing };
    if (applyToPublicPrice) {
      const nextType = current.priceType === 'from' ? 'from' : 'fixed';
      updatedPlan.priceType = nextType;
      updatedPlan.price = nextType === 'from' ? `Từ ${formatVnd(t.total)}` : formatVnd(t.total);
    }
    next[activeIdx] = updatedPlan;
    if (await saveContent('plans', next)) {
      state.pricingDrafts[draftKey] = {
        basePrice: cleanPricing.basePrice,
        discountPercent: cleanPricing.discountPercent,
        vatPercent: cleanPricing.vatPercent,
        items: cleanPricing.items.map((it) => ({ ...it })),
      };
      toast(
        applyToPublicPrice
          ? `Đã áp dụng giá ${updatedPlan.price} cho gói "${updatedPlan.name}" và lưu.`
          : `Đã lưu cấu hình tính giá cho gói "${updatedPlan.name}".`
      );
      renderPlans(state, saveContent);
    }
  };

  const copyQuoteBtn = el('button', {
    type: 'button',
    class: 'btn btn-soft btn-sm',
    onClick: async () => {
      const t = calcPricingTotals(draft);
      const lines = [
        `BÁO GIÁ GÓI: ${activePlan.name || 'Gói dịch vụ'}`,
        `- Chi phí nền: ${formatVnd(t.basePrice)}`,
      ];
      if (t.includedItems.length) {
        lines.push('- Chức năng đã chọn:');
        t.includedItems.forEach((it) => {
          lines.push(`  • ${it.name.trim()}: ${formatVnd(it.price)}`);
        });
      }
      lines.push(`- Tạm tính: ${formatVnd(t.subtotal)}`);
      if (t.discountPercent > 0) {
        lines.push(`- Chiết khấu (${t.discountPercent}%): -${formatVnd(t.discountAmount)}`);
        lines.push(`- Giá sau chiết khấu: ${formatVnd(t.afterDiscount)}`);
      }
      lines.push(`- Thuế VAT (${t.vatPercent}%): ${formatVnd(t.vatAmount)}`);
      lines.push(`=> TỔNG CHI PHÍ (GỒM VAT): ${formatVnd(t.total)}`);
      try {
        await navigator.clipboard.writeText(lines.join('\n'));
        toast('Đã sao chép bảng tính báo giá vào clipboard.');
      } catch {
        toast('Không thể truy cập clipboard trên trình duyệt này.', true);
      }
    },
  }, 'Sao chép báo giá');

  const exportPdfBtn = el('button', {
    type: 'button',
    class: 'btn btn-outline btn-sm',
    onClick: () => {
      openQuotePdfModal(state, {
        defaultMode: 'single',
        activePlan,
        draft,
        allPlans: items,
      });
    },
  }, 'Xuất PDF báo giá');

  return el(
    'div',
    { class: 'editor-card pricing-calc-card' },
    el(
      'div',
      { class: 'editor-card-head' },
      el(
        'div',
        { class: 'editor-card-title' },
        el('strong', { text: 'Công cụ tính giá & tùy chỉnh hạng mục gói' }),
        el('span', { class: 'badge badge-blue', text: 'Tự động tính lại' })
      ),
      el('div', { class: 'pricing-calc-picker' }, el('span', { class: 'muted', text: 'Chọn gói:' }), planSel)
    ),
    el('p', {
      class: 'muted pricing-calc-desc',
      text: 'Nhập chi phí nền của gói, bật/tắt hoặc thêm/bớt chức năng kèm đơn giá. Hệ thống tự tính lại tổng chi phí ngay lập tức.',
    }),
    el(
      'div',
      { class: 'pricing-calc-grid' },
      el(
        'div',
        { class: 'pricing-calc-left' },
        el(
          'div',
          { class: 'form-row-3' },
          field('Chi phí nền (VNĐ)', baseIn, 'Giá khung trước khi cộng chức năng'),
          field('Chiết khấu (%)', discountIn, 'Từ 0% đến 90%'),
          field('Thuế VAT (%)', vatIn, 'Từ 0% đến 30%')
        ),
        el(
          'div',
          { class: 'pricing-items-head' },
          el('strong', { text: 'Danh sách chức năng & đơn giá (VNĐ)' }),
          el('div', { class: 'lead-btn-row' }, syncFromPlanBtn, addItemBtn)
        ),
        el(
          'div',
          { class: 'pricing-item-colhead', 'aria-hidden': 'true' },
          el('span', { text: 'Chọn' }),
          el('span', { text: 'Tên chức năng' }),
          el('span', { text: 'Chi phí (VNĐ)' }),
          el('span', { text: '' })
        ),
        itemsListEl
      ),
      el(
        'aside',
        { class: 'pricing-summary-box' },
        el('h3', { class: 'pricing-summary-title', text: 'Tạm tính chi phí' }),
        el('div', { class: 'pricing-summary-row' }, el('span', { text: 'Chi phí nền' }), baseValEl),
        el('div', { class: 'pricing-summary-row' }, addonLabelEl, addonValEl),
        el('div', { class: 'pricing-summary-row pricing-summary-sub' }, el('span', { text: 'Tạm tính' }), subValEl),
        el('div', { class: 'pricing-summary-row' }, discountLabelEl, discountValEl),
        el('div', { class: 'pricing-summary-row' }, el('span', { text: 'Sau chiết khấu' }), afterDiscountValEl),
        el('div', { class: 'pricing-summary-row pricing-summary-vat' }, vatLabelEl, vatValEl),
        el(
          'div',
          { class: 'pricing-summary-total' },
          el('span', { text: 'Tổng (gồm VAT)' }),
          totalValEl
        ),
        el(
          'div',
          { class: 'pricing-summary-actions' },
          el('button', { type: 'button', class: 'btn btn-primary btn-sm', onClick: () => savePricing(true) }, 'Áp dụng vào giá gói & Lưu'),
          el('button', { type: 'button', class: 'btn btn-soft btn-sm', onClick: () => savePricing(false) }, 'Chỉ lưu cấu hình tính giá'),
          copyQuoteBtn,
          exportPdfBtn
        )
      )
    )
  );
}

export function renderPlans(state, saveContent) {
  const box = $('#tab-plans');
  const items = state.D.plans || [];
  const addBtn = el('button', {
    type: 'button',
    class: 'btn btn-primary btn-sm',
    onClick: () => {
      const defaultCompare = {};
      PLAN_COMPARE_ROWS.forEach((r) => { defaultCompare[r.key] = 'Tùy chọn mở rộng'; });
      state.D.plans = [
        ...items,
        {
          id: `goi-${Date.now().toString(36)}`,
          name: 'Gói mới',
          desc: '',
          priceType: 'contact',
          price: 'Liên hệ báo giá',
          features: '',
          coreFeatures: '',
          extendedFeatures: '',
          compare: defaultCompare,
          ctaLabel: 'Nhận báo giá',
          hot: false,
          published: true,
          order: items.length + 1,
        },
      ];
      state.pricingPlanIdx = state.D.plans.length - 1;
      renderPlans(state, saveContent);
    },
  }, '+ Thêm gói');

  const calcCard = buildPricingCalculator(state, items, saveContent);

  const exportAllPdfBtn = el('button', {
    type: 'button',
    class: 'btn btn-outline btn-sm',
    onClick: () => {
      const idx = typeof state.pricingPlanIdx === 'number' && items[state.pricingPlanIdx] ? state.pricingPlanIdx : 0;
      const activePlan = items[idx] || null;
      const draftKey = activePlan ? (activePlan.id || `idx-${idx}`) : '';
      const activeDraft = activePlan ? (state.pricingDrafts?.[draftKey] || buildDefaultPricingDraft(activePlan)) : null;
      openQuotePdfModal(state, {
        defaultMode: 'all',
        activePlan,
        draft: activeDraft,
        allPlans: items,
      });
    },
  }, 'Xuất PDF bảng giá');

  box.replaceChildren(
    el(
      'div',
      { class: 'admin-section-bar' },
      el('div', { class: 'admin-section-heading' }, el('h2', { text: 'Quản lý Bảng giá & Gói dịch vụ' }), el('span', { class: 'admin-count-badge', text: `${items.length} gói dịch vụ` })),
      el('div', { class: 'lead-btn-row' }, exportAllPdfBtn, addBtn)
    ),
    calcCard,
    el(
      'div',
      { class: 'editor-list admin-item-list' },
      ...items.map((x, idx) => {
        const idIn = el('input', { value: x.id || '' });
        const ordIn = el('input', { type: 'number', value: String(x.order ?? idx + 1) });
        const nameIn = el('input', { value: x.name || '' });
        const descIn = el('textarea', { rows: '2' }); descIn.value = x.desc || '';
        const ptSel = el('select', {});
        [['contact', 'Liên hệ báo giá'], ['fixed', 'Giá cố định'], ['range', 'Khoảng giá'], ['from', 'Giá từ']].forEach(([v, l]) =>
          ptSel.append(new Option(l, v, false, (x.priceType || 'contact') === v))
        );
        const priceIn = el('input', { value: x.price || '' });
        const ctaIn = el('input', { value: x.ctaLabel || '' });
        const featIn = el('textarea', { rows: '4' }); featIn.value = x.features || '';
        const coreIn = el('textarea', { rows: '4' }); coreIn.value = x.coreFeatures || '';
        const extIn = el('textarea', { rows: '4' }); extIn.value = x.extendedFeatures || '';
        const hotIn = el('input', { type: 'checkbox', checked: Boolean(x.hot) });
        const pubIn = el('input', { type: 'checkbox', checked: x.published !== false });

        const compareSelects = {};
        const compareMatrix = el(
          'details',
          { class: 'inline-accordion' },
          el('summary', { text: `Bảng so sánh gói (${PLAN_COMPARE_ROWS.length} hạng mục)` }),
          el(
            'div',
            { class: 'plan-expand-body' },
            el(
              'div',
              { class: 'compare-editor-grid' },
              ...PLAN_COMPARE_ROWS.map((row) => {
                const curVal = (x.compare && x.compare[row.key]) || 'Tùy chọn mở rộng';
                const sel = el('select', { 'aria-label': row.label });
                PLAN_COMPARE_VALUES.forEach((v) => sel.append(new Option(v, v, false, curVal === v)));
                compareSelects[row.key] = sel;
                return el('div', { class: 'compare-editor-row' }, el('span', { text: row.label }), sel);
              })
            )
          )
        );

        return collapsibleCard({
          open: false,
          title: x.name || 'Gói dịch vụ',
          meta: x.price || 'Liên hệ báo giá',
          badges: [x.hot ? statusBadge('Phổ biến') : null, statusBadge(x.published !== false ? 'Công khai' : 'Ẩn')],
          actions: [
            el('button', {
              type: 'button',
              class: 'btn btn-primary btn-sm',
              onClick: async () => {
                const compare = {};
                PLAN_COMPARE_ROWS.forEach((row) => {
                  compare[row.key] = compareSelects[row.key].value;
                });
                const next = [...state.D.plans];
                next[idx] = {
                  ...x,
                  id: idIn.value.trim(),
                  order: Number(ordIn.value) || idx + 1,
                  name: nameIn.value.trim(),
                  desc: descIn.value.trim(),
                  priceType: ptSel.value,
                  price: priceIn.value.trim(),
                  ctaLabel: ctaIn.value.trim(),
                  features: featIn.value.trim(),
                  coreFeatures: coreIn.value.trim(),
                  extendedFeatures: extIn.value.trim(),
                  compare,
                  hot: hotIn.checked,
                  published: pubIn.checked,
                };
                if (await saveContent('plans', next)) renderPlans(state, saveContent);
              },
            }, 'Lưu gói'),
            confirmActionButton('Xóa', 'Xác nhận xóa', 'btn btn-danger btn-sm', async () => {
              if (await saveContent('plans', state.D.plans.filter((_, i) => i !== idx))) renderPlans(state, saveContent);
            }, `Bạn có chắc chắn muốn xóa gói "${x.name || 'này'}"?`),
          ],
          body: [
            el('div', { class: 'form-row-2' }, field('Mã (slug)', idIn), field('Thứ tự', ordIn)),
            el('div', { class: 'form-row-2' }, field('Tên gói', nameIn), field('Hình thức giá', ptSel)),
            el('div', { class: 'form-row-2' }, field('Giá hiển thị', priceIn), field('Nhãn nút CTA', ctaIn)),
            field('Mô tả định vị gói', descIn),
            field('Tóm tắt hiển thị trên thẻ (mỗi dòng 1 mục)', featIn),
            el('div', { class: 'form-row-2' }, field('Tính năng cốt lõi (mỗi dòng 1 mục)', coreIn), field('Tính năng mở rộng (mỗi dòng 1 mục)', extIn)),
            compareMatrix,
            el('div', { class: 'lead-btn-row' }, el('label', { class: 'checkbox-row' }, hotIn, 'Đánh dấu phổ biến'), el('label', { class: 'checkbox-row' }, pubIn, 'Hiển thị công khai')),
          ],
        });
      })
    )
  );
}

export function renderPosts(state, saveContent) {
  const box = $('#tab-posts');
  const items = state.D.posts || [];
  const cats = Array.from(new Set(items.map((p) => p.category).filter(Boolean)));
  const countEl = el('span', { class: 'field-hint' });
  const listWrap = el('div', { class: 'editor-list admin-item-list' });

  const qIn = el('input', { type: 'search', value: state.postSearch || '', placeholder: 'Tìm tiêu đề, slug bài viết…' });
  const cSel = el('select', {});
  cSel.append(new Option('Tất cả danh mục', '', false, !state.postCatFilter));
  cats.forEach((c) => cSel.append(new Option(c, c, false, state.postCatFilter === c)));

  const drawList = () => {
    const q = String(state.postSearch || '').trim().toLowerCase();
    const visible = items
      .map((x, idx) => ({ x, idx }))
      .filter(({ x }) => {
        if (state.postCatFilter && x.category !== state.postCatFilter) return false;
        if (!q) return true;
        return `${x.id} ${x.title} ${x.excerpt} ${x.category}`.toLowerCase().includes(q);
      });
    countEl.textContent = `${visible.length}/${items.length} bài viết`;

    const cards = visible.map(({ x, idx }, listIdx) => {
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

      return collapsibleCard({
        open: listIdx === 0 && visible.length <= 3,
        title: x.title || 'Bài viết',
        meta: `${x.category || ''} · ${x.date || ''}`,
        badges: [statusBadge(x.published ? 'Công khai' : 'Nháp')],
        actions: [
          x.id ? el('a', { class: 'btn btn-soft btn-sm', href: `/blog/${x.id}`, target: '_blank', rel: 'noopener noreferrer' }, 'Xem trang ↗') : null,
          el('button', {
            type: 'button',
            class: 'btn btn-primary btn-sm',
            onClick: async () => {
              const next = [...state.D.posts];
              next[idx] = {
                id: idIn.value.trim(),
                category: catIn.value.trim(),
                date: dateIn.value,
                title: titleIn.value.trim(),
                img: imgIn.value.trim(),
                excerpt: exIn.value.trim(),
                body: bodyIn.value.trim(),
                seoTitle: seoT.value.trim(),
                seoDescription: seoD.value.trim(),
                published: pubIn.checked,
              };
              if (await saveContent('posts', next)) renderPosts(state, saveContent);
            },
          }, 'Lưu bài viết'),
          confirmActionButton('Xóa', 'Xác nhận xóa', 'btn btn-danger btn-sm', async () => {
            if (await saveContent('posts', state.D.posts.filter((_, i) => i !== idx))) renderPosts(state, saveContent);
          }, `Bạn có chắc chắn muốn xóa bài viết "${x.title || 'này'}"?`),
        ],
        body: [
          el('div', { class: 'form-row-2' }, field('Slug', idIn), field('Danh mục', catIn)),
          el('div', { class: 'form-row-2' }, field('Ngày đăng', dateIn), field('Ảnh đại diện', imgIn)),
          field('Tiêu đề', titleIn),
          field('Tóm tắt', exIn),
          el(
            'div',
            { class: 'lead-btn-row' },
            el('button', { type: 'button', class: 'btn btn-outline btn-sm', onClick: () => { bodyIn.value += '\n## Tiêu đề mục\n'; } }, '+ Tiêu đề H2'),
            el('button', { type: 'button', class: 'btn btn-outline btn-sm', onClick: () => { bodyIn.value += '\n- Ý gạch đầu dòng'; } }, '+ Danh sách')
          ),
          field('Nội dung (hỗ trợ ## tiêu đề và - danh sách an toàn)', bodyIn),
          el('div', { class: 'form-row-2' }, field('SEO Title', seoT), field('SEO Description', seoD)),
          el('label', { class: 'checkbox-row' }, pubIn, 'Xuất bản công khai'),
        ],
      });
    });

    listWrap.replaceChildren(...(cards.length ? cards : [el('div', { class: 'empty-state', text: 'Không tìm thấy bài viết phù hợp bộ lọc.' })]));
  };

  qIn.addEventListener('input', () => {
    state.postSearch = qIn.value;
    drawList();
  });
  cSel.addEventListener('change', () => {
    state.postCatFilter = cSel.value;
    drawList();
  });

  const addBtn = el('button', {
    type: 'button',
    class: 'btn btn-primary btn-sm',
    onClick: () => {
      state.D.posts = [
        { id: `bai-${Date.now().toString(36)}`, category: 'Kiến thức website', title: 'Bài viết mới', date: new Date().toISOString().slice(0, 10), img: '', excerpt: '', body: '', seoTitle: '', seoDescription: '', published: false },
        ...items,
      ];
      renderPosts(state, saveContent);
    },
  }, '+ Thêm bài viết');

  drawList();
  box.replaceChildren(
    el(
      'div',
      { class: 'admin-section-bar' },
      el('div', { class: 'admin-section-heading' }, el('h2', { text: 'Quản lý Kiến thức (Blog)' }), el('span', { class: 'admin-count-badge', text: `${items.length} bài viết` })),
      addBtn
    ),
    el('div', { class: 'admin-toolbar' }, el('div', { class: 'admin-toolbar-group' }, qIn, cSel, countEl)),
    listWrap
  );
}
