export const $ = (s) => document.querySelector(s);

export function el(tag, props = {}, ...children) {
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

export function svgIcon(pathDefs, size = 16) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  for (const [tag, attrs] of pathDefs) {
    const child = document.createElementNS(ns, tag);
    for (const [ak, av] of Object.entries(attrs)) child.setAttribute(ak, String(av));
    svg.appendChild(child);
  }
  return svg;
}

export const ADMIN_ICONS = {
  overview: [['rect', { x: 3, y: 3, width: 7, height: 9, rx: 1 }], ['rect', { x: 14, y: 3, width: 7, height: 5, rx: 1 }], ['rect', { x: 14, y: 12, width: 7, height: 9, rx: 1 }], ['rect', { x: 3, y: 16, width: 7, height: 5, rx: 1 }]],
  analytics: [['line', { x1: 18, y1: 20, x2: 18, y2: 10 }], ['line', { x1: 12, y1: 20, x2: 12, y2: 4 }], ['line', { x1: 6, y1: 20, x2: 6, y2: 14 }]],
  leads: [['path', { d: 'M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2' }], ['circle', { cx: 9, cy: 7, r: 4 }], ['path', { d: 'M23 21v-2a4 4 0 0 0-3-3.87' }], ['path', { d: 'M16 3.13a4 4 0 0 1 0 7.75' }]],
  home: [['path', { d: 'M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z' }], ['polyline', { points: '9 22 9 12 15 12 15 22' }]],
  projects: [['rect', { x: 2, y: 7, width: 20, height: 14, rx: 2 }], ['path', { d: 'M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16' }]],
  solutions: [['polygon', { points: '12 2 2 7 12 12 22 7 12 2' }], ['polyline', { points: '2 17 12 22 22 17' }], ['polyline', { points: '2 12 12 17 22 12' }]],
  services: [['path', { d: 'M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z' }]],
  plans: [['rect', { x: 2, y: 5, width: 20, height: 14, rx: 2 }], ['line', { x1: 2, y1: 10, x2: 22, y2: 10 }]],
  posts: [['path', { d: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z' }], ['polyline', { points: '14 2 14 8 20 8' }], ['line', { x1: 16, y1: 13, x2: 8, y2: 13 }], ['line', { x1: 16, y1: 17, x2: 8, y2: 17 }]],
  media: [['rect', { x: 3, y: 3, width: 18, height: 18, rx: 2 }], ['circle', { cx: 8.5, cy: 8.5, r: 1.5 }], ['polyline', { points: '21 15 16 10 5 21' }]],
  users: [['path', { d: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z' }]],
  settings: [['circle', { cx: 12, cy: 12, r: 3 }], ['path', { d: 'M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z' }]],
  system: [['ellipse', { cx: 12, cy: 5, rx: 9, ry: 3 }], ['path', { d: 'M21 12c0 1.66-4 3-9 3s-9-1.34-9-3' }], ['path', { d: 'M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5' }]],
  user: [['path', { d: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2' }], ['circle', { cx: 12, cy: 7, r: 4 }]],
  shield: [['path', { d: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z' }]],
};

export function toast(msg, isError = false) {
  const node = $('#admin-toast');
  node.hidden = false;
  node.className = `form-feedback admin-toast ${isError ? 'is-err' : 'is-ok'}`;
  node.textContent = msg;
}

export function clearToast() {
  const node = $('#admin-toast');
  node.hidden = true;
  node.textContent = '';
}

export function field(label, input, hint = '', required = false) {
  const lbl = el('label', { text: label }, required ? el('span', { class: 'req-mark', 'aria-hidden': 'true', text: '*' }) : null);
  return el('div', { class: 'field' }, lbl, input, hint ? el('span', { class: 'field-hint', text: hint }) : null);
}

export function statusBadge(status) {
  const s = String(status || '');
  let cls = 'badge badge-neutral';
  if (['Đã triển khai', 'Đang vận hành', 'Chốt', 'Đang hoạt động', 'Công khai', 'Được bảo vệ'].includes(s)) cls = 'badge badge-success';
  else if (['Mới', 'Đã báo giá', 'Nổi bật', 'Phổ biến'].includes(s)) cls = 'badge badge-blue';
  else if (['Đang phát triển', 'Đã tiếp nhận', 'Đang tư vấn', 'Đang khảo sát', 'Đang thương lượng', 'Nháp'].includes(s)) cls = 'badge badge-warning';
  else if (['Không tiếp tục', 'Đã khóa', 'Tạm ẩn', 'Ẩn'].includes(s)) cls = 'badge badge-danger';
  return el('span', { class: cls, text: s });
}

export function openAdminModal({ title, bodyNodes = [], maxWidth = '480px', onClose = null }) {
  const prevFocus = document.activeElement;
  const close = () => {
    document.removeEventListener('keydown', onKey);
    backdrop.remove();
    if (prevFocus && typeof prevFocus.focus === 'function') prevFocus.focus({ preventScroll: true });
    if (onClose) onClose();
  };
  const onKey = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
    }
  };
  const closeBtn = el(
    'button',
    {
      type: 'button',
      class: 'admin-modal-close',
      'aria-label': 'Đóng hộp thoại',
      onClick: close,
    },
    '×'
  );
  const dialog = el(
    'div',
    {
      class: 'admin-modal',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-label': title,
      style: `max-width:${maxWidth}`,
      onClick: (e) => e.stopPropagation(),
    },
    el('div', { class: 'admin-modal-head' }, el('h2', { class: 'admin-modal-title', text: title }), closeBtn),
    el('div', { class: 'admin-modal-body' }, ...bodyNodes.filter(Boolean))
  );
  const backdrop = el(
    'div',
    {
      class: 'admin-modal-backdrop',
      onClick: close,
    },
    dialog
  );
  document.body.append(backdrop);
  document.addEventListener('keydown', onKey);
  return { close, dialog, backdrop };
}

export function confirmModal({
  title = 'Xác nhận thao tác',
  message = 'Bạn có chắc chắn muốn thực hiện thao tác này? Hành động này không thể hoàn tác.',
  confirmLabel = 'Xác nhận xóa',
  cancelLabel = 'Hủy',
  danger = true,
} = {}) {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (val) => {
      if (settled) return;
      settled = true;
      modal.close();
      resolve(val);
    };
    const cancelBtn = el('button', { type: 'button', class: 'btn btn-outline btn-sm', onClick: () => finish(false) }, cancelLabel);
    const okBtn = el('button', { type: 'button', class: `btn ${danger ? 'btn-danger' : 'btn-primary'} btn-sm`, onClick: () => finish(true) }, confirmLabel);
    const modal = openAdminModal({
      title,
      maxWidth: '430px',
      onClose: () => {
        if (!settled) {
          settled = true;
          resolve(false);
        }
      },
      bodyNodes: [
        el('p', { class: 'admin-modal-message', text: message }),
        el('div', { class: 'admin-modal-actions' }, cancelBtn, okBtn),
      ],
    });
    setTimeout(() => cancelBtn.focus({ preventScroll: true }), 10);
  });
}

export function confirmActionButton(label, confirmLabel, cls, onConfirm, message = '') {
  const btn = el('button', { type: 'button', class: cls }, label);
  btn.addEventListener('click', async () => {
    const ok = await confirmModal({
      title: 'Xác nhận xóa',
      message: message || 'Bạn có chắc chắn muốn xóa mục này? Thao tác này không thể hoàn tác.',
      confirmLabel: confirmLabel || 'Xác nhận xóa',
      cancelLabel: 'Hủy',
      danger: true,
    });
    if (ok) await onConfirm();
  });
  return btn;
}

export function makePasswordField(inputEl, labelText = 'Hiện mật khẩu') {
  const toggleBtn = el(
    'button',
    {
      type: 'button',
      class: 'pw-toggle-btn',
      'aria-label': labelText,
      'aria-pressed': 'false',
      title: labelText,
      onClick: () => {
        const show = inputEl.type === 'password';
        inputEl.type = show ? 'text' : 'password';
        toggleBtn.classList.toggle('is-visible', show);
        toggleBtn.setAttribute('aria-pressed', show ? 'true' : 'false');
        const nextLbl = show ? 'Ẩn mật khẩu' : 'Hiện mật khẩu';
        toggleBtn.setAttribute('aria-label', nextLbl);
        toggleBtn.setAttribute('title', nextLbl);
        inputEl.focus({ preventScroll: true });
      },
    },
    (() => {
      const eye = svgIcon([['path', { d: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z' }], ['circle', { cx: 12, cy: 12, r: 3 }]], 18);
      eye.setAttribute('class', 'icon-eye');
      return eye;
    })(),
    (() => {
      const eyeOff = svgIcon([['path', { d: 'M10.7 5.1A10.7 10.7 0 0 1 12 5c6.5 0 10 7 10 7a17.6 17.6 0 0 1-3.1 4.2' }], ['path', { d: 'M6.6 6.6A17.7 17.7 0 0 0 2 12s3.5 7 10 7a10.6 10.6 0 0 0 5.4-1.5' }], ['path', { d: 'M9.9 9.9a3 3 0 0 0 4.2 4.2' }], ['line', { x1: 3, y1: 3, x2: 21, y2: 21 }]], 18);
      eyeOff.setAttribute('class', 'icon-eye-off');
      return eyeOff;
    })()
  );
  return el('div', { class: 'pw-input-wrap' }, inputEl, toggleBtn);
}
