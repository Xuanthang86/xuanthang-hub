import { LEAD_STATUSES, apiFetch, loadSiteData } from './shared.js';

const $ = (s) => document.querySelector(s);
let D = null;
let leads = [];
let leadFilterStatus = '';
let leadSearch = '';
let activeTab = 'overview';
let authMode = 'login';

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

function toast(message, isError = false) {
  const node = $('#admin-toast');
  node.hidden = false;
  node.className = `form-feedback admin-toast ${isError ? 'is-err' : 'is-ok'}`;
  node.textContent = message;
}

function clearToast() {
  const node = $('#admin-toast');
  node.hidden = true;
  node.textContent = '';
}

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

function labeledField(labelText, inputNode, hintText = '') {
  return el(
    'div',
    { class: 'field' },
    el('label', { text: labelText }),
    inputNode,
    hintText ? el('span', { class: 'field-hint', text: hintText }) : null
  );
}

function renderOverview() {
  const box = $('#tab-overview');
  const newCount = leads.filter((l) => l.status === 'Mới').length;
  const closedCount = leads.filter((l) => l.status === 'Chốt').length;
  const activeProjects = (D.projects || []).filter((p) => !p.hidden).length;
  const publishedPosts = (D.posts || []).filter((p) => p.published).length;

  const stats = el(
    'div',
    { class: 'stats-row' },
    el('div', { class: 'stat-tile' }, el('span', { class: 'stat-label', text: 'Yêu cầu mới' }), el('span', { class: 'stat-value tabular', text: String(newCount) })),
    el('div', { class: 'stat-tile' }, el('span', { class: 'stat-label', text: 'Tổng yêu cầu' }), el('span', { class: 'stat-value tabular', text: String(leads.length) })),
    el('div', { class: 'stat-tile' }, el('span', { class: 'stat-label', text: 'Dự án đang hiển thị' }), el('span', { class: 'stat-value tabular', text: `${activeProjects}/${(D.projects || []).length}` })),
    el('div', { class: 'stat-tile' }, el('span', { class: 'stat-label', text: 'Bài viết đã đăng' }), el('span', { class: 'stat-value tabular', text: `${publishedPosts}/${(D.posts || []).length}` }))
  );

  const summary = el(
    'div',
    { class: 'editor-card' },
    el('h2', { text: 'Tác vụ nhanh' }),
    el('p', { class: 'muted', text: `Đã chốt ${closedCount} yêu cầu. Kiểm tra mô tả của từng dự án trước khi xuất bản để đảm bảo thông tin chính xác.` }),
    el(
      'div',
      { class: 'lead-btn-row' },
      el('button', { type: 'button', class: 'btn btn-primary btn-sm', onClick: () => switchTab('leads') }, 'Xem yêu cầu tư vấn'),
      el('button', { type: 'button', class: 'btn btn-outline btn-sm', onClick: () => switchTab('projects') }, 'Quản lý dự án'),
      el('button', { type: 'button', class: 'btn btn-outline btn-sm', onClick: () => switchTab('settings') }, 'Cập nhật liên hệ')
    )
  );

  box.replaceChildren(stats, summary);
}

function renderLeads() {
  const box = $('#tab-leads');
  const qInput = el('input', {
    type: 'search',
    placeholder: 'Tìm theo tên, liên hệ, mẫu…',
    value: leadSearch,
    'aria-label': 'Tìm yêu cầu',
  });
  qInput.addEventListener('input', () => {
    leadSearch = qInput.value;
    renderLeadRows(tbody);
  });

  const statusFilter = el('select', { 'aria-label': 'Lọc theo trạng thái' });
  statusFilter.append(new Option('Tất cả trạng thái', '', false, leadFilterStatus === ''));
  LEAD_STATUSES.forEach((s) =>
    statusFilter.append(new Option(s, s, false, leadFilterStatus === s))
  );
  statusFilter.addEventListener('change', () => {
    leadFilterStatus = statusFilter.value;
    renderLeadRows(tbody);
  });

  const toolbar = el(
    'div',
    { class: 'admin-toolbar' },
    el('div', { class: 'admin-toolbar-group' }, qInput, statusFilter),
    el('a', { class: 'btn btn-outline btn-sm', href: '/api/admin/csv', download: 'leads-xuanthang.csv' }, 'Xuất CSV')
  );

  const tbody = el('tbody');
  const table = el(
    'div',
    { class: 'table-wrap' },
    el(
      'table',
      { class: 'data-table' },
      el(
        'thead',
        {},
        el(
          'tr',
          {},
          el('th', { text: 'Khách hàng' }),
          el('th', { text: 'Mẫu / Nhu cầu' }),
          el('th', { text: 'Thời gian' }),
          el('th', { text: 'Xử lý' })
        )
      ),
      tbody
    )
  );

  renderLeadRows(tbody);
  box.replaceChildren(toolbar, table);
}

