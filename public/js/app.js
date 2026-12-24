import {
  apiFetch,
  esc,
  formatDateVi,
  loadSiteData,
  safeHref,
  validateLeadInput,
} from './shared.js';

const $ = (s) => document.querySelector(s);
let D = null;
let activeGroup = '';
let searchQuery = '';

function mediaBlock(p, cls = 'card-media') {
  const src = safeHref(p.img, true);
  if (!src) {
    return `<div class="${cls}"><div class="media-fallback">${esc(p.title)}</div></div>`;
  }
  const note = p.imgNote ? `<span class="img-scrim-caption">${esc(p.imgNote)}</span>` : '';
  return `<div class="${cls}">
    <img src="${esc(src)}" alt="${esc(p.title)}" loading="lazy" referrerpolicy="no-referrer" data-fallback-title="${esc(p.title)}">
    ${note}
  </div>`;
}

function wireImageFallbacks() {
  document.querySelectorAll('img[data-fallback-title]').forEach((img) => {
    img.addEventListener(
      'error',
      () => {
        const div = document.createElement('div');
        div.className = 'media-fallback';
        div.textContent = img.getAttribute('data-fallback-title') || 'Hình minh họa';
        img.replaceWith(div);
      },
      { once: true }
    );
  });
}

function projectCard(p) {
  const demo = safeHref(p.demo);
  const repo = safeHref(p.repo);
  const metaParts = [p.group, `${(p.mods || []).length} module`];
  if (p.pin) metaParts.push('Nổi bật');
  return `<article class="project-card" data-group="${esc(p.group)}" data-search="${esc(`${p.title} ${p.desc} ${p.group}`.toLowerCase())}">
    <a href="#/p/${esc(p.id)}" aria-label="${esc(p.title)}">${mediaBlock(p)}</a>
    <div class="card-body">
      <div class="meta-line">${metaParts.map(esc).join(' · ')}</div>
      <h3 class="card-title"><a href="#/p/${esc(p.id)}">${esc(p.title)}</a></h3>
      <p class="card-desc">${esc(p.desc)}</p>
      <div class="card-actions">
        <a class="text-link" href="#/p/${esc(p.id)}">Xem chi tiết</a>
        ${demo ? `<a class="text-link" href="${esc(demo)}" target="_blank" rel="noopener noreferrer">Xem demo</a>` : ''}
        ${repo ? `<a class="text-link" href="${esc(repo)}" target="_blank" rel="noopener noreferrer">GitHub</a>` : ''}
      </div>
    </div>
  </article>`;
}

function plansSection() {
  const cards = (D.plans || [])
    .map(
      (x, idx) => `<article class="plan-card${x.hot ? ' is-popular' : ''}">
        <div class="plan-kicker">${x.hot ? 'Phổ biến' : ''}</div>
        <h3>${esc(x.name)}</h3>
        <div class="plan-price tabular">${esc(x.price)}</div>
        <p class="plan-features preserve-lines">${esc(x.features)}</p>
        <a class="btn${x.hot ? '' : ' btn-outline'}" href="#/contact/plan-${idx}">Chọn gói ${esc(x.name)}</a>
      </article>`
    )
    .join('');

  return `<section class="section" id="plans">
    <div class="section-head">
      <div>
        <h2>Gói triển khai cho cá nhân và hộ kinh doanh</h2>
        <p class="muted">Mức giá và phạm vi chi tiết được thống nhất theo nhu cầu thực tế trước khi bắt đầu.</p>
      </div>
    </div>
    <div class="plans-grid">${cards}</div>
  </section>`;
}

function contactForm(preselect = '') {
  const visibleProjects = (D.projects || []).filter((p) => !p.hidden);
  const options = [
    ...visibleProjects.map((p) => p.title),
    ...(D.plans || []).map((x) => `Gói ${x.name}`),
    'Tư vấn chung',
  ];
  const optionHtml = options
    .map(
      (opt) =>
        `<option value="${esc(opt)}"${opt === preselect ? ' selected' : ''}>${esc(opt)}</option>`
    )
    .join('');

  return `<form id="lead-form" class="stack-form" novalidate>
    <div class="field">
      <label for="lead-pick">Mẫu hoặc gói bạn quan tâm</label>
      <select id="lead-pick" name="pick">${optionHtml}</select>
    </div>
    <div class="form-row-2">
      <div class="field">
        <label for="lead-name">Họ tên</label>
        <input id="lead-name" name="name" type="text" placeholder="Ví dụ: Nguyễn Minh Anh" required maxlength="120" autocomplete="name">
      </div>
      <div class="field">
        <label for="lead-contact">SĐT, Zalo hoặc email</label>
        <input id="lead-contact" name="contact" type="text" placeholder="Ví dụ: 0901234567 hoặc email" required maxlength="160">
      </div>
    </div>
    <div class="field">
      <label for="lead-note">Nhu cầu ngắn gọn</label>
      <textarea id="lead-note" name="note" placeholder="Ngành hàng, tính năng mong muốn hoặc thời gian dự kiến" maxlength="1000"></textarea>
    </div>
    <div>
      <button type="submit" class="btn" id="lead-submit">Gửi yêu cầu tư vấn</button>
    </div>
    <p id="lead-msg" class="form-feedback" role="status" aria-live="polite"></p>
  </form>`;
}

