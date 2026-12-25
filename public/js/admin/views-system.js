import { DEFAULT_BRAND, MAX_LOGO_DATA_URI_LEN, ROLE_LABELS, ROLE_RANKS, USER_ROLES, apiFetch, getContrastRatio, isValidHexColor, loadSiteData, safeHref } from '../shared.js?v=20261225p';
import { $, confirmActionButton, confirmModal, el, field, makePasswordField, openAdminModal, statusBadge, toast } from './dom.js?v=20261225k';

export function renderMedia(state, refreshMedia) {
  const box = $('#tab-media');
  const urlIn = el('input', { placeholder: 'https://... hoặc /assets/ten-anh.jpg', required: true });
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
    el('p', { class: 'field-hint', style: 'margin:-6px 0 2px' }, 'Các trường có dấu ', el('span', { class: 'req-mark', 'aria-hidden': 'true', text: '*' }), ' là bắt buộc.'),
    el('div', { class: 'form-row-2' }, field('URL hình ảnh', urlIn, '', true), field('Tên ảnh', nameIn)),
    el('div', { class: 'form-row-2' }, field('Danh mục', catIn), field('Alt text (SEO)', altIn)),
    el('div', { class: 'admin-form-actions' }, el('button', { type: 'submit', class: 'btn btn-primary btn-sm' }, 'Lưu vào thư viện'))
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
            }, `Bạn có chắc chắn muốn xóa ảnh "${m.name || m.url}" khỏi thư viện?`)
          )
        )
      );
    })
  );

  box.replaceChildren(addForm, el('div', { class: 'admin-toolbar' }, qIn), grid);
}