function renderLeadRows(tbody) {
  const q = leadSearch.trim().toLowerCase();
  const filtered = leads.filter((l) => {
    if (leadFilterStatus && l.status !== leadFilterStatus) return false;
    if (!q) return true;
    return `${l.name} ${l.contact} ${l.pick} ${l.note} ${l.memo}`
      .toLowerCase()
      .includes(q);
  });

  if (!filtered.length) {
    tbody.replaceChildren(
      el(
        'tr',
        {},
        el('td', { colspan: '4', class: 'muted', text: 'Chưa có yêu cầu tư vấn nào phù hợp.' })
      )
    );
    return;
  }

  tbody.replaceChildren(
    ...filtered.map((l) => {
      const sel = el('select', { 'aria-label': 'Trạng thái' });
      LEAD_STATUSES.forEach((s) => sel.append(new Option(s, s, false, s === l.status)));
      const memo = el('input', {
        type: 'text',
        value: l.memo || '',
        placeholder: 'Ghi chú nội bộ',
        maxlength: '1000',
      });
      const saveBtn = el(
        'button',
        {
          type: 'button',
          class: 'btn btn-primary btn-sm',
          onClick: async () => {
            const res = await apiFetch('admin/lead', {
              id: l.id,
              status: sel.value,
              memo: memo.value,
            });
            const data = await res.json().catch(() => ({}));
            if (res.ok) {
              l.status = sel.value;
              l.memo = memo.value;
              toast(`Đã cập nhật yêu cầu #${l.id}.`);
              renderOverview();
            } else {
              toast(data.error || 'Không thể cập nhật.', true);
            }
          },
        },
        'Lưu'
      );

      let armedDelete = false;
      const delBtn = el(
        'button',
        {
          type: 'button',
          class: 'btn btn-danger btn-sm',
          onClick: async () => {
            if (!armedDelete) {
              armedDelete = true;
              delBtn.textContent = 'Xác nhận xóa';
              setTimeout(() => {
                if (armedDelete) {
                  armedDelete = false;
                  delBtn.textContent = 'Xóa';
                }
              }, 4000);
              return;
            }
            const res = await apiFetch('admin/lead/delete', { id: l.id });
            if (res.ok) {
              leads = leads.filter((item) => item.id !== l.id);
              toast(`Đã xóa yêu cầu #${l.id}.`);
              renderLeadRows(tbody);
              renderOverview();
            } else {
              toast('Không thể xóa yêu cầu.', true);
            }
          },
        },
        'Xóa'
      );

      return el(
        'tr',
        {},
        el('td', {}, el('strong', { text: l.name }), el('div', { class: 'muted', text: l.contact })),
        el('td', {}, el('div', { text: l.pick || 'Tư vấn chung' }), l.note ? el('div', { class: 'muted preserve-lines', text: l.note }) : null),
        el('td', { class: 'tabular muted', text: l.created || '' }),
        el(
          'td',
          {},
          el('div', { class: 'lead-controls' }, sel, memo, el('div', { class: 'lead-btn-row' }, saveBtn, delBtn))
        )
      );
    })
  );
}

