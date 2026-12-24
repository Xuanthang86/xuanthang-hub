import {
  apiFetch,
  esc,
  formatDateVi,
  loadSiteData,
  renderSafeMarkdown,
  safeHref,
  validateLeadInput,
} from './shared.js';

const $ = (s) => document.querySelector(s);
let D = null;
let activeGroup = '';
let searchQuery = '';
let activeBlogCat = '';

function mediaBlock(item, cls = 'card-media', altFallback = 'Hình minh họa') {
  const src = safeHref(item.img, true);
  if (!src) {
    return `<div class="${cls}"><div class="media-fallback">${esc(item.title || altFallback)}</div></div>`;
  }
  const note = item.imgNote ? `<span class="img-scrim-caption">${esc(item.imgNote)}</span>` : '';
  return `<div class="${cls}">
    <img src="${esc(src)}" alt="${esc(item.title || altFallback)}" loading="lazy" referrerpolicy="no-referrer" data-fallback-title="${esc(item.title || altFallback)}">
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

function sortedProjects() {
  return (D.projects || [])
    .filter((p) => !p.hidden && p.status !== 'Tạm ẩn')
    .sort((a, b) => {
      if (Boolean(b.pin) !== Boolean(a.pin)) return Number(Boolean(b.pin)) - Number(Boolean(a.pin));
      return (Number(a.order) || 99) - (Number(b.order) || 99);
    });
}

function sortedSolutions() {
  return (D.solutions || [])
    .filter((s) => s.published !== false)
    .sort((a, b) => (Number(a.order) || 99) - (Number(b.order) || 99));
}

function sortedServices() {
  return (D.services || [])
    .filter((s) => s.published !== false)
    .sort((a, b) => (Number(a.order) || 99) - (Number(b.order) || 99));
}

function sortedPlans() {
  return (D.plans || [])
    .filter((x) => x.published !== false)
    .sort((a, b) => (Number(a.order) || 99) - (Number(b.order) || 99));
}

function updateSeo(title, description) {
  const s = D.settings || {};
  const finalTitle = title || s.seoTitle || `${s.name} | Giải pháp số thiết thực`;
  const finalDesc = description || s.seoDescription || s.tagline || '';
  document.title = finalTitle;
  const setMeta = (sel, val) => {
    const el = document.querySelector(sel);
    if (el && val) el.setAttribute('content', val);
  };
  setMeta('meta[name="description"]', finalDesc);
  setMeta('meta[property="og:title"]', finalTitle);
  setMeta('meta[property="og:description"]', finalDesc);
  setMeta('meta[name="twitter:title"]', finalTitle);
  setMeta('meta[name="twitter:description"]', finalDesc);

  const ld = $('#ld-json');
  if (ld) {
    ld.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: s.name || 'Xuân Thắng',
      url: safeHref(s.domain) || 'https://xuanthang.io.vn',
      description: finalDesc,
      inLanguage: 'vi',
    });
  }
}

function projectCard(p) {
  const demo = safeHref(p.demo);
  const repo = safeHref(p.repo);
  const metaParts = [p.group, p.status || 'Đang phát triển'];
  if (p.pin) metaParts.push('Nổi bật');
  return `<article class="project-card" data-group="${esc(p.group)}" data-search="${esc(`${p.title} ${p.desc} ${p.group} ${p.status}`.toLowerCase())}">
    <a href="#/p/${esc(p.id)}" aria-label="${esc(p.title)}">${mediaBlock(p)}</a>
    <div class="card-body">
      <div class="meta-line">${metaParts.map(esc).join(' · ')}</div>
      <h3 class="card-title"><a href="#/p/${esc(p.id)}">${esc(p.title)}</a></h3>
      <p class="card-desc">${esc(p.desc)}</p>
      <div class="card-actions">
        <a class="text-link" href="#/p/${esc(p.id)}">Xem chi tiết</a>
        ${demo ? `<a class="text-link" href="${esc(demo)}" target="_blank" rel="noopener noreferrer">Trải nghiệm</a>` : ''}
        ${repo ? `<a class="text-link" href="${esc(repo)}" target="_blank" rel="noopener noreferrer">GitHub</a>` : ''}
      </div>
    </div>
  </article>`;
}

function plansSection(compactHeader = false) {
  const plans = sortedPlans();
  const cards = plans
    .map(
      (x) => `<article class="plan-card${x.hot ? ' is-popular' : ''}">
        <div class="plan-kicker">${x.hot ? 'Phổ biến' : ''}</div>
        <h3>${esc(x.name)}</h3>
        ${x.desc ? `<p class="muted" style="font-size:0.9rem;margin-bottom:8px">${esc(x.desc)}</p>` : ''}
        <div class="plan-price tabular">${esc(x.price)}</div>
        <ul class="plan-feature-list">${String(x.features || '')
          .split('\n')
          .map((f) => f.trim())
          .filter(Boolean)
          .map((f) => `<li>${esc(f)}</li>`)
          .join('')}</ul>
        <a class="btn${x.hot ? '' : ' btn-outline'}" href="#/contact/plan-${esc(x.id || '')}">${esc(x.ctaLabel || `Chọn gói ${x.name}`)}</a>
      </article>`
    )
    .join('');

  return `<section class="section${compactHeader ? ' section-top-flush' : ''}" id="plans">
    <div class="section-head">
      <div>
        <h2>Bảng giá và gói dịch vụ</h2>
        <p class="muted">Mức giá có thể cấu hình theo từng phạm vi cụ thể. Các gói hiện để chế độ trao đổi báo giá theo nhu cầu thực tế.</p>
      </div>
    </div>
    <div class="plans-grid plans-grid-4">${cards}</div>
    <p class="cost-note muted">Lưu ý chi phí phát sinh tùy nhu cầu: tên miền riêng hàng năm, chi phí API AI (Gemini/OpenAI/Claude), dịch vụ lưu trữ mở rộng hoặc gói bảo trì sau bàn giao. Hạ tầng Cloudflare Free Tier có hạn mức sử dụng và chính sách có thể thay đổi theo từng thời điểm.</p>
  </section>`;
}

function capabilitiesBlock() {
  const caps = D.capabilities || [];
  return `<section class="section" id="capabilities">
    <div class="section-head">
      <div>
        <h2>Năng lực triển khai</h2>
        <p class="muted">Tập trung vào giải pháp gọn nhẹ, dễ dùng và phù hợp với nguồn lực thực tế của cá nhân, hộ kinh doanh.</p>
      </div>
      <a class="text-link" href="#/about">Tìm hiểu thêm</a>
    </div>
    <div class="cap-grid">
      ${caps
        .map(
          (c, i) => `<article class="cap-item">
            <span class="process-num tabular">${String(i + 1).padStart(2, '0')}.</span>
            <h3>${esc(c.title)}</h3>
            <p class="muted">${esc(c.desc)}</p>
          </article>`
        )
        .join('')}
    </div>
  </section>`;
}

function solutionsPreviewBlock() {
  const list = sortedSolutions();
  return `<section class="section" id="solutions">
    <div class="section-head">
      <div>
        <h2>Giải pháp theo nhu cầu</h2>
        <p class="muted">Mỗi giải pháp được thiết kế xoay quanh nghiệp vụ thực tế, tránh dư thừa tính năng.</p>
      </div>
      <a class="text-link" href="#/solutions">Xem tất cả giải pháp</a>
    </div>
    <div class="solutions-grid">
      ${list
        .map(
          (s) => `<a class="solution-card" href="#/solutions/${esc(s.id)}">
            <h3>${esc(s.title)}</h3>
            <p class="muted">${esc(s.summary)}</p>
            <span class="text-link">Xem chi tiết</span>
          </a>`
        )
        .join('')}
    </div>
  </section>`;
}

function servicesPreviewBlock() {
  const groups = [...new Set(sortedServices().map((s) => s.group))];
  return `<section class="section" id="services">
    <div class="section-head">
      <div>
        <h2>Dịch vụ cung cấp</h2>
        <p class="muted">Từ thiết kế mới, nâng cấp hệ thống đến triển khai trên Cloudflare và hướng dẫn vận hành.</p>
      </div>
      <a class="text-link" href="#/services">Xem chi tiết ${sortedServices().length} dịch vụ</a>
    </div>
    <div class="service-group-strip">
      ${groups
        .map((g) => {
          const items = sortedServices().filter((s) => s.group === g);
          return `<div class="service-group-card">
            <h3>${esc(g)}</h3>
            <ul>${items.map((i) => `<li>${esc(i.title)}</li>`).join('')}</ul>
          </div>`;
        })
        .join('')}
    </div>
  </section>`;
}

function processBlock() {
  const steps = D.process || [];
  return `<section class="section" id="process">
    <div class="section-head">
      <div>
        <h2>Quy trình triển khai</h2>
        <p class="muted">Minh bạch từng bước từ lúc tiếp nhận yêu cầu đến khi bàn giao và hỗ trợ sau triển khai.</p>
      </div>
    </div>
    <ol class="process-list">
      ${steps
        .map(
          (st) => `<li>
            <span class="process-num tabular">${esc(st.step)}.</span>
            <h3>${esc(st.title)}</h3>
            <p>${esc(st.desc)}</p>
          </li>`
        )
        .join('')}
    </ol>
  </section>`;
}

function faqBlock() {
  return `<section class="section" id="faq">
    <div class="section-head"><div><h2>Câu hỏi thường gặp</h2></div></div>
    <div class="faq-list">
      <details><summary>Chưa có tên miền hoặc tài khoản Cloudflare thì sao?</summary><p>Bạn sẽ được hướng dẫn đăng ký tên miền đứng tên chính mình và mở tài khoản Cloudflare riêng để chủ động quản lý lâu dài.</p></details>
      <details><summary>Tôi có thể tự cập nhật sản phẩm và bài viết sau khi bàn giao không?</summary><p>Có. Trang quản trị tiếng Việt (/admin) cho phép bạn chỉnh sửa sản phẩm, giải pháp, dịch vụ, bảng giá, bài viết, hình ảnh và theo dõi khách hàng tiềm năng.</p></details>
      <details><summary>Chi phí vận hành hàng tháng có cao không?</summary><p>Các website quy mô nhỏ ưu tiên dùng Cloudflare Pages, Functions và D1 với gói miễn phí phù hợp. Bạn chỉ trả phí cho tên miền và các dịch vụ tùy chọn như API AI hoặc lưu trữ mở rộng khi thực sự cần.</p></details>
      <details><summary>Các dự án mẫu có dùng chung dữ liệu với website tổng không?</summary><p>Không. T Flora, Autopost, DAD Explore và Wanderer’s Journeys là các hệ thống độc lập; Hub chỉ giới thiệu năng lực và điều hướng đến từng sản phẩm.</p></details>
    </div>
  </section>`;
}

function productsFilterBlock(list) {
  const groups = [...new Set(list.map((p) => p.group))];
  const buttons = [
    `<button type="button" class="filter-btn${activeGroup === '' ? ' is-active' : ''}" data-filter-group="">Tất cả</button>`,
    ...groups.map(
      (g) =>
        `<button type="button" class="filter-btn${activeGroup === g ? ' is-active' : ''}" data-filter-group="${esc(g)}">${esc(g)}</button>`
    ),
  ].join('');
  return `<div class="toolbar">
      <div class="filter-tabs" role="group" aria-label="Lọc theo danh mục">${buttons}</div>
      <div class="search-wrap">
        <input id="q" type="search" value="${esc(searchQuery)}" placeholder="Tìm sản phẩm…" aria-label="Tìm sản phẩm">
      </div>
    </div>
    <div class="projects-grid" id="projects-grid">${list.map(projectCard).join('')}</div>
    <div class="empty-state" id="projects-empty" hidden>Không tìm thấy sản phẩm phù hợp với bộ lọc hiện tại.</div>`;
}

function homeView() {
  const h = D.home || {};
  const list = sortedProjects();
  const visibleMap = new Map((h.sections || []).map((s) => [s.id, s.visible !== false]));
  const isShown = (id) => (visibleMap.has(id) ? visibleMap.get(id) : true);

  const sectionRenderers = {
    capabilities: capabilitiesBlock,
    products: () => `<section class="section" id="products">
      <div class="section-head">
        <div>
          <h2>Sản phẩm đã triển khai</h2>
          <p class="muted">Các dự án thực tế được phát triển độc lập để phục vụ bán hàng, du lịch, marketing và quản trị nội dung.</p>
        </div>
        <a class="text-link" href="#/products">Xem trang sản phẩm</a>
      </div>
      ${productsFilterBlock(list)}
    </section>`,
    solutions: solutionsPreviewBlock,
    services: servicesPreviewBlock,
    process: processBlock,
    plans: () => plansSection(false),
    faq: faqBlock,
  };

  const orderedIds =
    Array.isArray(h.sections) && h.sections.length
      ? h.sections.map((s) => s.id)
      : ['capabilities', 'products', 'solutions', 'services', 'process', 'plans', 'faq'];

  const heroMain = safeHref(h.heroImageMain || '/assets/tflora.jpg', true);
  const heroSub1 = safeHref(h.heroImageSub1 || '/assets/dadexplore.jpg', true);
  const heroSub2 = safeHref(h.heroImageSub2 || '/assets/autopost.jpg', true);

  return `<section class="hero">
      <div class="hero-copy">
        <div class="hero-kicker">${esc(h.heroKicker || 'Xuân Thắng · xuanthang.io.vn')}</div>
        <h1>${esc(h.heroTitle || 'Giải pháp số thiết thực cho cá nhân và hộ kinh doanh.')}</h1>
        <p class="hero-lead">${esc(h.heroLead || 'Thiết kế website, phát triển công cụ số và ứng dụng AI giúp hoạt động kinh doanh trực tuyến thuận tiện, hiệu quả hơn.')}</p>
        <div class="hero-actions">
          <a class="btn" href="#/products">${esc(h.heroPrimaryCta || 'Khám phá sản phẩm')}</a>
          <a class="btn btn-outline" href="#/solutions">${esc(h.heroSecondaryCta || 'Xem giải pháp')}</a>
          <a class="text-link" href="#/contact">${esc(h.heroTertiaryCta || 'Nhận tư vấn')}</a>
        </div>
      </div>
      <div class="hero-visual" aria-hidden="true">
        <div class="hero-img-wrap">
          <img src="${esc(heroMain)}" alt="" referrerpolicy="no-referrer">
          <span class="img-scrim-caption">Hình ảnh minh họa giải pháp</span>
        </div>
        <div class="hero-img-side">
          <div class="hero-img-wrap"><img src="${esc(heroSub1)}" alt="" referrerpolicy="no-referrer"></div>
          <div class="hero-img-wrap"><img src="${esc(heroSub2)}" alt="" referrerpolicy="no-referrer"></div>
        </div>
      </div>
    </section>
    ${orderedIds.filter((id) => isShown(id) && sectionRenderers[id]).map((id) => sectionRenderers[id]()).join('')}`;
}

function productsPageView() {
  const list = sortedProjects();
  return `<div class="page-intro">
      <h1>Sản phẩm đã triển khai</h1>
      <p class="muted">Mỗi dự án dưới đây là một hệ thống độc lập. Chỉ các đường dẫn demo đã xác minh mới được hiển thị nút trải nghiệm.</p>
    </div>
    ${productsFilterBlock(list)}`;
}

function projectDetailView(p) {
  const demo = safeHref(p.demo);
  const repo = safeHref(p.repo);
  const mods = (p.mods || []).map((m) => `<li>${esc(m)}</li>`).join('');
  return `<nav class="breadcrumb" aria-label="Đường dẫn">
      <a href="#/">Trang chủ</a> / <a href="#/products">Sản phẩm</a> / <span>${esc(p.title)}</span>
    </nav>
    <div class="detail-grid">
      <div>${mediaBlock(p, 'detail-media')}</div>
      <div class="detail-panel">
        <div class="meta-line">${esc(p.group)} · ${esc(p.status || 'Đang phát triển')}${p.pin ? ' · Nổi bật' : ''}</div>
        <h1>${esc(p.title)}</h1>
        <p class="muted">${esc(p.detail || p.desc)}</p>
        <ul class="detail-meta-list">
          <li><span class="detail-meta-label">Công nghệ / Kiến trúc</span>${esc(p.arch || 'Chưa cập nhật')}</li>
          <li><span class="detail-meta-label">Đối tượng phù hợp</span>${esc(p.fit || 'Chưa cập nhật')}</li>
          <li><span class="detail-meta-label">Tính năng nổi bật</span><ul class="module-list">${mods}</ul></li>
        </ul>
        <div class="detail-actions">
          <a class="btn" href="#/contact/project-${esc(p.id)}">Tư vấn mẫu tương tự</a>
          ${demo ? `<a class="btn btn-outline" href="${esc(demo)}" target="_blank" rel="noopener noreferrer">Trải nghiệm sản phẩm</a>` : ''}
          ${repo ? `<a class="btn btn-outline" href="${esc(repo)}" target="_blank" rel="noopener noreferrer">GitHub</a>` : ''}
        </div>
      </div>
    </div>
    ${plansSection(false)}`;
}

function solutionsPageView(slug) {
  const list = sortedSolutions();
  if (slug) {
    const s = list.find((x) => x.id === slug);
    if (s) {
      return `<nav class="breadcrumb" aria-label="Đường dẫn"><a href="#/">Trang chủ</a> / <a href="#/solutions">Giải pháp</a> / <span>${esc(s.title)}</span></nav>
        <div class="detail-grid">
          <div>${mediaBlock(s, 'detail-media')}</div>
          <div class="detail-panel">
            <h1>${esc(s.title)}</h1>
            <p class="muted">${esc(s.benefits || s.summary)}</p>
            <ul class="detail-meta-list">
              <li><span class="detail-meta-label">Chức năng bao gồm</span><ul class="module-list">${(s.features || []).map((f) => `<li>${esc(f)}</li>`).join('')}</ul></li>
              <li><span class="detail-meta-label">Đối tượng phù hợp</span>${esc(s.fit)}</li>
              <li><span class="detail-meta-label">Phạm vi triển khai</span>${esc(s.scope)}</li>
            </ul>
            <div class="detail-actions">
              <a class="btn" href="#/contact/solution-${esc(s.id)}">Nhận tư vấn giải pháp này</a>
              <a class="btn btn-outline" href="#/solutions">Xem giải pháp khác</a>
            </div>
          </div>
        </div>`;
    }
  }
  return `<div class="page-intro">
      <h1>Giải pháp</h1>
      <p class="muted">Các nhóm giải pháp số có thể điều chỉnh linh hoạt cho cá nhân, hộ kinh doanh và doanh nghiệp nhỏ.</p>
    </div>
    <div class="solutions-grid solutions-grid-wide">
      ${list
        .map(
          (s) => `<article class="project-card">
            <a href="#/solutions/${esc(s.id)}">${mediaBlock(s)}</a>
            <div class="card-body">
              <h2 style="font-size:1.25rem"><a href="#/solutions/${esc(s.id)}" style="color:var(--ink);text-decoration:none">${esc(s.title)}</a></h2>
              <p class="card-desc">${esc(s.summary)}</p>
              <div class="card-actions">
                <a class="text-link" href="#/solutions/${esc(s.id)}">Xem chi tiết</a>
                <a class="text-link" href="#/contact/solution-${esc(s.id)}">Nhận tư vấn</a>
              </div>
            </div>
          </article>`
        )
        .join('')}
    </div>`;
}

function servicesPageView() {
  const list = sortedServices();
  const groups = [...new Set(list.map((s) => s.group))];
  return `<div class="page-intro">
      <h1>Dịch vụ</h1>
      <p class="muted">Phạm vi công việc rõ ràng, ưu tiên tính thực tiễn và chỉ triển khai các tích hợp khi có đủ quyền và điều kiện kỹ thuật hợp lệ.</p>
    </div>
    ${groups
      .map((g) => {
        const items = list.filter((s) => s.group === g);
        return `<section class="service-section">
          <h2>${esc(g)}</h2>
          <div class="services-list">
            ${items
              .map(
                (i) => `<article class="service-row">
                  <div>
                    <h3>${esc(i.title)}</h3>
                    <p class="muted">${esc(i.desc)}</p>
                    <p class="field-hint">${esc(i.scope)}</p>
                  </div>
                  <a class="btn btn-outline btn-sm" href="#/contact/service-${esc(i.id)}">Đăng ký tư vấn</a>
                </article>`
              )
              .join('')}
          </div>
        </section>`;
      })
      .join('')}`;
}

function blogView(slug) {
  const posts = (D.posts || []).filter((x) => x.published);
  if (slug) {
    const post = posts.find((x) => x.id === slug);
    if (post) {
      updateSeo(post.seoTitle || post.title, post.seoDescription || post.excerpt);
      return `<nav class="breadcrumb" aria-label="Đường dẫn"><a href="#/">Trang chủ</a> / <a href="#/blog">Kiến thức</a> / <span>${esc(post.title)}</span></nav>
        <article class="article-body">
          ${post.img ? `<div class="article-cover">${mediaBlock({ img: post.img, title: post.title }, 'detail-media')}</div>` : ''}
          <div class="meta-line tabular">${esc(post.category || 'Kiến thức website')}${post.date ? ` · ${esc(formatDateVi(post.date))}` : ''}</div>
          <h1>${esc(post.title)}</h1>
          <div class="prose">${renderSafeMarkdown(post.body)}</div>
          <p style="margin-top:28px"><a class="text-link" href="#/blog">← Quay lại chuyên mục Kiến thức</a></p>
        </article>`;
    }
  }
  const cats = [...new Set(posts.map((x) => x.category || 'Kiến thức website'))];
  const filtered = activeBlogCat ? posts.filter((x) => (x.category || 'Kiến thức website') === activeBlogCat) : posts;
  const catButtons = [
    `<button type="button" class="filter-btn${activeBlogCat === '' ? ' is-active' : ''}" data-blog-cat="">Tất cả</button>`,
    ...cats.map(
      (c) => `<button type="button" class="filter-btn${activeBlogCat === c ? ' is-active' : ''}" data-blog-cat="${esc(c)}">${esc(c)}</button>`
    ),
  ].join('');

  return `<div class="page-intro">
      <h1>Kiến thức và hướng dẫn</h1>
      <p class="muted">Chia sẻ thực tế về website, quản trị, kinh doanh online, chi phí hạ tầng Cloudflare và công cụ số.</p>
    </div>
    <div class="toolbar"><div class="filter-tabs" role="group" aria-label="Lọc chuyên mục">${catButtons}</div></div>
    <div class="posts-list">
      ${
        filtered
          .map(
            (x) => `<a class="post-card post-card-row" href="#/blog/${esc(x.id || '')}">
              ${x.img ? `<div class="post-thumb">${mediaBlock({ img: x.img, title: x.title }, 'card-media')}</div>` : ''}
              <div>
                <div class="meta-line tabular">${esc(x.category || 'Kiến thức website')}${x.date ? ` · ${esc(formatDateVi(x.date))}` : ''}</div>
                <h2>${esc(x.title)}</h2>
                <p>${esc(x.excerpt || '')}</p>
              </div>
            </a>`
          )
          .join('') || '<div class="empty-state">Chưa có bài viết trong chuyên mục này.</div>'
      }
    </div>`;
}

function aboutView() {
  const s = D.settings || {};
  return `<div class="page-intro">
      <h1>Giới thiệu ${esc(s.name || 'Xuân Thắng')}</h1>
      <p class="muted">${esc(s.tagline || 'Giải pháp số thiết thực cho cá nhân và hộ kinh doanh.')}</p>
    </div>
    <div class="about-grid">
      <div class="legal-item">
        <h2>Định hướng phát triển</h2>
        <p>Giúp cá nhân, hộ kinh doanh và doanh nghiệp nhỏ dễ dàng xây dựng website, giới thiệu sản phẩm, bán hàng, quảng bá thương hiệu và ứng dụng công nghệ số vào vận hành thực tế.</p>
        <p class="muted">Thay vì sử dụng số liệu chưa kiểm chứng, năng lực được thể hiện trực tiếp qua các sản phẩm mã nguồn và giải pháp thực tế như T Flora, Autopost, DAD Explore và Wanderer’s Journeys.</p>
      </div>
      <div class="legal-item">
        <h2>Ba giá trị cốt lõi</h2>
        <ul class="module-list">
          <li>Năng lực thực tế thông qua sản phẩm đã xây dựng.</li>
          <li>Giải pháp và phạm vi dịch vụ rõ ràng, sát nhu cầu.</li>
          <li>Minh bạch chi phí, thuận tiện trong bàn giao và hỗ trợ.</li>
        </ul>
      </div>
    </div>
    ${capabilitiesBlock()}
    ${processBlock()}`;
}

function contactView(target) {
  let preselect = 'Tư vấn chung';
  if (target?.startsWith('plan-')) {
    const x = (D.plans || []).find((p) => p.id === target.slice(5));
    if (x) preselect = `Gói ${x.name}`;
  } else if (target?.startsWith('project-')) {
    const p = (D.projects || []).find((x) => x.id === target.slice(8));
    if (p) preselect = p.title;
  } else if (target?.startsWith('solution-')) {
    const sl = (D.solutions || []).find((x) => x.id === target.slice(9));
    if (sl) preselect = `Giải pháp: ${sl.title}`;
  } else if (target?.startsWith('service-')) {
    const sv = (D.services || []).find((x) => x.id === target.slice(8));
    if (sv) preselect = `Dịch vụ: ${sv.title}`;
  }

  const s = D.settings || {};
  const zaloHref = s.zalo ? safeHref(`https://zalo.me/${String(s.zalo).replace(/\D/g, '')}`) : '';
  const fbHref = safeHref(s.facebook);
  const options = [
    'Tư vấn chung',
    ...sortedProjects().map((p) => p.title),
    ...sortedSolutions().map((sl) => `Giải pháp: ${sl.title}`),
    ...sortedServices().map((sv) => `Dịch vụ: ${sv.title}`),
    ...sortedPlans().map((x) => `Gói ${x.name}`),
  ];

  return `<div class="contact-layout">
      <div>
        <h1>Liên hệ và nhận tư vấn</h1>
        <p class="muted">Chỉ cần điền họ tên, một kênh liên hệ chính và nhu cầu ngắn gọn. Các trường khác không bắt buộc.</p>
        <ul class="detail-meta-list" style="margin-top:24px">
          ${s.phone ? `<li><span class="detail-meta-label">Điện thoại</span><a href="tel:${esc(String(s.phone).replace(/[^+\d]/g, ''))}">${esc(s.phone)}</a></li>` : ''}
          ${zaloHref ? `<li><span class="detail-meta-label">Zalo</span><a href="${esc(zaloHref)}" target="_blank" rel="noopener noreferrer">Nhắn Zalo (${esc(s.zalo)})</a></li>` : ''}
          ${s.email ? `<li><span class="detail-meta-label">Email</span><a href="mailto:${esc(s.email)}">${esc(s.email)}</a></li>` : ''}
          ${fbHref ? `<li><span class="detail-meta-label">Facebook</span><a href="${esc(fbHref)}" target="_blank" rel="noopener noreferrer">Trang Facebook</a></li>` : ''}
          ${s.address ? `<li><span class="detail-meta-label">Địa chỉ</span>${esc(s.address)}</li>` : ''}
          <li><span class="detail-meta-label">Cam kết dữ liệu</span><a href="#/legal">Xem chính sách bảo mật</a></li>
        </ul>
      </div>
      <div class="form-card">
        <form id="lead-form" class="stack-form" novalidate>
          <div class="form-row-2">
            <div class="field">
              <label for="lead-name">Họ và tên *</label>
              <input id="lead-name" name="name" type="text" required maxlength="120" placeholder="Ví dụ: Nguyễn Minh Anh" autocomplete="name">
            </div>
            <div class="field">
              <label for="lead-phone">Số điện thoại / Liên hệ chính *</label>
              <input id="lead-phone" name="phone" type="text" required maxlength="40" placeholder="Ví dụ: 0901234567" autocomplete="tel">
            </div>
          </div>
          <div class="form-row-2">
            <div class="field">
              <label for="lead-zalo">Zalo (tùy chọn)</label>
              <input id="lead-zalo" name="zalo" type="text" maxlength="40" placeholder="Số Zalo nếu khác SĐT">
            </div>
            <div class="field">
              <label for="lead-email">Email (tùy chọn)</label>
              <input id="lead-email" name="email" type="email" maxlength="160" placeholder="email@domain.com" autocomplete="email">
            </div>
          </div>
          <div class="form-row-2">
            <div class="field">
              <label for="lead-type">Đối tượng</label>
              <select id="lead-type" name="customer_type">
                <option value="Cá nhân kinh doanh">Cá nhân kinh doanh</option>
                <option value="Hộ kinh doanh">Hộ kinh doanh</option>
                <option value="Doanh nghiệp nhỏ">Doanh nghiệp nhỏ</option>
                <option value="Khác">Khác</option>
              </select>
            </div>
            <div class="field">
              <label for="lead-industry">Lĩnh vực (tùy chọn)</label>
              <input id="lead-industry" name="industry" type="text" maxlength="120" placeholder="Ví dụ: Hoa tươi, du lịch, bán lẻ">
            </div>
          </div>
          <div class="field">
            <label for="lead-pick">Dịch vụ / sản phẩm quan tâm</label>
            <select id="lead-pick" name="pick">
              ${options.map((opt) => `<option value="${esc(opt)}"${opt === preselect ? ' selected' : ''}>${esc(opt)}</option>`).join('')}
            </select>
          </div>
          <div class="form-row-2">
            <div class="field">
              <label for="lead-budget">Ngân sách dự kiến (không bắt buộc)</label>
              <select id="lead-budget" name="budget">
                <option value="">Chưa xác định</option>
                <option value="Dưới 5 triệu">Dưới 5 triệu</option>
                <option value="5 – 15 triệu">5 – 15 triệu</option>
                <option value="15 – 30 triệu">15 – 30 triệu</option>
                <option value="Trên 30 triệu">Trên 30 triệu</option>
              </select>
            </div>
            <div class="field">
              <label for="lead-timeline">Thời gian dự kiến</label>
              <select id="lead-timeline" name="timeline">
                <option value="Trao đổi thêm">Trao đổi thêm</option>
                <option value="Trong 2 tuần">Trong 2 tuần</option>
                <option value="Trong 1 tháng">Trong 1 tháng</option>
                <option value="Trong 1–3 tháng">Trong 1–3 tháng</option>
              </select>
            </div>
          </div>
          <div class="field">
            <label for="lead-note">Mô tả ngắn nhu cầu</label>
            <textarea id="lead-note" name="note" maxlength="1500" placeholder="Bạn đang bán gì, cần tính năng nào hoặc gặp vướng mắc gì?"></textarea>
          </div>
          <label class="checkbox-row">
            <input type="checkbox" name="consent" id="lead-consent" checked>
            <span>Tôi đồng ý với <a href="#/legal">chính sách bảo mật</a> để nhận phản hồi tư vấn.</span>
          </label>
          <div><button type="submit" class="btn" id="lead-submit">Gửi yêu cầu tư vấn</button></div>
          <p id="lead-msg" class="form-feedback" role="status" aria-live="polite"></p>
        </form>
      </div>
    </div>`;
}

