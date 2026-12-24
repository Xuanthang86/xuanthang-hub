import { PROJECT_STATUSES } from '../shared.js';
import { $, confirmActionButton, el, field, statusBadge } from './dom.js';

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

export function renderProjects(state, saveContent) {
  const box = $('#tab-projects');
  const items = state.D.projects || [];
  const addBtn = el('button', { type: 'button', class: 'btn btn-primary btn-sm', onClick: () => {
    state.D.projects = [{ id: `du-an-${Date.now().toString(36)}`, group: 'Website bán hàng', status: 'Đang phát triển', title: 'Dự án mới', desc: '', detail: '', mods: [], arch: '', fit: '', repo: '', demo: '', img: '', imgNote: 'Ảnh minh họa', order: items.length + 1, pin: false, hidden: true }, ...items];
    renderProjects(state, saveContent);
  } }, '+ Thêm dự án');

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

    return el(
      'div',
      { class: 'editor-card' },
      el(
        'div',
        { class: 'editor-card-head' },
        el('div', { class: 'editor-card-title' },
          el('strong', { text: p.title }),
          statusBadge(p.status || 'Đang phát triển'),
          p.pin ? statusBadge('Nổi bật') : null,
          p.hidden ? statusBadge('Ẩn') : null
        ),
        el(
          'div',
          { class: 'lead-btn-row' },
          el('button', { type: 'button', class: 'btn btn-primary btn-sm', onClick: async () => {
            const next = [...state.D.projects];
            next[idx] = { id: idIn.value.trim(), group: grpIn.value.trim(), status: stSel.value, order: Number(ordIn.value) || 1, title: titleIn.value.trim(), desc: descIn.value.trim(), detail: detailIn.value.trim(), mods: modsIn.value.split('\n').map((x) => x.trim()).filter(Boolean), arch: archIn.value.trim(), fit: fitIn.value.trim(), demo: demoIn.value.trim(), repo: repoIn.value.trim(), img: imgIn.value.trim(), imgNote: imgNoteIn.value.trim(), pin: pinIn.checked, hidden: hidIn.checked };
            if (await saveContent('projects', next)) renderProjects(state, saveContent);
          } }, 'Lưu'),
          confirmActionButton('Xóa', 'Xác nhận xóa', 'btn btn-danger btn-sm', async () => {
            if (await saveContent('projects', state.D.projects.filter((_, i) => i !== idx))) renderProjects(state, saveContent);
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
        el('div', { class: 'form-row-2' }, field('Nền tảng / Kiến trúc', archIn), field('Đối tượng phù hợp', fitIn)),
        field('Tính năng nổi bật (mỗi dòng 1 mục)', modsIn),
        el('div', { class: 'form-row-2' }, field('Website trực tiếp (https://)', demoIn), field('Repo nội bộ (không hiển thị public)', repoIn)),
        el('div', { class: 'form-row-2' }, field('Ảnh đại diện', imgIn), field('Chú thích ảnh', imgNoteIn)),
        el('div', { class: 'lead-btn-row' }, el('label', { class: 'checkbox-row' }, pinIn, 'Đánh dấu nổi bật'), el('label', { class: 'checkbox-row' }, hidIn, 'Tạm ẩn'))
      )
    );
  });
  box.replaceChildren(el('div', { class: 'admin-toolbar' }, el('span', { class: 'muted', text: `${items.length} sản phẩm/dự án` }), addBtn), el('div', { class: 'editor-list' }, ...cards));
}

export function renderSolutions(state, saveContent) {
  const box = $('#tab-solutions');
  const items = state.D.solutions || [];
  const addBtn = el('button', { type: 'button', class: 'btn btn-primary btn-sm', onClick: () => {
    state.D.solutions = [...items, { id: `giai-phap-${Date.now().toString(36)}`, title: 'Giải pháp mới', summary: '', benefits: '', features: [], fit: '', scope: '', img: '', order: items.length + 1, published: true }];
    renderSolutions(state, saveContent);
  } }, '+ Thêm giải pháp');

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
        el('div', { class: 'editor-card-head' },
          el('div', { class: 'editor-card-title' }, el('strong', { text: s.title }), statusBadge(s.published !== false ? 'Công khai' : 'Ẩn')),
          el('div', { class: 'lead-btn-row' },
            el('button', { type: 'button', class: 'btn btn-primary btn-sm', onClick: async () => {
              const next = [...state.D.solutions];
              next[idx] = { id: idIn.value.trim(), title: titleIn.value.trim(), summary: sumIn.value.trim(), benefits: benIn.value.trim(), features: featIn.value.split('\n').map((f) => f.trim()).filter(Boolean), fit: fitIn.value.trim(), scope: scopeIn.value.trim(), img: imgIn.value.trim(), order: s.order || idx + 1, published: pubIn.checked };
              if (await saveContent('solutions', next)) renderSolutions(state, saveContent);
            } }, 'Lưu'),
            confirmActionButton('Xóa', 'Xác nhận xóa', 'btn btn-danger btn-sm', async () => {
              if (await saveContent('solutions', state.D.solutions.filter((_, i) => i !== idx))) renderSolutions(state, saveContent);
            })
          )
        ),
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

export function renderServices(state, saveContent) {
  const box = $('#tab-services');
  const items = state.D.services || [];
  const addBtn = el('button', { type: 'button', class: 'btn btn-primary btn-sm', onClick: () => {
    state.D.services = [...items, { id: `dich-vu-${Date.now().toString(36)}`, group: 'Website', title: 'Dịch vụ mới', desc: '', scope: '', published: true, order: items.length + 1 }];
    renderServices(state, saveContent);
  } }, '+ Thêm dịch vụ');

  box.replaceChildren(
    el('div', { class: 'admin-toolbar' }, el('span', { class: 'muted', text: `${items.length} dịch vụ` }), addBtn),
    el('div', { class: 'editor-list' }, ...items.map((s, idx) => {
      const grpIn = el('input', { value: s.group || '' });
      const titleIn = el('input', { value: s.title || '' });
      const descIn = el('input', { value: s.desc || '' });
      const scopeIn = el('input', { value: s.scope || '' });
      const pubIn = el('input', { type: 'checkbox', checked: s.published !== false });
      return el('div', { class: 'editor-card' },
        el('div', { class: 'editor-card-head' },
          el('div', { class: 'editor-card-title' }, el('strong', { text: `${s.group} · ${s.title}` }), statusBadge(s.published !== false ? 'Công khai' : 'Ẩn')),
          el('div', { class: 'lead-btn-row' },
            el('button', { type: 'button', class: 'btn btn-primary btn-sm', onClick: async () => {
              const next = [...state.D.services];
              next[idx] = { ...s, group: grpIn.value.trim(), title: titleIn.value.trim(), desc: descIn.value.trim(), scope: scopeIn.value.trim(), published: pubIn.checked };
              if (await saveContent('services', next)) renderServices(state, saveContent);
            } }, 'Lưu'),
            confirmActionButton('Xóa', 'Xác nhận xóa', 'btn btn-danger btn-sm', async () => {
              if (await saveContent('services', state.D.services.filter((_, i) => i !== idx))) renderServices(state, saveContent);
            })
          )
        ),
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

export function renderPlans(state, saveContent) {
  const box = $('#tab-plans');
  const items = state.D.plans || [];
  const addBtn = el('button', { type: 'button', class: 'btn btn-primary btn-sm', onClick: () => {
    state.D.plans = [...items, { id: `goi-${Date.now().toString(36)}`, name: 'Gói mới', desc: '', priceType: 'contact', price: 'Liên hệ báo giá', features: '', ctaLabel: 'Nhận báo giá', hot: false, published: true, order: items.length + 1 }];
    renderPlans(state, saveContent);
  } }, '+ Thêm gói');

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
        el('div', { class: 'editor-card-head' },
          el('div', { class: 'editor-card-title' }, el('strong', { text: x.name }), x.hot ? statusBadge('Phổ biến') : null, statusBadge(x.published !== false ? 'Công khai' : 'Ẩn')),
          el('div', { class: 'lead-btn-row' },
            el('button', { type: 'button', class: 'btn btn-primary btn-sm', onClick: async () => {
              const next = [...state.D.plans];
              next[idx] = { ...x, name: nameIn.value.trim(), desc: descIn.value.trim(), priceType: ptSel.value, price: priceIn.value.trim(), ctaLabel: ctaIn.value.trim(), features: featIn.value.trim(), hot: hotIn.checked, published: pubIn.checked };
              if (await saveContent('plans', next)) renderPlans(state, saveContent);
            } }, 'Lưu'),
            confirmActionButton('Xóa', 'Xác nhận xóa', 'btn btn-danger btn-sm', async () => {
              if (await saveContent('plans', state.D.plans.filter((_, i) => i !== idx))) renderPlans(state, saveContent);
            })
          )
        ),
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

export function renderPosts(state, saveContent) {
  const box = $('#tab-posts');
  const items = state.D.posts || [];
  const addBtn = el('button', { type: 'button', class: 'btn btn-primary btn-sm', onClick: () => {
    state.D.posts = [{ id: `bai-${Date.now().toString(36)}`, category: 'Kiến thức website', title: 'Bài viết mới', date: new Date().toISOString().slice(0, 10), img: '', excerpt: '', body: '', seoTitle: '', seoDescription: '', published: false }, ...items];
    renderPosts(state, saveContent);
  } }, '+ Thêm bài viết');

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
        el('div', { class: 'editor-card-head' },
          el('div', { class: 'editor-card-title' }, el('strong', { text: x.title }), statusBadge(x.published ? 'Công khai' : 'Nháp')),
          el('div', { class: 'lead-btn-row' },
            el('button', { type: 'button', class: 'btn btn-primary btn-sm', onClick: async () => {
              const next = [...state.D.posts];
              next[idx] = { id: idIn.value.trim(), category: catIn.value.trim(), date: dateIn.value, title: titleIn.value.trim(), img: imgIn.value.trim(), excerpt: exIn.value.trim(), body: bodyIn.value.trim(), seoTitle: seoT.value.trim(), seoDescription: seoD.value.trim(), published: pubIn.checked };
              if (await saveContent('posts', next)) renderPosts(state, saveContent);
            } }, 'Lưu'),
            confirmActionButton('Xóa', 'Xác nhận xóa', 'btn btn-danger btn-sm', async () => {
              if (await saveContent('posts', state.D.posts.filter((_, i) => i !== idx))) renderPosts(state, saveContent);
            })
          )
        ),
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