function renderProjects() {
  const box = $('#tab-projects');
  const items = D.projects || [];

  const addBtn = el(
    'button',
    {
      type: 'button',
      class: 'btn btn-primary btn-sm',
      onClick: () => {
        const nextId = `du-an-${Date.now().toString(36)}`;
        D.projects = [
          {
            id: nextId,
            group: 'Bán hàng',
            title: 'Dự án mới',
            desc: '',
            mods: [],
            arch: '',
            fit: '',
            repo: '',
            demo: '',
            img: '',
            imgNote: '',
            pin: false,
            hidden: true,
          },
          ...items,
        ];
        renderProjects();
      },
    },
    'Thêm dự án'
  );

  const list = el(
    'div',
    { class: 'editor-list' },
    ...items.map((p, idx) => {
      const idIn = el('input', { value: p.id || '' });
      const groupIn = el('input', { value: p.group || '' });
      const titleIn = el('input', { value: p.title || '' });
      const descIn = el('textarea', {});
      descIn.value = p.desc || '';
      const modsIn = el('textarea', {});
      modsIn.value = (p.mods || []).join('\n');
      const archIn = el('input', { value: p.arch || '' });
      const fitIn = el('input', { value: p.fit || '' });
      const demoIn = el('input', { value: p.demo || '', placeholder: 'https://...' });
      const repoIn = el('input', { value: p.repo || '', placeholder: 'https://github.com/...' });
      const imgIn = el('input', { value: p.img || '', placeholder: '/assets/tflora.jpg hoặc https://...' });
      const imgNoteIn = el('input', { value: p.imgNote || '', placeholder: 'Ví dụ: Ảnh minh họa' });
      const pinIn = el('input', { type: 'checkbox', checked: Boolean(p.pin) });
      const hiddenIn = el('input', { type: 'checkbox', checked: Boolean(p.hidden) });

      let armedDelete = false;
      const delBtn = el(
        'button',
        {
          type: 'button',
          class: 'btn btn-danger btn-sm',
          onClick: async () => {
            if (!armedDelete) {
              armedDelete = true;
              delBtn.textContent = 'Xác nhận xóa';
              return;
            }
            const next = D.projects.filter((_, i) => i !== idx);
            if (await saveContent('projects', next)) {
              renderProjects();
              renderOverview();
            }
          },
        },
        'Xóa'
      );

      const saveBtn = el(
        'button',
        {
          type: 'button',
          class: 'btn btn-primary btn-sm',
          onClick: async () => {
            const next = [...D.projects];
            next[idx] = {
              id: idIn.value.trim(),
              group: groupIn.value.trim(),
              title: titleIn.value.trim(),
              desc: descIn.value.trim(),
              mods: modsIn.value
                .split('\n')
                .map((m) => m.trim())
                .filter(Boolean),
              arch: archIn.value.trim(),
              fit: fitIn.value.trim(),
              demo: demoIn.value.trim(),
              repo: repoIn.value.trim(),
              img: imgIn.value.trim(),
              imgNote: imgNoteIn.value.trim(),
              pin: pinIn.checked,
              hidden: hiddenIn.checked,
            };
            if (await saveContent('projects', next)) {
              renderProjects();
              renderOverview();
            }
          },
        },
        'Lưu dự án'
      );

      return el(
        'div',
        { class: 'editor-card' },
        el(
          'div',
          { class: 'editor-card-head' },
          el('strong', { text: `${p.title}${p.hidden ? ' (Đang ẩn)' : ''}${p.pin ? ' · Nổi bật' : ''}` }),
          el('div', { class: 'editor-card-actions' }, saveBtn, delBtn)
        ),
        el(
          'div',
          { class: 'stack-form' },
          el('div', { class: 'form-row-2' }, labeledField('Mã (URL slug)', idIn), labeledField('Nhóm', groupIn)),
          labeledField('Tiêu đề', titleIn),
          labeledField('Mô tả ngắn', descIn),
          el('div', { class: 'form-row-2' }, labeledField('Kiến trúc', archIn), labeledField('Phù hợp với', fitIn)),
          labeledField('Danh sách module (mỗi dòng 1 mục)', modsIn),
          el('div', { class: 'form-row-2' }, labeledField('Link demo (https://)', demoIn), labeledField('Link GitHub (https://)', repoIn)),
          el('div', { class: 'form-row-2' }, labeledField('Ảnh preview', imgIn), labeledField('Chú thích ảnh', imgNoteIn)),
          el(
            'div',
            { class: 'lead-btn-row' },
            el('label', { class: 'checkbox-row' }, pinIn, 'Ghim nổi bật'),
            el('label', { class: 'checkbox-row' }, hiddenIn, 'Tạm ẩn khỏi trang chủ')
          )
        )
      );
    })
  );

  box.replaceChildren(
    el('div', { class: 'admin-toolbar' }, el('span', { class: 'muted', text: `Tổng cộng ${items.length} dự án` }), addBtn),
    list
  );
}