function visibleProjectsSorted() {
  return (D.projects || [])
    .filter((p) => !p.hidden)
    .sort((a, b) => Number(Boolean(b.pin)) - Number(Boolean(a.pin)));
}

function homeView() {
  const list = visibleProjectsSorted();
  const groups = [...new Set(list.map((p) => p.group))];
  const heroPrimary = list[0];
  const heroSub1 = list[1];
  const heroSub2 = list[2];

  const heroMedia = heroPrimary
    ? `<div class="hero-visual" aria-hidden="true">
        <div class="hero-img-wrap">
          <img src="${esc(safeHref(heroPrimary.img, true) || '/assets/tflora.jpg')}" alt="" referrerpolicy="no-referrer">
          ${heroPrimary.imgNote ? `<span class="img-scrim-caption">${esc(heroPrimary.imgNote)}</span>` : ''}
        </div>
        <div class="hero-img-side">
          ${heroSub1 ? `<div class="hero-img-wrap"><img src="${esc(safeHref(heroSub1.img, true))}" alt="" referrerpolicy="no-referrer"></div>` : ''}
          ${heroSub2 ? `<div class="hero-img-wrap"><img src="${esc(safeHref(heroSub2.img, true))}" alt="" referrerpolicy="no-referrer"></div>` : ''}
        </div>
      </div>`
    : '';

  const filterButtons = [
    `<button type="button" class="filter-btn${activeGroup === '' ? ' is-active' : ''}" data-filter-group="">Tất cả</button>`,
    ...groups.map(
      (g) =>
        `<button type="button" class="filter-btn${activeGroup === g ? ' is-active' : ''}" data-filter-group="${esc(g)}">${esc(g)}</button>`
    ),
  ].join('');

  return `<section class="hero">
      <div class="hero-copy">
        <div class="hero-kicker">Xuân Thắng · Giải pháp số trên Cloudflare</div>
        <h1>Website và công cụ số gọn nhẹ cho hộ kinh doanh</h1>
        <p class="hero-lead">${esc(D.settings.tagline || 'Xem sản phẩm mẫu, đối chiếu tính năng phù hợp rồi gửi yêu cầu tư vấn theo đúng phạm vi bạn cần.')}</p>
        <div class="hero-actions">
          <a class="btn" href="#/contact">Nhận báo giá</a>
          <a class="text-link" href="#solutions">Xem ${list.length} dự án mẫu</a>
        </div>
      </div>
      ${heroMedia}
    </section>

    <section class="section" id="solutions">
      <div class="section-head">
        <div>
          <h2>Dự án và giải pháp mẫu</h2>
          <p class="muted">Lọc theo nhóm nghiệp vụ hoặc tìm nhanh theo tên giải pháp.</p>
        </div>
      </div>
      <div class="toolbar">
        <div class="filter-tabs" role="group" aria-label="Lọc theo nhóm">${filterButtons}</div>
        <div class="search-wrap">
          <input id="q" type="search" value="${esc(searchQuery)}" placeholder="Tìm giải pháp…" aria-label="Tìm giải pháp">
        </div>
      </div>
      <div class="projects-grid" id="projects-grid">${list.map(projectCard).join('')}</div>
      <div class="empty-state" id="projects-empty" hidden>Không tìm thấy giải pháp phù hợp với bộ lọc hiện tại.</div>
    </section>

    <section class="section">
      <div class="section-head">
        <div>
          <h2>Quy trình triển khai</h2>
          <p class="muted">Rõ ràng từng bước từ lúc trao đổi đến khi bàn giao quyền quản trị.</p>
        </div>
      </div>
      <ol class="process-list">
        <li><span class="process-num tabular">01.</span><h3>Trao đổi nhu cầu</h3><p>Xác định mục tiêu bán hàng, dịch vụ hoặc tự động hóa nội dung.</p></li>
        <li><span class="process-num tabular">02.</span><h3>Chốt mẫu và báo giá</h3><p>Chọn mẫu gần nhất, thống nhất phạm vi và chi phí trước khi làm.</p></li>
        <li><span class="process-num tabular">03.</span><h3>Xây dựng và duyệt thử</h3><p>Triển khai trên Cloudflare, kiểm tra trực tiếp trên điện thoại và máy tính.</p></li>
        <li><span class="process-num tabular">04.</span><h3>Bàn giao và hướng dẫn</h3><p>Chuyển giao mã nguồn, cấu hình tên miền và hướng dẫn sử dụng cơ bản.</p></li>
      </ol>
    </section>

    ${plansSection()}

    <section class="section">
      <div class="section-head">
        <div><h2>Câu hỏi thường gặp</h2></div>
      </div>
      <div class="faq-list">
        <details><summary>Chưa có tên miền hoặc tài khoản Cloudflare thì sao?</summary><p>Bạn sẽ được hướng dẫn đăng ký tên miền đứng tên chính mình và thiết lập tài khoản Cloudflare để chủ động quản lý lâu dài.</p></details>
        <details><summary>Chi phí triển khai được tính thế nào?</summary><p>Mức phí phụ thuộc vào mẫu bạn chọn và các tính năng cần tùy chỉnh thêm (đa ngôn ngữ, quản trị, đồng bộ dữ liệu).</p></details>
        <details><summary>Có thể chỉnh sửa nội dung sau khi bàn giao không?</summary><p>Có. Trang quản trị cho phép cập nhật dự án, gói dịch vụ, bài viết hướng dẫn, thông tin liên hệ và theo dõi yêu cầu tư vấn.</p></details>
      </div>
    </section>`;
}

