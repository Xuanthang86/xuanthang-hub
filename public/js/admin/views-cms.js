import { PLAN_COMPARE_ROWS, PLAN_COMPARE_VALUES, PROJECT_STATUSES } from '../shared.js';
import { $, confirmActionButton, el, field, statusBadge } from './dom.js';

function collapsibleCard({ open = false, title, meta = '', badges = [], actions = [], body = [] }) {
  return el(
    'details',
    { class: 'admin-card-details', open: open ? true : undefined },
    el(
      'summary',
      {},
      el(
        'div',
        { class: 'admin-card-summary-left' },
        el('strong', { text: title }),
        ...badges.filter(Boolean),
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

  const secList = el('div', { class: 'editor-list' });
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
      el('button', { type: 'submit', class: 'btn btn-primary btn-sm', style: 'justify-self:start' }, 'Lưu trang chủ')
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
        }),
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
    el('div', { class: 'admin-toolbar' }, el('span', { class: 'muted', text: `${items.length} dự án tham khảo (trang chủ giới hạn tối đa theo cấu hình Hero)` }), addBtn),
    el('div', { class: 'editor-list' }, ...cards)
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
    el('div', { class: 'admin-toolbar' }, el('span', { class: 'muted', text: `${items.length} nhóm giải pháp theo nhu cầu kinh doanh` }), addBtn),
    el(
      'div',
      { class: 'editor-list' },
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
          meta: `/solutions/${s.id || ''} · Thứ tự ${s.order ?? idx + 1}`,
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
            }),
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
  const listWrap = el('div', { class: 'editor-list' });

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
        meta: `${s.group || ''} · /services/${s.id || ''}`,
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
          }),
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
    el('div', { class: 'admin-toolbar' }, el('div', { class: 'admin-toolbar-group' }, qIn, gSel, countEl), addBtn),
    listWrap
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
      renderPlans(state, saveContent);
    },
  }, '+ Thêm gói');

  box.replaceChildren(
    el('div', { class: 'admin-toolbar' }, el('span', { class: 'muted', text: `${items.length} gói dịch vụ & ma trận so sánh 16 hạng mục` }), addBtn),
    el(
      'div',
      { class: 'editor-list' },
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
          open: idx === 0,
          title: x.name || 'Gói dịch vụ',
          meta: `${x.price || 'Liên hệ báo giá'} · /plans`,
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
            }),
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
  const listWrap = el('div', { class: 'editor-list' });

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
          }),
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
    el('div', { class: 'admin-toolbar' }, el('div', { class: 'admin-toolbar-group' }, qIn, cSel, countEl), addBtn),
    listWrap
  );
}