function renderPlans() {
  const box = $('#tab-plans');
  const items = D.plans || [];

  const addBtn = el(
    'button',
    {
      type: 'button',
      class: 'btn btn-primary btn-sm',
      onClick: () => {
        D.plans = [...items, { name: 'Gói mới', price: 'Liên hệ', features: '', hot: false }];
        renderPlans();
      },
    },
    'Thêm gói'
  );

  const list = el(
    'div',
    { class: 'editor-list' },
    ...items.map((x, idx) => {
      const nameIn = el('input', { value: x.name || '' });
      const priceIn = el('input', { value: x.price || '' });
      const featIn = el('textarea', {});
      featIn.value = x.features || '';
      const hotIn = el('input', { type: 'checkbox', checked: Boolean(x.hot) });

      const saveBtn = el(
        'button',
        {
          type: 'button',
          class: 'btn btn-primary btn-sm',
          onClick: async () => {
            const next = [...D.plans];
            next[idx] = {
              name: nameIn.value.trim(),
              price: priceIn.value.trim(),
              features: featIn.value.trim(),
              hot: hotIn.checked,
            };
            if (await saveContent('plans', next)) renderPlans();
          },
        },
        'Lưu gói'
      );

      let armedDelete = false;
      const delBtn = el(
        'button',
        {
          type: 'button',
          class: 'btn btn-danger btn-sm',
          onClick: async () => {
            if (!armedDelete) {
              armedDelete = true;
              delBtn.textContent = 'Xác nhận xóa';
              return;
            }
            const next = D.plans.filter((_, i) => i !== idx);
            if (await saveContent('plans', next)) renderPlans();
          },
        },
        'Xóa'
      );

      return el(
        'div',
        { class: 'editor-card' },
        el(
          'div',
          { class: 'editor-card-head' },
          el('strong', { text: `${x.name}${x.hot ? ' · Phổ biến' : ''}` }),
          el('div', { class: 'editor-card-actions' }, saveBtn, delBtn)
        ),
        el(
          'div',
          { class: 'stack-form' },
          el('div', { class: 'form-row-2' }, labeledField('Tên gói', nameIn), labeledField('Giá hiển thị', priceIn)),
          labeledField('Mô tả quyền lợi', featIn),
          el('label', { class: 'checkbox-row' }, hotIn, 'Đánh dấu phổ biến')
        )
      );
    })
  );

  box.replaceChildren(
    el('div', { class: 'admin-toolbar' }, el('span', { class: 'muted', text: `Tổng cộng ${items.length} gói` }), addBtn),
    list
  );
}

function renderPosts() {
  const box = $('#tab-posts');
  const items = D.posts || [];

  const addBtn = el(
    'button',
    {
      type: 'button',
      class: 'btn btn-primary btn-sm',
      onClick: () => {
        D.posts = [
          {
            id: `bai-${Date.now().toString(36)}`,
            title: 'Bài hướng dẫn mới',
            date: new Date().toISOString().slice(0, 10),
            excerpt: '',
            body: '',
            published: false,
          },
          ...items,
        ];
        renderPosts();
      },
    },
    'Thêm bài viết'
  );

  const list = el(
    'div',
    { class: 'editor-list' },
    ...items.map((x, idx) => {
      const idIn = el('input', { value: x.id || '' });
      const dateIn = el('input', { type: 'date', value: x.date || '' });
      const titleIn = el('input', { value: x.title || '' });
      const excerptIn = el('input', { value: x.excerpt || '' });
      const bodyIn = el('textarea', { rows: '5' });
      bodyIn.value = x.body || '';
      const pubIn = el('input', { type: 'checkbox', checked: Boolean(x.published) });

      const saveBtn = el(
        'button',
        {
          type: 'button',
          class: 'btn btn-primary btn-sm',
          onClick: async () => {
            const next = [...D.posts];
            next[idx] = {
              id: idIn.value.trim(),
              date: dateIn.value,
              title: titleIn.value.trim(),
              excerpt: excerptIn.value.trim(),
              body: bodyIn.value.trim(),
              published: pubIn.checked,
            };
            if (await saveContent('posts', next)) {
              renderPosts();
              renderOverview();
            }
          },
        },
        'Lưu bài'
      );

      let armedDelete = false;
      const delBtn = el(
        'button',
        {
          type: 'button',
          class: 'btn btn-danger btn-sm',
          onClick: async () => {
            if (!armedDelete) {
              armedDelete = true;
              delBtn.textContent = 'Xác nhận xóa';
              return;
            }
            const next = D.posts.filter((_, i) => i !== idx);
            if (await saveContent('posts', next)) {
              renderPosts();
              renderOverview();
            }
          },
        },
        'Xóa'
      );

      return el(
        'div',
        { class: 'editor-card' },
        el(
          'div',
          { class: 'editor-card-head' },
          el('strong', { text: `${x.title}${x.published ? '' : ' (Nháp)'}` }),
          el('div', { class: 'editor-card-actions' }, saveBtn, delBtn)
        ),
        el(
          'div',
          { class: 'stack-form' },
          el('div', { class: 'form-row-2' }, labeledField('Mã bài', idIn), labeledField('Ngày đăng', dateIn)),
          labeledField('Tiêu đề', titleIn),
          labeledField('Tóm tắt', excerptIn),
          labeledField('Nội dung', bodyIn),
          el('label', { class: 'checkbox-row' }, pubIn, 'Xuất bản công khai')
        )
      );
    })
  );

  box.replaceChildren(
    el('div', { class: 'admin-toolbar' }, el('span', { class: 'muted', text: `Tổng cộng ${items.length} bài viết` }), addBtn),
    list
  );
}