function openResetPasswordModal(userObj, refreshUsersAndAudit, state) {
  const newPwIn = el('input', { type: 'password', autocomplete: 'new-password', placeholder: 'Tối thiểu 10 ký tự', required: true });
  const confirmPwIn = el('input', { type: 'password', autocomplete: 'new-password', placeholder: 'Nhập lại mật khẩu mới', required: true });
  const feedbackEl = el('p', { class: 'form-feedback', role: 'status', 'aria-live': 'polite', hidden: true });
  const submitBtn = el('button', { type: 'submit', class: 'btn btn-primary btn-sm' }, 'Cập nhật mật khẩu');
  let modalRef = null;

  const setMsg = (msg, isErr = false) => {
    feedbackEl.hidden = !msg;
    feedbackEl.textContent = msg;
    feedbackEl.className = `form-feedback${msg ? (isErr ? ' is-err' : ' is-ok') : ''}`;
  };

  const form = el(
    'form',
    {
      class: 'stack-form',
      onSubmit: async (e) => {
        e.preventDefault();
        setMsg('');
        const np = newPwIn.value;
        const cp = confirmPwIn.value;
        if (np.length < 10) { setMsg('Mật khẩu mới cần ít nhất 10 ký tự.', true); return; }
        if (np !== cp) { setMsg('Mật khẩu xác nhận không khớp.', true); return; }
        submitBtn.disabled = true;
        submitBtn.textContent = 'Đang lưu...';
        try {
          const res = await apiFetch('admin/users', {
            id: userObj.id,
            display_name: userObj.display_name,
            email: userObj.email,
            role: userObj.role,
            active: userObj.active ? 1 : 0,
            password: np,
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok) { setMsg(data.error || 'Không thể đổi mật khẩu.', true); return; }
          toast(`Đã đổi mật khẩu cho tài khoản "${userObj.username}".`);
          modalRef?.close();
          await refreshUsersAndAudit();
          renderUsers(state, refreshUsersAndAudit);
        } catch {
          setMsg('Không thể kết nối máy chủ.', true);
        } finally {
          submitBtn.disabled = false;
          submitBtn.textContent = 'Cập nhật mật khẩu';
        }
      },
    },
    el('p', { class: 'muted', style: 'margin:0', text: `Đặt lại mật khẩu cho "${userObj.username}". Sau khi đổi, các phiên đăng nhập cũ của tài khoản này sẽ bị đăng xuất.` }),
    field('Mật khẩu mới', makePasswordField(newPwIn, 'Hiện mật khẩu mới'), '', true),
    field('Xác nhận mật khẩu mới', makePasswordField(confirmPwIn, 'Hiện mật khẩu xác nhận'), '', true),
    feedbackEl,
    el(
      'div',
      { class: 'admin-modal-actions' },
      el('button', { type: 'button', class: 'btn btn-outline btn-sm', onClick: () => modalRef?.close() }, 'Hủy'),
      submitBtn
    )
  );

  modalRef = openAdminModal({
    title: `Đổi mật khẩu — ${userObj.username}`,
    maxWidth: '460px',
    bodyNodes: [form],
  });
}

export function renderUsers(state, refreshUsersAndAudit) {
  const box = $('#tab-users');
  const actorRank = (state.currentUser?.isPrimarySuperAdmin || state.currentUser?.source === 'env')
    ? 4
    : (ROLE_RANKS[state.currentUser?.role] || 0);
  const allowedCreateRoles = USER_ROLES.filter((r) => (ROLE_RANKS[r] || 0) <= actorRank);

  const uIn = el('input', { placeholder: 'Nhập tên đăng nhập', maxlength: '60', autocomplete: 'off', required: true });
  const dIn = el('input', { placeholder: 'Nhập tên hiển thị', maxlength: '80' });
  const eIn = el('input', { type: 'text', inputmode: 'email', placeholder: 'Để trống sẽ đồng bộ theo tên đăng nhập', maxlength: '160' });
  const rSel = el('select', {});
  allowedCreateRoles.forEach((r) => rSel.append(new Option(ROLE_LABELS[r], r)));
  const pIn = el('input', { type: 'password', placeholder: 'Tối thiểu 10 ký tự', autocomplete: 'new-password', required: true });

  const createForm = el('form', {
    class: 'editor-card stack-form',
    style: 'margin-bottom:20px',
    onSubmit: async (e) => {
      e.preventDefault();
      const uname = uIn.value.trim().toLowerCase();
      const res = await apiFetch('admin/users', { username: uname, display_name: dIn.value.trim(), email: eIn.value.trim() || uname, role: rSel.value, password: pIn.value });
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
    el('p', { class: 'field-hint', style: 'margin:-6px 0 2px' }, 'Các trường có dấu ', el('span', { class: 'req-mark', 'aria-hidden': 'true', text: '*' }), ' là bắt buộc.'),
    el('div', { class: 'form-row-2' }, field('Tên đăng nhập', uIn, '', true), field('Tên hiển thị', dIn)),
    el('div', { class: 'form-row-2' }, field('Vai trò', rSel, '', true), field('Email', eIn)),
    el(
      'div',
      { class: 'form-inline-submit' },
      field('Mật khẩu ban đầu', makePasswordField(pIn, 'Hiện mật khẩu ban đầu'), '', true),
      el('button', { type: 'submit', class: 'btn btn-primary btn-sm form-inline-submit-btn' }, 'Tạo tài khoản')
    )
  );

  const userTable = el('div', { class: 'table-wrap', style: 'margin-bottom:20px' },
    el('table', { class: 'data-table' },
      el('thead', {}, el('tr', {}, el('th', { text: 'Tài khoản' }), el('th', { text: 'Vai trò' }), el('th', { text: 'Trạng thái' }), el('th', { text: 'Thao tác' }))),
      el('tbody', {}, ...state.usersList.map((u) => {
        const isProtected = Boolean(u.isPrimarySuperAdmin);
        const isSelf = u.id === state.currentUser?.id;
        const targetRank = isProtected ? 4 : (ROLE_RANKS[u.role] || 0);
        const canManage = !isProtected && targetRank <= actorRank;

        let actionsNode;
        if (isProtected) {
          actionsNode = el('span', { class: 'field-hint', text: 'Toàn quyền' });
        } else if (!canManage) {
          actionsNode = el('span', { class: 'field-hint', text: 'Cấp cao hơn' });
        } else {
          actionsNode = el('div', { class: 'lead-btn-row' },
            el('button', {
              type: 'button',
              class: 'btn btn-soft btn-sm',
              onClick: () => openResetPasswordModal(u, refreshUsersAndAudit, state),
            }, 'Đổi mật khẩu'),
            el('button', {
              type: 'button',
              class: 'btn btn-outline btn-sm',
              onClick: async () => {
                const res = await apiFetch('admin/users/revoke', { id: u.id });
                const data = await res.json().catch(() => ({}));
                toast(res.ok ? 'Đã thu hồi toàn bộ phiên đăng nhập.' : (data.error || 'Thao tác thất bại.'), !res.ok);
              },
            }, 'Thu hồi phiên'),
            !isSelf
              ? el('button', {
                  type: 'button',
                  class: `btn ${u.active ? 'btn-danger' : 'btn-outline'} btn-sm`,
                  onClick: async () => {
                    if (u.active) {
                      const ok = await confirmModal({
                        title: 'Tắt hoạt động tài khoản',
                        message: `Bạn có chắc chắn muốn tắt hoạt động tài khoản "${u.username}"? Người dùng này sẽ không thể đăng nhập cho đến khi được bật lại.`,
                        confirmLabel: 'Tắt hoạt động',
                        cancelLabel: 'Hủy',
                        danger: true,
                      });
                      if (!ok) return;
                    }
                    const res = await apiFetch('admin/users', { id: u.id, display_name: u.display_name, email: u.email, role: u.role, active: u.active ? 0 : 1 });
                    const data = await res.json().catch(() => ({}));
                    if (res.ok) {
                      toast(u.active ? 'Đã tắt hoạt động tài khoản.' : 'Đã bật lại tài khoản.');
                      await refreshUsersAndAudit();
                      renderUsers(state, refreshUsersAndAudit);
                    } else toast(data.error || 'Không thể cập nhật trạng thái.', true);
                  },
                }, u.active ? 'Tắt hoạt động' : 'Bật hoạt động')
              : null
          );
        }

        return el('tr', {},
          el('td', {},
            el('div', { class: 'lead-btn-row' }, el('strong', { text: u.username })),
            el('div', { class: 'field-hint', text: u.display_name || u.email || '' })
          ),
          el('td', { text: ROLE_LABELS[u.role] || u.role }),
          el('td', {}, statusBadge(u.active ? 'Đang hoạt động' : 'Đã khóa')),
          el('td', {}, actionsNode)
        );
      }))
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

  const normalizeHex = (v, fallback) => {
    const t = String(v || '').trim();
    const withHash = t && !t.startsWith('#') ? `#${t}` : t;
    return withHash && isValidHexColor(withHash) ? withHash : fallback;
  };

  const makeColorPair = (initialHex, fallbackHex, onChange) => {
    const startVal = normalizeHex(initialHex, fallbackHex);
    const picker = el('input', { type: 'color', value: startVal, 'aria-label': 'Chọn màu' });
    const text = el('input', { value: startVal, placeholder: fallbackHex, pattern: '^#?[0-9a-fA-F]{6}$' });
    picker.addEventListener('input', () => {
      text.value = picker.value.toUpperCase();
      onChange();
    });
    text.addEventListener('input', () => {
      const n = normalizeHex(text.value, '');
      if (n) picker.value = n;
      onChange();
    });
    return {
      picker,
      text,
      wrap: el('div', { class: 'color-input-row' }, picker, text),
      getValue: () => normalizeHex(text.value, fallbackHex),
      setValue: (hex) => {
        picker.value = hex;
        text.value = hex;
      },
    };
  };

  const fields = {
    name: el('input', { value: s.name || DEFAULT_BRAND.name }),
    nameLatin: el('input', { value: s.nameLatin || '', placeholder: 'MACH SO' }),
    shortName: el('input', { value: s.shortName || '', placeholder: 'MS' }),
    englishDesc: el('input', { value: s.englishDesc || DEFAULT_BRAND.englishDesc, placeholder: 'Digital Solutions & Web' }),
    tagline: el('input', { value: s.tagline || '' }),
    taglineEn: el('input', { value: s.taglineEn || '', placeholder: 'Connecting Technology, Creating Digital Possibilities.' }),
    logoUrl: el('input', { value: s.logoUrl || DEFAULT_BRAND.logoUrl }),
    logoDarkUrl: el('input', { value: s.logoDarkUrl || DEFAULT_BRAND.logoDarkUrl }),
    logoMarkUrl: el('input', { value: s.logoMarkUrl || DEFAULT_BRAND.logoMarkUrl }),
    logoMarkLightUrl: el('input', { value: s.logoMarkLightUrl || DEFAULT_BRAND.logoMarkLightUrl }),
    logoStackedUrl: el('input', { value: s.logoStackedUrl || DEFAULT_BRAND.logoStackedUrl }),
    faviconUrl: el('input', { value: s.faviconUrl || DEFAULT_BRAND.faviconUrl }),
    appleTouchIconUrl: el('input', { value: s.appleTouchIconUrl || DEFAULT_BRAND.appleTouchIconUrl }),
    domain: el('input', { value: s.domain || DEFAULT_BRAND.domain }),
    legalOwner: el('input', { value: s.legalOwner || '', placeholder: 'Chưa khai báo (để trống nếu chưa đăng ký)' }),
    privacyContact: el('input', { value: s.privacyContact || '', placeholder: 'Email / đầu mối tiếp nhận yêu cầu dữ liệu cá nhân' }),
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

  const previewHeader = el('div', { class: 'brand-preview-header' });
  const previewBody = el('div', { class: 'brand-preview-body' });
  const previewFooter = el('div', { class: 'brand-preview-footer' });
  const contrastBox = el('div', { class: 'lead-btn-row', style: 'margin-top:8px' });
  const logoGallery = el('div', { class: 'logo-kit-grid' });

  const colorPairs = {};
  const refreshLivePreview = () => {
    const pCol = colorPairs.primaryColor?.getValue() || DEFAULT_BRAND.primaryColor;
    const hCol = colorPairs.primaryHoverColor?.getValue() || DEFAULT_BRAND.primaryHoverColor;
    const cCol = colorPairs.cyanColor?.getValue() || DEFAULT_BRAND.cyanColor;
    const dCol = colorPairs.darkColor?.getValue() || DEFAULT_BRAND.darkColor;
    const hsCol = colorPairs.headerStartColor?.getValue() || DEFAULT_BRAND.headerStartColor;
    const heCol = colorPairs.headerEndColor?.getValue() || DEFAULT_BRAND.headerEndColor;
    const fsCol = colorPairs.footerStartColor?.getValue() || DEFAULT_BRAND.footerStartColor;
    const feCol = colorPairs.footerEndColor?.getValue() || DEFAULT_BRAND.footerEndColor;
    const bName = fields.name.value.trim() || DEFAULT_BRAND.name;
    const lightMark = safeHref(fields.logoMarkLightUrl.value.trim(), true) || DEFAULT_BRAND.logoMarkLightUrl;

    previewHeader.style.background = `linear-gradient(100deg, ${hsCol}, ${heCol})`;
    previewHeader.replaceChildren(
      el('div', { style: 'display:flex;align-items:center;gap:10px' }, el('img', { src: lightMark, alt: '', width: '28', height: '28' }), el('span', { text: bName })),
      el('span', { style: 'background:#fff;color:#0B5698;padding:4px 12px;border-radius:8px;font-size:0.8rem;font-weight:700', text: 'Nhận tư vấn' })
    );
    previewBody.replaceChildren(
      el('span', { style: `color:${dCol};font-weight:700`, text: 'Nội dung & Nút tương tác:' }),
      el('div', { class: 'lead-btn-row' },
        el('span', { style: `background:${pCol};color:#fff;padding:5px 12px;border-radius:8px;font-size:0.8rem;font-weight:600`, text: 'Màu chính' }),
        el('span', { style: `background:${hCol};color:#fff;padding:5px 12px;border-radius:8px;font-size:0.8rem;font-weight:600`, text: 'Khi di chuột' }),
        el('span', { style: `background:${cCol};color:#fff;padding:5px 12px;border-radius:8px;font-size:0.8rem;font-weight:600`, text: 'Màu nhấn' })
      )
    );
    previewFooter.style.background = `linear-gradient(125deg, ${fsCol}, ${feCol})`;
    previewFooter.replaceChildren(
      el('span', { text: `© ${new Date().getFullYear()} ${bName}` }),
      el('span', { style: 'color:#8CE0F8;font-size:0.78rem', text: 'Footer gradient xanh đậm' })
    );

    const headerRatio = Math.min(getContrastRatio('#FFFFFF', hsCol), getContrastRatio('#FFFFFF', heCol));
    const footerRatio = Math.min(getContrastRatio('#FFFFFF', fsCol), getContrastRatio('#FFFFFF', feCol));
    contrastBox.replaceChildren(
      el('span', {
        class: `badge ${headerRatio >= 4.5 ? 'badge-success' : 'badge-warning'}`,
        text: `Tương phản Header (chữ trắng): ${headerRatio}:1 ${headerRatio >= 4.5 ? '(Đạt AA)' : '(Nên làm đậm hơn)'}`,
      }),
      el('span', {
        class: `badge ${footerRatio >= 4.5 ? 'badge-success' : 'badge-warning'}`,
        text: `Tương phản Footer (chữ trắng): ${footerRatio}:1 ${footerRatio >= 4.5 ? '(Đạt AA)' : '(Nên làm đậm hơn)'}`,
      })
    );

    const kit = [
      { label: 'Logo ngang (nền sáng)', src: fields.logoUrl.value.trim(), dark: false },
      { label: 'Logo ngang (nền tối)', src: fields.logoDarkUrl.value.trim(), dark: true },
      { label: 'Biểu tượng màu', src: fields.logoMarkUrl.value.trim(), dark: false },
      { label: 'Biểu tượng trắng (Header/Footer)', src: fields.logoMarkLightUrl.value.trim(), dark: true },
    ];
    logoGallery.replaceChildren(
      ...kit.map((k) => {
        const href = safeHref(k.src, true);
        return el(
          'div',
          { class: `logo-kit-item${k.dark ? ' is-dark' : ''}` },
          href ? el('img', { src: href, alt: k.label }) : el('span', { text: 'Chưa có ảnh' }),
          el('span', { text: k.label })
        );
      })
    );
  };

  colorPairs.primaryColor = makeColorPair(s.primaryColor, DEFAULT_BRAND.primaryColor, refreshLivePreview);
  colorPairs.primaryHoverColor = makeColorPair(s.primaryHoverColor, DEFAULT_BRAND.primaryHoverColor, refreshLivePreview);
  colorPairs.cyanColor = makeColorPair(s.cyanColor, DEFAULT_BRAND.cyanColor, refreshLivePreview);
  colorPairs.darkColor = makeColorPair(s.darkColor, DEFAULT_BRAND.darkColor, refreshLivePreview);
  colorPairs.headerStartColor = makeColorPair(s.headerStartColor, DEFAULT_BRAND.headerStartColor, refreshLivePreview);
  colorPairs.headerEndColor = makeColorPair(s.headerEndColor, DEFAULT_BRAND.headerEndColor, refreshLivePreview);
  colorPairs.footerStartColor = makeColorPair(s.footerStartColor, DEFAULT_BRAND.footerStartColor, refreshLivePreview);
  colorPairs.footerEndColor = makeColorPair(s.footerEndColor, DEFAULT_BRAND.footerEndColor, refreshLivePreview);

  [fields.name, fields.logoUrl, fields.logoDarkUrl, fields.logoMarkUrl, fields.logoMarkLightUrl].forEach((inp) =>
    inp.addEventListener('input', refreshLivePreview)
  );
  refreshLivePreview();

  const resetColorsBtn = el(
    'button',
    {
      type: 'button',
      class: 'btn btn-outline btn-sm',
      onClick: () => {
        Object.entries(colorPairs).forEach(([k, pair]) => pair.setValue(DEFAULT_BRAND[k]));
        refreshLivePreview();
        toast('Đã đặt lại bảng màu Fresh Tech Blue mặc định. Nhấn "Lưu cài đặt" để áp dụng.');
      },
    },
    'Khôi phục màu mặc định'
  );

  const LOGO_SLOTS = [
    ['logoUrl', 'Logo ngang (nền sáng)', 640],
    ['logoDarkUrl', 'Logo ngang (nền tối/xanh)', 640],
    ['logoMarkUrl', 'Biểu tượng màu (Logo Mark)', 256],
    ['logoMarkLightUrl', 'Biểu tượng trắng (Header/Footer)', 256],
    ['logoStackedUrl', 'Logo xếp dọc (Stacked)', 480],
    ['faviconUrl', 'Favicon', 192],
    ['appleTouchIconUrl', 'Apple Touch Icon (180×180)', 180],
  ];

  const slotSel = el('select', { 'aria-label': 'Chọn vị trí logo cần thay' });
  LOGO_SLOTS.forEach(([k, label]) => slotSel.append(new Option(label, k)));
  const fileIn = el('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp' });
  const removeBgChk = el('input', { type: 'checkbox', checked: true });
  const tolIn = el('input', { type: 'range', min: '12', max: '90', value: '38', 'aria-label': 'Ngưỡng tách nền' });
  const tolVal = el('span', { class: 'field-hint tabular', text: '38' });
  const uploadStatus = el('span', { class: 'field-hint' });
  const previewLightImg = el('img', { alt: 'Xem trước logo trên nền sáng' });
  const previewDarkImg = el('img', { alt: 'Xem trước logo trên nền tối' });
  const previewWrap = el('div', { class: 'logo-preview-pair', hidden: true },
    el('div', { class: 'logo-checker-preview' }, previewLightImg, el('span', { text: 'Nền trong suốt / sáng' })),
    el('div', { class: 'logo-checker-preview is-dark' }, previewDarkImg, el('span', { text: 'Nền xanh đậm / tối' }))
  );
  let loadedImg = null;
  let processedDataUrl = '';

  const applyLogoBtn = el('button', {
    type: 'button',
    class: 'btn btn-primary btn-sm',
    disabled: true,
    onClick: () => {
      if (!processedDataUrl) return;
      const targetKey = slotSel.value;
      if (fields[targetKey]) {
        fields[targetKey].value = processedDataUrl;
        refreshLivePreview();
        toast('Đã áp dụng logo vào vị trí đã chọn. Nhấn "Lưu cài đặt" bên dưới để lưu thay đổi.');
      }
    },
  }, 'Áp dụng logo');

  const processLoadedLogo = () => {
    if (!loadedImg) return;
    const slotMeta = LOGO_SLOTS.find(([k]) => k === slotSel.value) || LOGO_SLOTS[0];
    const maxDim = slotMeta[2] || 640;
    const natW = loadedImg.naturalWidth || loadedImg.width || 1;
    const natH = loadedImg.naturalHeight || loadedImg.height || 1;
    const scale = Math.min(1, maxDim / Math.max(natW, natH));
    const w = Math.max(1, Math.round(natW * scale));
    const h = Math.max(1, Math.round(natH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    ctx.drawImage(loadedImg, 0, 0, w, h);

    if (removeBgChk.checked) {
      const imgData = ctx.getImageData(0, 0, w, h);
      const data = imgData.data;
      const corners = [
        [0, 0],
        [w - 1, 0],
        [0, h - 1],
        [w - 1, h - 1],
      ];
      let sr = 0; let sg = 0; let sb = 0; let cnt = 0;
      for (const [cx, cy] of corners) {
        const idx = (cy * w + cx) * 4;
        if (data[idx + 3] > 20) {
          sr += data[idx];
          sg += data[idx + 1];
          sb += data[idx + 2];
          cnt += 1;
        }
      }
      const bgR = cnt ? sr / cnt : 255;
      const bgG = cnt ? sg / cnt : 255;
      const bgB = cnt ? sb / cnt : 255;
      const tol = Number(tolIn.value) || 38;
      const feather = 26;

      for (let i = 0; i < data.length; i += 4) {
        const a = data[i + 3];
        if (a === 0) continue;
        const dr = data[i] - bgR;
        const dg = data[i + 1] - bgG;
        const db = data[i + 2] - bgB;
        const dist = Math.sqrt(dr * dr + dg * dg + db * db);
        if (dist <= tol) {
          data[i + 3] = 0;
        } else if (dist < tol + feather) {
          const factor = (dist - tol) / feather;
          data[i + 3] = Math.round(a * factor);
        }
      }
      ctx.putImageData(imgData, 0, 0);

      // Auto-crop transparent padding
      let minX = w; let minY = h; let maxX = 0; let maxY = 0; let found = false;
      for (let y = 0; y < h; y += 1) {
        for (let x = 0; x < w; x += 1) {
          if (data[(y * w + x) * 4 + 3] > 10) {
            if (x < minX) minX = x;
            if (y < minY) minY = y;
            if (x > maxX) maxX = x;
            if (y > maxY) maxY = y;
            found = true;
          }
        }
      }
      if (found) {
        const pad = 4;
        const sx = Math.max(0, minX - pad);
        const sy = Math.max(0, minY - pad);
        const sw = Math.min(w - sx, maxX - minX + 1 + pad * 2);
        const sh = Math.min(h - sy, maxY - minY + 1 + pad * 2);
        const cropped = document.createElement('canvas');
        cropped.width = sw;
        cropped.height = sh;
        cropped.getContext('2d')?.drawImage(canvas, sx, sy, sw, sh, 0, 0, sw, sh);
        canvas.width = sw;
        canvas.height = sh;
        canvas.getContext('2d')?.drawImage(cropped, 0, 0);
      }
    }

    let outUrl = canvas.toDataURL('image/png');
    if (outUrl.length > MAX_LOGO_DATA_URI_LEN) {
      outUrl = canvas.toDataURL('image/webp', 0.88);
    }
    if (outUrl.length > MAX_LOGO_DATA_URI_LEN) {
      outUrl = canvas.toDataURL('image/webp', 0.72);
    }
    if (outUrl.length > MAX_LOGO_DATA_URI_LEN) {
      processedDataUrl = '';
      applyLogoBtn.disabled = true;
      uploadStatus.textContent = 'Ảnh quá lớn sau khi nén. Vui lòng chọn ảnh gọn hơn (PNG/WebP/JPEG).';
      previewWrap.hidden = true;
      return;
    }

    processedDataUrl = outUrl;
    previewLightImg.src = outUrl;
    previewDarkImg.src = outUrl;
    previewWrap.hidden = false;
    applyLogoBtn.disabled = false;
    const kb = Math.round((outUrl.length * 0.75) / 1024);
    uploadStatus.textContent = `Sẵn sàng (${canvas.width}×${canvas.height}px · ~${kb} KB${removeBgChk.checked ? ' · Đã tách nền' : ''})`;
  };

  fileIn.addEventListener('change', () => {
    const file = fileIn.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      toast('Chỉ hỗ trợ ảnh PNG, JPEG hoặc WebP.', true);
      fileIn.value = '';
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast('Vui lòng chọn ảnh nhỏ hơn 5 MB.', true);
      fileIn.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        loadedImg = img;
        processLoadedLogo();
      };
      img.onerror = () => toast('Không đọc được tệp ảnh này.', true);
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });

  removeBgChk.addEventListener('change', () => {
    tolIn.disabled = !removeBgChk.checked;
    processLoadedLogo();
  });
  tolIn.addEventListener('input', () => {
    tolVal.textContent = tolIn.value;
    processLoadedLogo();
  });
  slotSel.addEventListener('change', processLoadedLogo);

  const logoUploaderBox = el(
    'div',
    { class: 'logo-uploader-box' },
    el('strong', { style: 'color:var(--primary-dark);font-size:0.94rem', text: 'Tải lên logo mới từ máy tính' }),
    el('div', { class: 'form-row-2' }, field('Vị trí logo cần thay', slotSel), field('Chọn tệp ảnh (PNG, JPEG, WebP)', fileIn)),
    el(
      'div',
      { class: 'logo-uploader-opts' },
      el('label', { class: 'checkbox-row' }, removeBgChk, 'Tách nền tự động (xóa nền trắng/đồng màu)'),
      el('div', { class: 'logo-tol-wrap' }, el('span', { class: 'field-hint', text: 'Độ nhạy:' }), tolIn, tolVal)
    ),
    previewWrap,
    el('div', { class: 'logo-uploader-actions' }, uploadStatus, applyLogoBtn)
  );

  const form = el('form', {
    class: 'editor-card stack-form',
    onSubmit: async (e) => {
      e.preventDefault();
      await saveContent('settings', {
        ...s,
        name: fields.name.value.trim(),
        nameLatin: fields.nameLatin.value.trim(),
        shortName: fields.shortName.value.trim(),
        englishDesc: fields.englishDesc.value.trim(),
        tagline: fields.tagline.value.trim(),
        taglineEn: fields.taglineEn.value.trim(),
        logoUrl: fields.logoUrl.value.trim(),
        logoDarkUrl: fields.logoDarkUrl.value.trim(),
        logoMarkUrl: fields.logoMarkUrl.value.trim(),
        logoMarkLightUrl: fields.logoMarkLightUrl.value.trim(),
        logoStackedUrl: fields.logoStackedUrl.value.trim(),
        faviconUrl: fields.faviconUrl.value.trim(),
        appleTouchIconUrl: fields.appleTouchIconUrl.value.trim(),
        primaryColor: colorPairs.primaryColor.getValue(),
        primaryHoverColor: colorPairs.primaryHoverColor.getValue(),
        cyanColor: colorPairs.cyanColor.getValue(),
        darkColor: colorPairs.darkColor.getValue(),
        headerStartColor: colorPairs.headerStartColor.getValue(),
        headerEndColor: colorPairs.headerEndColor.getValue(),
        footerStartColor: colorPairs.footerStartColor.getValue(),
        footerEndColor: colorPairs.footerEndColor.getValue(),
        domain: fields.domain.value.trim(),
        legalOwner: fields.legalOwner.value.trim(),
        privacyContact: fields.privacyContact.value.trim(),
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
    el('h2', { text: 'Nhận diện thương hiệu & Bộ Logo (Cấu hình tập trung)' }),
    el('p', { class: 'muted', text: 'Mọi trang Public và Admin đọc thương hiệu, logo sáng/tối, favicon và màu thương hiệu từ cấu hình này. Có thể tải logo trực tiếp và tách nền tự động ngay bên dưới.' }),
    logoGallery,
    logoUploaderBox,
    el('div', { class: 'form-row-2' }, field('Tên thương hiệu hiển thị', fields.name), field('Tên Latin (không dấu)', fields.nameLatin)),
    el('div', { class: 'form-row-2' }, field('Tên viết tắt / Monogram', fields.shortName), field('Mô tả phụ tiếng Anh', fields.englishDesc)),
    field('Slogan tiếng Việt', fields.tagline),
    field('Tagline tiếng Anh (tùy chọn)', fields.taglineEn),
    el('div', { class: 'form-row-2' }, field('Logo ngang (nền sáng)', fields.logoUrl), field('Logo ngang (nền tối/xanh)', fields.logoDarkUrl)),
    el('div', { class: 'form-row-2' }, field('Biểu tượng màu (Logo Mark)', fields.logoMarkUrl), field('Biểu tượng trắng (Header/Footer)', fields.logoMarkLightUrl)),
    el('div', { class: 'form-row-2' }, field('Logo xếp dọc (Stacked)', fields.logoStackedUrl), field('Favicon (PNG/ICO)', fields.faviconUrl)),
    field('Apple Touch Icon (180×180)', fields.appleTouchIconUrl),
    el('div', { class: 'editor-card-head', style: 'margin-top:8px' }, el('h2', { style: 'margin:0', text: 'Bảng màu thương hiệu & Xem trước trực tiếp' }), resetColorsBtn),
    el('div', { class: 'brand-preview-box' }, previewHeader, previewBody, previewFooter),
    contrastBox,
    el('div', { class: 'form-row-2' }, field('Màu chính', colorPairs.primaryColor.wrap), field('Màu khi di chuột', colorPairs.primaryHoverColor.wrap)),
    el('div', { class: 'form-row-2' }, field('Màu nhấn xanh ngọc', colorPairs.cyanColor.wrap), field('Màu xanh đậm tiêu đề', colorPairs.darkColor.wrap)),
    el('div', { class: 'form-row-2' }, field('Header Gradient (Bắt đầu)', colorPairs.headerStartColor.wrap), field('Header Gradient (Kết thúc)', colorPairs.headerEndColor.wrap)),
    el('div', { class: 'form-row-2' }, field('Footer Gradient (Bắt đầu)', colorPairs.footerStartColor.wrap), field('Footer Gradient (Kết thúc)', colorPairs.footerEndColor.wrap)),
    el('h2', { text: 'Thông tin liên hệ & Chủ sở hữu pháp lý' }),
    el('div', { class: 'form-row-2' }, field('Tên miền chính', fields.domain), field('Chủ sở hữu / Đơn vị vận hành', fields.legalOwner, 'Không điền thông tin giả lập')),
    field('Đầu mối bảo vệ dữ liệu cá nhân', fields.privacyContact, 'Hiển thị tại trang Chính sách & Liên hệ'),
    el('div', { class: 'form-row-2' }, field('Điện thoại', fields.phone), field('Zalo', fields.zalo)),
    el('div', { class: 'form-row-2' }, field('Email', fields.email), field('Facebook (https://)', fields.facebook)),
    field('Địa chỉ (tùy chọn)', fields.address),
    el('h2', { text: 'SEO mặc định & Chân trang' }),
    field('SEO Title mặc định', fields.seoTitle),
    field('SEO Description mặc định', fields.seoDescription),
    el('div', { class: 'form-row-2' }, field('Ảnh Open Graph', fields.ogImage), field('Ghi chú chân trang', fields.footerNote)),
    el('div', { class: 'admin-form-actions' }, el('button', { type: 'submit', class: 'btn btn-primary btn-sm' }, 'Lưu cài đặt'))
  );

  const pageInputs = Object.entries(state.D.pages || {}).map(([title, content]) => {
    const area = el('textarea', { class: 'legal-editor-area', rows: '7' });
    area.value = content || '';
    const countSpan = el('span', { class: 'admin-card-summary-meta', text: `${(content || '').length} ký tự` });
    area.addEventListener('input', () => {
      countSpan.textContent = `${area.value.length} ký tự`;
    });
    return { title, area, countSpan };
  });
  const legalCard = el('div', { class: 'editor-card stack-form' },
    el('h2', { text: 'Trang pháp lý & chính sách' }),
    el('p', { class: 'field-hint', style: 'margin:-6px 0 4px', text: 'Nhấn vào từng chính sách để mở rộng và chỉnh sửa nội dung.' }),
    el(
      'div',
      { class: 'editor-list admin-item-list' },
      ...pageInputs.map((x) =>
        el(
          'details',
          { class: 'admin-card-details' },
          el(
            'summary',
            {},
            el(
              'div',
              { class: 'admin-card-summary-left' },
              el('div', { class: 'admin-card-summary-top' }, el('strong', { text: x.title })),
              x.countSpan
            )
          ),
          el('div', { class: 'admin-card-body' }, x.area)
        )
      )
    ),
    el('div', { class: 'admin-form-actions' }, el('button', { type: 'button', class: 'btn btn-primary btn-sm', onClick: async () => {
      const next = {};
      for (const x of pageInputs) next[x.title] = x.area.value.trim();
      await saveContent('pages', next);
    } }, 'Lưu trang pháp lý'))
  );

  box.replaceChildren(el('div', { class: 'editor-list' }, form, legalCard));
}

export function renderSystem(state, can) {
  const box = $('#tab-system');
  const h = state.healthInfo;
  const infoCard = el('div', { class: 'editor-card stack-form' },
    el('h2', { text: 'Trạng thái hệ thống' }),
    el('p', { text: `Lưu trữ: ${h?.database || 'Đang kiểm tra…'}` }),
    el('p', { class: 'muted tabular', text: h ? `Leads: ${h.counts.leads} · Sự kiện thống kê: ${h.counts.analyticsEvents ?? 0} · Tài khoản: ${h.counts.users} · Media: ${h.counts.media} · Nhật ký: ${h.counts.auditLogs} · Webhook: ${h.webhookConfigured ? 'Đã cấu hình' : 'Chưa cấu hình'}` : '' }),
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