function projectDetailView(p) {
  const demo = safeHref(p.demo);
  const repo = safeHref(p.repo);
  const mods = (p.mods || []).map((m) => `<li>${esc(m)}</li>`).join('');
  return `<nav class="breadcrumb" aria-label="Đường dẫn">
      <a href="#/">Trang chủ</a> / <a href="#/">Giải pháp</a> / <span>${esc(p.title)}</span>
    </nav>
    <div class="detail-grid">
      <div>${mediaBlock(p, 'detail-media')}</div>
      <div class="detail-panel">
        <div class="meta-line">${esc(p.group)}${p.pin ? ' · Nổi bật' : ''}</div>
        <h1>${esc(p.title)}</h1>
        <p class="muted">${esc(p.desc)}</p>
        <ul class="detail-meta-list">
          <li><span class="detail-meta-label">Kiến trúc</span>${esc(p.arch || 'Chưa cập nhật')}</li>
          <li><span class="detail-meta-label">Phù hợp với</span>${esc(p.fit || 'Chưa cập nhật')}</li>
          <li><span class="detail-meta-label">Tính năng / Module</span><ul class="module-list">${mods}</ul></li>
        </ul>
        <div class="detail-actions">
          <a class="btn" href="#/contact/${esc(p.id)}">Đặt làm mẫu tương tự</a>
          ${demo ? `<a class="btn btn-outline" href="${esc(demo)}" target="_blank" rel="noopener noreferrer">Xem demo</a>` : ''}
          ${repo ? `<a class="btn btn-outline" href="${esc(repo)}" target="_blank" rel="noopener noreferrer">GitHub</a>` : ''}
        </div>
      </div>
    </div>
    ${plansSection()}`;
}

function blogView(slug) {
  const posts = (D.posts || []).filter((x) => x.published);
  if (slug) {
    const post = posts.find((x) => x.id === slug);
    if (post) {
      return `<nav class="breadcrumb" aria-label="Đường dẫn"><a href="#/">Trang chủ</a> / <a href="#/blog">Hướng dẫn</a> / <span>${esc(post.title)}</span></nav>
        <article class="article-body">
          ${post.date ? `<div class="meta-line tabular">${esc(formatDateVi(post.date))}</div>` : ''}
          <h1>${esc(post.title)}</h1>
          <p class="preserve-lines">${esc(post.body)}</p>
          <p style="margin-top:24px"><a class="text-link" href="#/blog">← Quay lại danh sách hướng dẫn</a></p>
        </article>`;
    }
  }
  const items = posts
    .map(
      (x) => `<a class="post-card" href="#/blog/${esc(x.id || '')}">
        ${x.date ? `<div class="meta-line tabular">${esc(formatDateVi(x.date))}</div>` : ''}
        <h2>${esc(x.title)}</h2>
        <p>${esc(x.excerpt || x.body.slice(0, 160))}</p>
      </a>`
    )
    .join('');

  return `<div class="section-head" style="margin-bottom:28px">
      <div>
        <h1>Hướng dẫn</h1>
        <p class="muted">Ghi chú thực tế giúp cá nhân và hộ kinh doanh chọn đúng công cụ và nghiệm thu website gọn gàng.</p>
      </div>
    </div>
    <div class="posts-list">${items || '<div class="empty-state">Chưa có bài viết đã xuất bản.</div>'}</div>`;
}