function renderSettings() {
  const box = $('#tab-settings');
  const s = D.settings || {};
  const nameIn = el('input', { value: s.name || '' });
  const taglineIn = el('input', { value: s.tagline || '' });
  const zaloIn = el('input', { value: s.zalo || '', placeholder: 'Số điện thoại Zalo' });
  const emailIn = el('input', { type: 'email', value: s.email || '', placeholder: 'contact@xuanthang.io.vn' });
  const domainIn = el('input', { value: s.domain || 'https://xuanthang.io.vn' });

  const form = el(
    'form',
    {
      class: 'editor-card stack-form',
      onSubmit: async (e) => {
        e.preventDefault();
        await saveContent('settings', {
          name: nameIn.value.trim(),
          tagline: taglineIn.value.trim(),
          zalo: zaloIn.value.trim(),
          email: emailIn.value.trim(),
          domain: domainIn.value.trim(),
        });
      },
    },
    el('h2', { text: 'Thông tin website' }),
    el('div', { class: 'form-row-2' }, labeledField('Tên thương hiệu', nameIn), labeledField('Tên miền chính', domainIn)),
    labeledField('Mô tả ngắn trang chủ', taglineIn),
    el('div', { class: 'form-row-2' }, labeledField('Số Zalo', zaloIn), labeledField('Email liên hệ', emailIn)),
    el('div', {}, el('button', { type: 'submit', class: 'btn btn-primary btn-sm' }, 'Lưu cài đặt'))
  );

  const rawKey = el('select', {});
  ['projects', 'plans', 'posts', 'pages', 'settings'].forEach((k) =>
    rawKey.append(new Option(k, k))
  );
  const rawArea = el('textarea', { class: 'code-area' });
  rawArea.value = JSON.stringify(D[rawKey.value], null, 2);
  rawKey.addEventListener('change', () => {
    rawArea.value = JSON.stringify(D[rawKey.value], null, 2);
  });

  const rawCard = el(
    'details',
    { class: 'editor-card' },
    el('summary', { style: 'cursor:pointer;font-weight:600', text: 'Chỉnh sửa JSON nâng cao (sao lưu / nhập nhanh)' }),
    el(
      'div',
      { class: 'stack-form', style: 'margin-top:16px' },
      labeledField('Mục dữ liệu', rawKey),
      rawArea,
      el(
        'div',
        {},
        el(
          'button',
          {
            type: 'button',
            class: 'btn btn-outline btn-sm',
            onClick: async () => {
              try {
                const parsed = JSON.parse(rawArea.value);
                if (await saveContent(rawKey.value, parsed)) {
                  renderAllTabs();
                }
              } catch {
                toast('JSON sai cú pháp.', true);
              }
            },
          },
          'Lưu JSON'
        )
      )
    )
  );

  box.replaceChildren(el('div', { class: 'editor-list' }, form, rawCard));
}

function renderLegal() {
  const box = $('#tab-legal');
  const pages = { ...(D.pages || {}) };
  const inputs = [];

  const list = el(
    'div',
    { class: 'editor-list' },
    ...Object.entries(pages).map(([title, content]) => {
      const area = el('textarea', { rows: '5' });
      area.value = content || '';
      inputs.push([title, area]);
      return el('div', { class: 'editor-card' }, labeledField(title, area));
    })
  );

  const saveBtn = el(
    'button',
    {
      type: 'button',
      class: 'btn btn-primary btn-sm',
      onClick: async () => {
        const next = {};
        for (const [title, area] of inputs) next[title] = area.value.trim();
        await saveContent('pages', next);
      },
    },
    'Lưu trang pháp lý'
  );

  box.replaceChildren(
    el('div', { class: 'admin-toolbar' }, el('span', { class: 'muted', text: 'Cập nhật điều khoản, bảo mật và bàn giao' }), saveBtn),
    list
  );
}

