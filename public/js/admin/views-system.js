import { ROLE_LABELS, USER_ROLES, apiFetch, loadSiteData } from '../shared.js';
import { $, confirmActionButton, el, field, statusBadge, toast } from './dom.js';

export function renderMedia(state, refreshMedia) {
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
        renderMedia(state, refreshMedia);
      } else toast(data.error || 'Không thêm được ảnh.', true);
    },
  },
    el('h2', { text: 'Thêm hình ảnh (URL HTTPS an toàn hoặc /assets/)' }),
    el('div', { class: 'form-row-2' }, field('URL hình ảnh', urlIn), field('Tên ảnh', nameIn)),
    el('div', { class: 'form-row-2' }, field('Danh mục', catIn), field('Alt text (SEO)', altIn)),
    el('button', { type: 'submit', class: 'btn btn-primary btn-sm', style: 'justify-self:start' }, 'Lưu vào thư viện')
  );

  const qIn = el('input', { type: 'search', value: state.mediaSearch, placeholder: 'Tìm ảnh theo tên hoặc URL…' });
  qIn.addEventListener('input', () => { state.mediaSearch = qIn.value; renderMedia(state, refreshMedia); });
  const q = state.mediaSearch.trim().toLowerCase();
  const list = state.mediaItems.filter((m) => !q || `${m.name} ${m.url} ${m.category}`.toLowerCase().includes(q));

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
                renderMedia(state, refreshMedia);
              } else toast(data.error || 'Không thể xóa ảnh đang sử dụng.', true);
            })
          )
        )
      );
    })
  );

  box.replaceChildren(addForm, el('div', { class: 'admin-toolbar' }, qIn), grid);
}

export function renderUsers(state, refreshUsersAndAudit) {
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
        renderUsers(state, refreshUsersAndAudit);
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
      el('tbody', {}, ...state.usersList.map((u) =>
        el('tr', {},
          el('td', {}, el('strong', { text: u.username }), el('div', { class: 'field-hint', text: u.display_name })),
          el('td', { text: ROLE_LABELS[u.role] || u.role }),
          el('td', {}, statusBadge(u.active ? 'Đang hoạt động' : 'Đã khóa')),
          el('td', {}, el('div', { class: 'lead-btn-row' },
            el('button', { type: 'button', class: 'btn btn-outline btn-sm', onClick: async () => {
              const res = await apiFetch('admin/users/revoke', { id: u.id });
              toast(res.ok ? 'Đã thu hồi toàn bộ phiên đăng nhập.' : 'Thao tác thất bại.', !res.ok);
            } }, 'Thu hồi phiên'),
            u.id !== state.currentUser?.id ? el('button', { type: 'button', class: 'btn btn-outline btn-sm', onClick: async () => {
              const res = await apiFetch('admin/users', { id: u.id, display_name: u.display_name, email: u.email, role: u.role, active: u.active ? 0 : 1 });
              if (res.ok) { toast('Đã cập nhật trạng thái tài khoản.'); await refreshUsersAndAudit(); renderUsers(state, refreshUsersAndAudit); }
            } }, u.active ? 'Khóa' : 'Mở khóa') : null
          ))
        )
      ))
    )
  );

  const auditTable = el('div', { class: 'editor-card' },
    el('h2', { text: 'Nhật ký thao tác (Audit Logs)' }),
    el('ul', { class: 'timeline-list' }, ...(state.auditLogs.length ? state.auditLogs.slice(0, 40).map((a) =>
      el('li', {}, el('strong', { text: a.username }), ` · ${a.action} · ${a.target} — `, el('span', { class: 'muted', text: `${a.detail} (${a.created})` }))
    ) : [el('li', { class: 'muted', text: 'Chưa có nhật ký.' })]))
  );

  box.replaceChildren(createForm, userTable, auditTable);
}

export function renderSettings(state, saveContent) {
  const box = $('#tab-settings');
  const s = state.D.settings || {};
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

  const pageInputs = Object.entries(state.D.pages || {}).map(([title, content]) => {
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

export function renderSystem(state, can) {
  const box = $('#tab-system');
  const h = state.healthInfo;
  const infoCard = el('div', { class: 'editor-card stack-form' },
    el('h2', { text: 'Trạng thái hệ thống' }),
    el('p', { text: `Lưu trữ: ${h?.database || 'Đang kiểm tra…'}` }),
    el('p', { class: 'muted tabular', text: h ? `Leads: ${h.counts.leads} · Tài khoản: ${h.counts.users} · Media: ${h.counts.media} · Nhật ký: ${h.counts.auditLogs} · Webhook: ${h.webhookConfigured ? 'Đã cấu hình' : 'Chưa cấu hình'}` : '' }),
    h?.storageMode === 'memory_preview'
      ? el('p', { class: 'form-feedback is-err', text: 'Lưu ý: Môi trường preview hiện dùng bộ nhớ RAM (reset khi khởi động lại), KHÔNG tương đương Production Cloudflare D1.' })
      : null,
    can('backup') ? el('a', { class: 'btn btn-soft btn-sm', style: 'justify-self:start', href: '/api/admin/backup', download: 'xuanthang-hub-backup.json' }, 'Tải bản sao lưu JSON') : null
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
              state.D = await loadSiteData();
              toast(`Đã khôi phục: ${(data.restoredKeys || []).join(', ')}`);
            } else toast(data.error || 'Khôi phục thất bại.', true);
          } catch { toast('JSON không hợp lệ.', true); }
        } }, 'Thực hiện khôi phục')
      )
    );
  }
  box.replaceChildren(...blocks);
}