function contactView(targetId) {
  let preselect = '';
  if (targetId?.startsWith('plan-')) {
    const idx = Number(targetId.slice(5));
    if (D.plans[idx]) preselect = `Gói ${D.plans[idx].name}`;
  } else if (targetId) {
    const found = (D.projects || []).find((p) => p.id === targetId && !p.hidden);
    if (found) preselect = found.title;
  }
  const zaloHref = D.settings.zalo
    ? safeHref(`https://zalo.me/${String(D.settings.zalo).replace(/\D/g, '')}`)
    : '';
  return `<div class="contact-layout">
      <div>
        <h1>Tư vấn và báo giá</h1>
        <p class="muted">Gửi thông tin ngắn gọn về mẫu website hoặc công cụ bạn cần. Thông tin chỉ được dùng để liên hệ phản hồi yêu cầu của bạn.</p>
        <ul class="detail-meta-list" style="margin-top:24px">
          <li><span class="detail-meta-label">Kênh phản hồi</span>${zaloHref ? `<a href="${esc(zaloHref)}" target="_blank" rel="noopener noreferrer">Nhắn Zalo (${esc(D.settings.zalo)})</a>` : 'Điền biểu mẫu bên cạnh để nhận phản hồi'}</li>
          ${D.settings.email ? `<li><span class="detail-meta-label">Email</span><a href="mailto:${esc(D.settings.email)}">${esc(D.settings.email)}</a></li>` : ''}
          <li><span class="detail-meta-label">Pháp lý</span><a href="#/legal">Điều khoản và chính sách bảo mật</a></li>
        </ul>
      </div>
      <div class="form-card">${contactForm(preselect)}</div>
    </div>`;
}

function legalView() {
  const entries = Object.entries(D.pages || {})
    .map(
      ([title, content]) => `<section class="legal-item">
        <h2>${esc(title)}</h2>
        <p class="preserve-lines muted">${esc(content)}</p>
      </section>`
    )
    .join('');
  return `<div style="margin-bottom:28px">
      <h1>Điều khoản và chính sách</h1>
      <p class="muted">Thông tin sử dụng, bảo mật và quy trình bàn giao cho website ${esc(D.settings.domain || 'https://xuanthang.io.vn')}.</p>
    </div>
    <div class="legal-grid">${entries}</div>`;
}

function applyProjectFilters() {
  const grid = $('#projects-grid');
  if (!grid) return;
  const q = searchQuery.trim().toLowerCase();
  let shown = 0;
  grid.querySelectorAll('.project-card').forEach((card) => {
    const matchGroup = !activeGroup || card.dataset.group === activeGroup;
    const matchSearch = !q || (card.dataset.search || '').includes(q);
    const visible = matchGroup && matchSearch;
    card.hidden = !visible;
    if (visible) shown += 1;
  });
  const empty = $('#projects-empty');
  if (empty) empty.hidden = shown > 0;
}

function updateActiveNav(route) {
  const current =
    route === 'plans'
      ? 'plans'
      : route === 'blog'
        ? 'blog'
        : route === 'contact'
          ? 'contact'
          : 'home';
  document.querySelectorAll('[data-nav]').forEach((el) => {
    el.classList.toggle('is-active', el.getAttribute('data-nav') === current);
  });
}

function closeMobileNav() {
  const nav = $('#site-nav');
  const toggle = $('#nav-toggle');
  if (nav && toggle) {
    nav.classList.remove('is-open');
    toggle.setAttribute('aria-expanded', 'false');
  }
}