function renderAllTabs() {
  renderOverview();
  renderLeads();
  renderProjects();
  renderPlans();
  renderPosts();
  renderSettings();
  renderLegal();
}

function switchTab(name) {
  activeTab = name;
  clearToast();
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    const active = btn.getAttribute('data-tab') === name;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-selected', String(active));
  });
  document.querySelectorAll('.tab-panel').forEach((panel) => {
    panel.hidden = panel.id !== `tab-${name}`;
  });
}

function showAuthScreen(mode) {
  authMode = mode;
  $('#auth-view').hidden = false;
  $('#panel').hidden = true;
  $('#logout-btn').hidden = true;
  const pw2Wrap = $('#auth-pw2-wrap');
  const pw2 = $('#auth-pw2');
  const pw = $('#auth-pw');

  if (mode === 'setup') {
    $('#auth-title').textContent = 'Thiết lập mật khẩu quản trị';
    $('#auth-desc').textContent =
      'Lần chạy đầu tiên chưa cấu hình secret môi trường. Hãy đặt mật khẩu quản trị (ít nhất 10 ký tự). Trước khi triển khai chính thức trên Cloudflare, hãy cấu hình ADMIN_SALT, ADMIN_HASH và SESSION_SECRET.';
    $('#auth-submit').textContent = 'Tạo mật khẩu quản trị';
    pw.setAttribute('autocomplete', 'new-password');
    pw2Wrap.hidden = false;
    pw2.required = true;
  } else {
    $('#auth-title').textContent = 'Đăng nhập quản trị';
    $('#auth-desc').textContent = 'Nhập mật khẩu quản trị để quản lý nội dung và yêu cầu tư vấn.';
    $('#auth-submit').textContent = 'Đăng nhập';
    pw.setAttribute('autocomplete', 'current-password');
    pw2Wrap.hidden = true;
    pw2.required = false;
  }
}

async function enterPanel(mode) {
  const [leadsRes, siteData] = await Promise.all([
    apiFetch('admin/leads'),
    loadSiteData(),
  ]);
  if (!leadsRes.ok) {
    showAuthScreen('login');
    return;
  }
  leads = await leadsRes.json();
  D = siteData;

  $('#auth-view').hidden = true;
  $('#panel').hidden = false;
  $('#logout-btn').hidden = false;
  $('#auth-mode-note').textContent =
    mode === 'env'
      ? 'Xác thực qua biến môi trường Cloudflare/server.'
      : 'Đang dùng mật khẩu khởi tạo lưu trên server. Nên cấu hình ADMIN_SALT, ADMIN_HASH, SESSION_SECRET trước khi đưa lên production.';

  renderAllTabs();
  switchTab(activeTab);
}

async function boot() {
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.getAttribute('data-tab')));
  });

  $('#logout-btn').addEventListener('click', async () => {
    await apiFetch('logout', {});
    $('#auth-pw').value = '';
    $('#auth-pw2').value = '';
    $('#auth-msg').textContent = '';
    showAuthScreen('login');
  });

  $('#auth-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const msg = $('#auth-msg');
    const pw = $('#auth-pw').value;
    const pw2 = $('#auth-pw2').value;
    msg.className = 'form-feedback';
    msg.textContent = '';

    if (authMode === 'setup') {
      if (pw.length < 10) {
        msg.className = 'form-feedback is-err';
        msg.textContent = 'Mật khẩu cần ít nhất 10 ký tự.';
        return;
      }
      if (pw !== pw2) {
        msg.className = 'form-feedback is-err';
        msg.textContent = 'Mật khẩu xác nhận không khớp.';
        return;
      }
    }

    const res = await apiFetch(authMode === 'setup' ? 'setup' : 'login', { password: pw });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      msg.className = 'form-feedback is-err';
      msg.textContent = data.error || 'Không thể xác thực.';
      return;
    }
    const statusRes = await apiFetch('auth-status');
    const status = await statusRes.json().catch(() => ({ mode: 'claimed' }));
    await enterPanel(status.mode);
  });

  try {
    const res = await apiFetch('auth-status');
    const status = await res.json();
    if (status.authenticated) {
      await enterPanel(status.mode);
    } else {
      showAuthScreen(status.mode === 'setup' ? 'setup' : 'login');
    }
  } catch {
    showAuthScreen('login');
    $('#auth-msg').className = 'form-feedback is-err';
    $('#auth-msg').textContent = 'Không thể kết nối máy chủ.';
  }
}

boot();