function legalView() {
  return `<div class="page-intro">
      <h1>Điều khoản và chính sách</h1>
      <p class="muted">Quy định sử dụng, bảo mật thông tin và nguyên tắc bàn giao trên ${esc(D.settings.domain || 'https://xuanthang.io.vn')}.</p>
    </div>
    <div class="legal-grid">
      ${Object.entries(D.pages || {})
        .map(
          ([title, content]) => `<section class="legal-item"><h2>${esc(title)}</h2><p class="preserve-lines muted">${esc(content)}</p></section>`
        )
        .join('')}
    </div>`;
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
  const key =
    route === 'p' || route === 'products'
      ? 'products'
      : ['solutions', 'services', 'plans', 'blog', 'about', 'contact'].includes(route)
        ? route
        : 'home';
  document.querySelectorAll('[data-nav]').forEach((el) => {
    el.classList.toggle('is-active', el.getAttribute('data-nav') === key);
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

  if (route === 'products') {
    html = productsPageView();
    updateSeo(`Sản phẩm | ${D.settings.name}`);
  } else if (route === 'p') {
    const p = sortedProjects().find((x) => x.id === id);
    if (p) {
      html = projectDetailView(p);
      updateSeo(`${p.title} | ${D.settings.name}`, p.desc);
    } else {
      html = `<div class="empty-state"><h2>Không tìm thấy sản phẩm</h2><p>Sản phẩm không tồn tại hoặc đang tạm ẩn.</p><a class="btn btn-primary" href="#/products">Quay lại danh sách</a></div>`;
    }
  } else if (route === 'solutions') {
    html = solutionsPageView(id);
    updateSeo(`Giải pháp | ${D.settings.name}`);
  } else if (route === 'services') {
    html = servicesPageView();
    updateSeo(`Dịch vụ | ${D.settings.name}`);
  } else if (route === 'plans') {
    html = plansSection(true);
    updateSeo(`Bảng giá | ${D.settings.name}`);
  } else if (route === 'blog') {
    html = blogView(id);
    if (!id) updateSeo(`Kiến thức và hướng dẫn | ${D.settings.name}`);
  } else if (route === 'about') {
    html = aboutView();
    updateSeo(`Giới thiệu | ${D.settings.name}`);
  } else if (route === 'contact') {
    html = contactView(id);
    updateSeo(`Liên hệ tư vấn | ${D.settings.name}`);
  } else if (route === 'legal') {
    html = legalView();
    updateSeo(`Điều khoản và bảo mật | ${D.settings.name}`);
  } else {
    html = homeView();
    updateSeo();
  }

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
        document.querySelectorAll('[data-filter-group]').forEach((b) => b.classList.toggle('is-active', b === btn));
        applyProjectFilters();
      });
    });
    applyProjectFilters();
  }

  document.querySelectorAll('[data-blog-cat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeBlogCat = btn.getAttribute('data-blog-cat') || '';
      render();
    });
  });

  const form = $('#lead-form');
  if (form) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const msg = $('#lead-msg');
      const submitBtn = $('#lead-submit');
      const fd = new FormData(form);
      const rawPayload = {
        name: fd.get('name'),
        phone: fd.get('phone'),
        contact: fd.get('phone') || fd.get('zalo') || fd.get('email'),
        zalo: fd.get('zalo'),
        email: fd.get('email'),
        customer_type: fd.get('customer_type'),
        industry: fd.get('industry'),
        pick: fd.get('pick'),
        budget: fd.get('budget'),
        timeline: fd.get('timeline'),
        note: fd.get('note'),
        consent: form.querySelector('#lead-consent')?.checked === true,
      };
      const checked = validateLeadInput(rawPayload);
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

  window.scrollTo({ top: 0, behavior: 'auto' });
}

function renderFooter() {
  const s = D.settings || {};
  const zaloHref = s.zalo ? safeHref(`https://zalo.me/${String(s.zalo).replace(/\D/g, '')}`) : '';
  const fbHref = safeHref(s.facebook);
  const brand = $('#brand');
  brand.textContent = s.name || 'Xuân Thắng';
  $('#foot').innerHTML = `<div class="container footer-inner">
    <div>
      <strong>${esc(s.name || 'Xuân Thắng')}</strong>
      <div class="field-hint">${esc(s.footerNote || 'Giải pháp website và công cụ số triển khai trên Cloudflare.')}</div>
    </div>
    <div class="footer-links">
      <a href="#/products">Sản phẩm</a>
      <a href="#/solutions">Giải pháp</a>
      <a href="#/services">Dịch vụ</a>
      <a href="#/plans">Bảng giá</a>
      <a href="#/blog">Kiến thức</a>
      <a href="#/legal">Chính sách</a>
      ${zaloHref ? `<a href="${esc(zaloHref)}" target="_blank" rel="noopener noreferrer">Zalo</a>` : ''}
      ${fbHref ? `<a href="${esc(fbHref)}" target="_blank" rel="noopener noreferrer">Facebook</a>` : ''}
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