function render() {
  if (!D) return;
  const [, route = '', id = ''] = location.hash.split('/');
  const appEl = $('#app');

  let html = '';
  let pageTitle = `${D.settings.name} | Website và công cụ số cho hộ kinh doanh`;

  if (route === 'p') {
    const p = (D.projects || []).find((x) => x.id === id && !x.hidden);
    if (p) {
      html = projectDetailView(p);
      pageTitle = `${p.title} | ${D.settings.name}`;
    } else {
      html = `<div class="empty-state"><h2>Không tìm thấy dự án</h2><p>Mẫu bạn mở không tồn tại hoặc đang tạm ẩn.</p><a class="btn btn-primary" href="#/">Quay về trang chủ</a></div>`;
    }
  } else if (route === 'plans') {
    html = `<div style="margin-bottom:8px"><h1>Gói dịch vụ</h1><p class="muted">Lựa chọn linh hoạt cho cá nhân, cửa hàng nhỏ và hộ kinh doanh.</p></div>${plansSection()}`;
    pageTitle = `Gói dịch vụ | ${D.settings.name}`;
  } else if (route === 'blog') {
    html = blogView(id);
    pageTitle = `Hướng dẫn | ${D.settings.name}`;
  } else if (route === 'contact') {
    html = contactView(id);
    pageTitle = `Tư vấn và báo giá | ${D.settings.name}`;
  } else if (route === 'legal') {
    html = legalView();
    pageTitle = `Điều khoản và chính sách | ${D.settings.name}`;
  } else {
    html = homeView();
  }

  document.title = pageTitle;
  appEl.innerHTML = html;
  updateActiveNav(route);
  closeMobileNav();
  wireImageFallbacks();

  const qInput = $('#q');
  if (qInput) {
    qInput.addEventListener('input', () => {
      searchQuery = qInput.value;
      applyProjectFilters();
    });
    document.querySelectorAll('[data-filter-group]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeGroup = btn.getAttribute('data-filter-group') || '';
        document.querySelectorAll('[data-filter-group]').forEach((b) => {
          b.classList.toggle('is-active', b === btn);
        });
        applyProjectFilters();
      });
    });
    applyProjectFilters();
  }

  const form = $('#lead-form');
  if (form) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const msg = $('#lead-msg');
      const submitBtn = $('#lead-submit');
      const payload = Object.fromEntries(new FormData(form));
      const checked = validateLeadInput(payload);
      if (!checked.ok) {
        msg.className = 'form-feedback is-err';
        msg.textContent = checked.error;
        return;
      }
      submitBtn.disabled = true;
      msg.className = 'form-feedback';
      msg.textContent = 'Đang gửi yêu cầu…';
      try {
        const res = await apiFetch('leads', checked.data);
        const data = await res.json().catch(() => ({}));
        if (res.ok) {
          msg.className = 'form-feedback is-ok';
          msg.textContent = 'Đã nhận yêu cầu tư vấn. Cảm ơn bạn đã liên hệ!';
          form.reset();
        } else {
          msg.className = 'form-feedback is-err';
          msg.textContent = data.error || 'Chưa gửi được yêu cầu. Vui lòng thử lại.';
        }
      } catch {
        msg.className = 'form-feedback is-err';
        msg.textContent = 'Không thể kết nối máy chủ. Vui lòng thử lại sau.';
      } finally {
        submitBtn.disabled = false;
      }
    });
  }

  if (route === 'plans') {
    const planAnchor = $('#plans');
    if (planAnchor) planAnchor.style.marginTop = '24px';
  }
  window.scrollTo({ top: 0, behavior: 'auto' });
}

function renderFooter() {
  const s = D.settings || {};
  const zaloHref = s.zalo ? safeHref(`https://zalo.me/${String(s.zalo).replace(/\D/g, '')}`) : '';
  $('#brand').textContent = s.name || 'Xuân Thắng';
  $('#foot').innerHTML = `<div class="container footer-inner">
    <div>© ${new Date().getFullYear()} ${esc(s.name || 'Xuân Thắng')}</div>
    <div class="footer-links">
      <a href="#/">Giải pháp</a>
      <a href="#/plans">Gói dịch vụ</a>
      <a href="#/blog">Hướng dẫn</a>
      <a href="#/legal">Điều khoản & bảo mật</a>
      ${zaloHref ? `<a href="${esc(zaloHref)}" target="_blank" rel="noopener noreferrer">Zalo</a>` : ''}
      ${s.email ? `<a href="mailto:${esc(s.email)}">${esc(s.email)}</a>` : ''}
      <a href="/admin">Quản trị</a>
    </div>
  </div>`;
}

async function init() {
  const toggle = $('#nav-toggle');
  if (toggle) {
    toggle.addEventListener('click', () => {
      const nav = $('#site-nav');
      const open = nav.classList.toggle('is-open');
      toggle.setAttribute('aria-expanded', String(open));
    });
  }

  try {
    D = await loadSiteData();
    renderFooter();
    window.addEventListener('hashchange', render);
    render();
  } catch {
    $('#app').innerHTML = `<div class="empty-state"><h2>Chưa tải được dữ liệu</h2><p>Vui lòng tải lại trang sau ít phút.</p></div>`;
  }
}

init();
