import { DEFAULT_BRAND, esc, formatDateVi, renderSafeMarkdown, safeHref } from '../shared.js';
import { iconForCapability, iconForServiceGroup, iconForSolution, icons } from './icons.js';

export function statusBadge(status) {
  const s = String(status || 'Đang phát triển');
  if (s === 'Đã triển khai' || s === 'Đang vận hành') {
    return `<span class="badge badge-success">${esc(s)}</span>`;
  }
  if (s === 'Đang phát triển' || s === 'Đang thử nghiệm') {
    return `<span class="badge badge-warning">${esc(s)}</span>`;
  }
  return `<span class="badge badge-neutral">${esc(s)}</span>`;
}

export function mediaBlock(item, cls = 'card-media', altFallback = 'Hình minh họa giải pháp', eager = false) {
  const src = safeHref(item.img, true);
  if (!src) {
    return `<div class="${cls}"><div class="media-fallback">${esc(item.title || altFallback)}</div></div>`;
  }
  const alt = `${item.title || altFallback}${item.imgNote ? ` (${item.imgNote.toLowerCase()})` : ''}`;
  const note = item.imgNote ? `<span class="img-scrim-caption">${esc(item.imgNote)}</span>` : '';
  const badges = item.mediaBadges || '';
  return `<div class="${cls}">
    <img src="${esc(src)}" alt="${esc(alt)}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async" referrerpolicy="no-referrer" data-fallback-title="${esc(item.title || altFallback)}">
    ${badges}
    ${note}
  </div>`;
}

export function sortedProjects(D) {
  return (D.projects || [])
    .filter((p) => !p.hidden && p.status !== 'Tạm ẩn')
    .sort((a, b) => {
      if (Boolean(b.pin) !== Boolean(a.pin)) return Number(Boolean(b.pin)) - Number(Boolean(a.pin));
      return (Number(a.order) || 99) - (Number(b.order) || 99);
    });
}

export function sortedSolutions(D) {
  return (D.solutions || [])
    .filter((s) => s.published !== false)
    .sort((a, b) => (Number(a.order) || 99) - (Number(b.order) || 99));
}

export function sortedServices(D) {
  return (D.services || [])
    .filter((s) => s.published !== false)
    .sort((a, b) => (Number(a.order) || 99) - (Number(b.order) || 99));
}

export function sortedPlans(D) {
  return (D.plans || [])
    .filter((x) => x.published !== false)
    .sort((a, b) => (Number(a.order) || 99) - (Number(b.order) || 99));
}

export function projectCard(p) {
  const demo = safeHref(p.demo);
  const badgeOverlay = `<div class="card-media-badges">
    ${statusBadge(p.status)}
    ${p.pin ? '<span class="badge badge-blue badge-no-dot">Nổi bật</span>' : ''}
  </div>`;
  const modPreview = (p.mods || []).slice(0, 3);

  return `<article class="project-card${p.pin ? ' is-featured' : ''}" data-group="${esc(p.group)}" data-search="${esc(`${p.title} ${p.desc} ${p.group} ${p.status}`.toLowerCase())}">
    <a class="card-media-link" href="/p/${esc(p.id)}" aria-label="Xem chi tiết ${esc(p.title)}">
      ${mediaBlock({ ...p, mediaBadges: badgeOverlay }, 'card-media')}
    </a>
    <div class="card-body">
      <div class="card-meta-row">
        <span class="card-group-label">${esc(p.group)}</span>
      </div>
      <h3 class="card-title"><a href="/p/${esc(p.id)}">${esc(p.title)}</a></h3>
      <p class="card-desc">${esc(p.desc)}</p>
      ${modPreview.length ? `<ul class="card-fit-list">${modPreview.map((m) => `<li>${esc(m)}</li>`).join('')}</ul>` : ''}
      <div class="card-actions">
        <a class="text-link" href="/p/${esc(p.id)}">Khám phá dự án ${icons.arrowRight(14)}</a>
        ${demo ? `<a class="btn btn-sm btn-primary" href="${esc(demo)}" target="_blank" rel="noopener noreferrer">Xem website ${icons.external(14)}</a>` : ''}
      </div>
    </div>
  </article>`;
}

export function productsFilterBlock(list, activeGroup, searchQuery) {
  const groups = [...new Set(list.map((p) => p.group))];
  const chips = [
    `<button type="button" class="filter-btn${activeGroup === '' ? ' is-active' : ''}" data-filter-group="">Tất cả (${list.length})</button>`,
    ...groups.map((g) => {
      const count = list.filter((x) => x.group === g).length;
      return `<button type="button" class="filter-btn${activeGroup === g ? ' is-active' : ''}" data-filter-group="${esc(g)}">${esc(g)} (${count})</button>`;
    }),
  ].join('');
  return `<div class="toolbar">
      <div class="filter-chips" role="group" aria-label="Lọc theo nhóm sản phẩm">${chips}</div>
      <div class="search-wrap">
        ${icons.search(16)}
        <input id="q" type="search" value="${esc(searchQuery)}" placeholder="Tìm sản phẩm…" aria-label="Tìm sản phẩm">
      </div>
    </div>
    <div class="projects-grid" id="projects-grid">${list.map(projectCard).join('')}</div>
    <div class="empty-state" id="projects-empty" hidden>Không tìm thấy sản phẩm phù hợp với bộ lọc hiện tại.</div>`;
}

export function capabilitiesBlock(D) {
  const caps = D.capabilities || [];
  return `<section class="section" id="capabilities">
    <div class="section-head">
      <div>
        <span class="section-kicker">Năng lực cốt lõi</span>
        <h2>Giải pháp gọn nhẹ, dễ vận hành</h2>
        <p class="muted">Tập trung đúng nghiệp vụ thực tế của cá nhân, hộ kinh doanh và doanh nghiệp nhỏ.</p>
      </div>
      <a class="text-link" href="/about">Tìm hiểu thêm ${icons.arrowRight(14)}</a>
    </div>
    <div class="cap-grid">
      ${caps
        .map(
          (c, i) => `<article class="cap-card">
            <div class="cap-card-head">
              <span class="icon-box">${iconForCapability(i)}</span>
              <span class="cap-num tabular">${String(i + 1).padStart(2, '0')}</span>
            </div>
            <h3>${esc(c.title)}</h3>
            <p>${esc(c.desc)}</p>
          </article>`
        )
        .join('')}
    </div>
  </section>`;
}

export function solutionsPreviewBlock(D) {
  const list = sortedSolutions(D);
  return `<section class="section" id="solutions">
    <div class="section-head">
      <div>
        <span class="section-kicker">Giải pháp theo nhu cầu</span>
        <h2>Lựa chọn đúng mô hình kinh doanh</h2>
        <p class="muted">Mỗi giải pháp xoay quanh hành trình khách hàng thực tế, tránh dư thừa tính năng.</p>
      </div>
      <a class="text-link" href="/solutions">Xem tất cả giải pháp ${icons.arrowRight(14)}</a>
    </div>
    <div class="solutions-grid">
      ${list
        .map(
          (s) => `<a class="solution-card" href="/solutions/${esc(s.id)}">
            <span class="icon-box">${iconForSolution(s.id)}</span>
            <h3>${esc(s.title)}</h3>
            <p>${esc(s.summary)}</p>
            <div class="solution-card-meta">Phù hợp: ${esc(s.fit)}</div>
            <span class="text-link">Xem chi tiết ${icons.arrowRight(14)}</span>
          </a>`
        )
        .join('')}
    </div>
  </section>`;
}

export function servicesPreviewBlock(D) {
  const list = sortedServices(D);
  const groups = [...new Set(list.map((s) => s.group))];
  return `<section class="section" id="services">
    <div class="section-head">
      <div>
        <span class="section-kicker">Dịch vụ triển khai</span>
        <h2>Đồng hành từ thiết kế đến vận hành</h2>
        <p class="muted">Phạm vi công việc rõ ràng, chia theo từng nhóm hạng mục dễ theo dõi.</p>
      </div>
      <a class="text-link" href="/services">Xem chi tiết ${list.length} dịch vụ ${icons.arrowRight(14)}</a>
    </div>
    <div class="service-group-grid">
      ${groups
        .map((g) => {
          const items = list.filter((s) => s.group === g);
          return `<div class="service-group-card">
            <div class="service-group-head">
              <span class="icon-box icon-box-sm">${iconForServiceGroup(g)}</span>
              <h3>${esc(g)}</h3>
            </div>
            <ul>${items.map((i) => `<li><span>${esc(i.title)}</span></li>`).join('')}</ul>
          </div>`;
        })
        .join('')}
    </div>
  </section>`;
}

export function plansSection(D, compactHeader = false) {
  const plans = sortedPlans(D);
  const cards = plans
    .map(
      (x) => `<article class="plan-card${x.hot ? ' is-popular' : ''}">
        <div class="plan-kicker">${x.hot ? '<span class="badge badge-accent badge-no-dot">Được chọn nhiều</span>' : ''}</div>
        <h3>${esc(x.name)}</h3>
        ${x.desc ? `<p class="muted" style="font-size:0.9rem;margin-bottom:8px">${esc(x.desc)}</p>` : ''}
        <div class="plan-price tabular">${esc(x.price)}</div>
        <ul class="plan-feature-list">${String(x.features || '')
          .split('\n')
          .map((f) => f.trim())
          .filter(Boolean)
          .map((f) => `<li>${esc(f)}</li>`)
          .join('')}</ul>
        <a class="btn${x.hot ? ' btn-primary' : ' btn-outline'}" href="/contact/plan-${esc(x.id || '')}">${esc(x.ctaLabel || `Chọn gói ${x.name}`)}</a>
      </article>`
    )
    .join('');

  return `<section class="section${compactHeader ? ' section-top-flush' : ''}" id="plans">
    <div class="section-head">
      <div>
        <span class="section-kicker">Chi phí minh bạch</span>
        <h2>Bảng giá và gói dịch vụ</h2>
        <p class="muted">Các gói hiện để chế độ trao đổi báo giá theo phạm vi thực tế, tránh phát sinh tính năng không cần thiết.</p>
      </div>
    </div>
    <div class="plans-grid">${cards}</div>
    <div class="cost-note">
      <strong>Lưu ý chi phí tùy chọn:</strong> Tên miền riêng hàng năm, chi phí API AI (Gemini/OpenAI/Claude), dịch vụ lưu trữ mở rộng hoặc gói bảo trì sau bàn giao. Hạ tầng Cloudflare Free Tier có hạn mức sử dụng và chính sách có thể thay đổi theo từng thời điểm.
    </div>
  </section>`;
}

export function processBlock(D) {
  const steps = D.process || [];
  return `<section class="section" id="process">
    <div class="section-head">
      <div>
        <span class="section-kicker">Cách làm việc</span>
        <h2>Quy trình triển khai 8 bước rõ ràng</h2>
        <p class="muted">Minh bạch từng giai đoạn từ khảo sát, thiết kế, phát triển đến bàn giao và hỗ trợ.</p>
      </div>
    </div>
    <ol class="process-grid">
      ${steps
        .map(
          (st) => `<li class="process-step">
            <span class="process-step-num tabular">${esc(st.step)}</span>
            <h3>${esc(st.title)}</h3>
            <p>${esc(st.desc)}</p>
          </li>`
        )
        .join('')}
    </ol>
  </section>`;
}

export function faqBlock() {
  return `<section class="section" id="faq">
    <div class="section-head">
      <div>
        <span class="section-kicker">Giải đáp nhanh</span>
        <h2>Câu hỏi thường gặp</h2>
      </div>
    </div>
    <div class="faq-list">
      <details class="faq-item"><summary>Chưa có tên miền hoặc tài khoản Cloudflare thì sao?</summary><p class="faq-answer">Bạn sẽ được hướng dẫn đăng ký tên miền đứng tên chính mình và mở tài khoản Cloudflare riêng để chủ động quản lý lâu dài.</p></details>
      <details class="faq-item"><summary>Tôi có thể tự cập nhật sản phẩm và bài viết sau khi bàn giao không?</summary><p class="faq-answer">Có. Trang quản trị tiếng Việt (/admin) cho phép bạn chỉnh sửa sản phẩm, giải pháp, dịch vụ, bảng giá, bài viết, hình ảnh và theo dõi khách hàng tiềm năng.</p></details>
      <details class="faq-item"><summary>Chi phí vận hành hàng tháng có cao không?</summary><p class="faq-answer">Các website quy mô nhỏ ưu tiên dùng Cloudflare Pages, Functions và D1 với gói miễn phí phù hợp. Bạn chỉ trả phí cho tên miền và các dịch vụ tùy chọn như API AI hoặc lưu trữ mở rộng khi thực sự cần.</p></details>
      <details class="faq-item"><summary>Các dự án mẫu có dùng chung dữ liệu với website tổng không?</summary><p class="faq-answer">Không. T Flora, Autopost, DAD Explore và Wanderer’s Journeys là các hệ thống độc lập; nền tảng chỉ giới thiệu năng lực và điều hướng trực tiếp đến từng sản phẩm.</p></details>
    </div>
  </section>`;
}

export function notFoundView() {
  return `<section class="notfound-card" aria-labelledby="nf-title">
    <div class="notfound-code tabular">404</div>
    <h1 id="nf-title" style="font-size:1.65rem">Không tìm thấy trang</h1>
    <p class="muted">Đường dẫn bạn truy cập không tồn tại, đã đổi tên hoặc đang tạm ẩn.</p>
    <div class="hero-actions" style="justify-content:center;margin-top:24px">
      <a class="btn btn-primary" href="/">Về trang chủ</a>
      <a class="btn btn-outline" href="/products">Xem sản phẩm</a>
    </div>
  </section>`;
}

export function ctaBand() {
  return `<section class="cta-band" aria-label="Kêu gọi tư vấn">
    <div>
      <h2>Sẵn sàng xây dựng website hoặc công cụ số phù hợp?</h2>
      <p>Chia sẻ ngắn gọn lĩnh vực kinh doanh và mục tiêu của bạn để nhận gợi ý giải pháp thực tế và phạm vi dự kiến.</p>
    </div>
    <div class="hero-actions">
      <a class="btn btn-nav-cta btn-lg" href="/contact">Nhận tư vấn miễn phí ${icons.arrowRight(16)}</a>
      <a class="btn btn-ghost-dark btn-lg" href="/products">Xem sản phẩm</a>
    </div>
  </section>`;
}

export function homeView(D, activeGroup, searchQuery) {
  const h = D.home || {};
  const s = D.settings || {};
  const list = sortedProjects(D);
  const visibleMap = new Map((h.sections || []).map((sec) => [sec.id, sec.visible !== false]));
  const isShown = (id) => (visibleMap.has(id) ? visibleMap.get(id) : true);

  const sectionRenderers = {
    capabilities: () => capabilitiesBlock(D),
    products: () => `<section class="section" id="products">
      <div class="section-head">
        <div>
          <span class="section-kicker">Portfolio thực tế</span>
          <h2>Sản phẩm đã triển khai</h2>
          <p class="muted">Các dự án độc lập phục vụ bán hàng, du lịch, marketing và quản trị nội dung. Nhấn “Xem website” để trải nghiệm trực tiếp.</p>
        </div>
        <a class="text-link" href="/products">Xem trang sản phẩm ${icons.arrowRight(14)}</a>
      </div>
      ${productsFilterBlock(list, activeGroup, searchQuery)}
    </section>`,
    solutions: () => solutionsPreviewBlock(D),
    services: () => servicesPreviewBlock(D),
    process: () => processBlock(D),
    plans: () => plansSection(D, false),
    faq: faqBlock,
  };

  const orderedIds =
    Array.isArray(h.sections) && h.sections.length
      ? h.sections.map((sec) => sec.id)
      : ['capabilities', 'products', 'solutions', 'services', 'process', 'plans', 'faq'];

  const heroMain = safeHref(h.heroImageMain || '/assets/tflora.jpg', true);
  const heroSub1 = safeHref(h.heroImageSub1 || '/assets/dadexplore.jpg', true);
  const heroSub2 = safeHref(h.heroImageSub2 || '/assets/autopost.jpg', true);

  return `<section class="hero">
      <div class="hero-copy">
        <div class="hero-kicker">${esc(h.heroKicker || s.englishDesc || DEFAULT_BRAND.englishDesc)}</div>
        <h1>${esc(h.heroTitle || s.tagline || DEFAULT_BRAND.tagline)}</h1>
        <p class="hero-lead">${esc(h.heroLead || s.seoDescription || '')}</p>
        <div class="hero-actions">
          <a class="btn btn-primary btn-lg" href="/products">${esc(h.heroPrimaryCta || 'Khám phá sản phẩm')} ${icons.arrowRight(16)}</a>
          <a class="btn btn-outline btn-lg" href="/solutions">${esc(h.heroSecondaryCta || 'Xem giải pháp')}</a>
          <a class="text-link" href="/contact">${esc(h.heroTertiaryCta || 'Nhận tư vấn')}</a>
        </div>
        <div class="hero-highlights">
          <div class="hero-stat">
            <strong>4 sản phẩm thực tế</strong>
            <span>Bán hàng, du lịch & marketing</span>
          </div>
          <div class="hero-stat">
            <strong>CMS tiếng Việt</strong>
            <span>Tự cập nhật nội dung & CRM</span>
          </div>
          <div class="hero-stat">
            <strong>Tối ưu chi phí</strong>
            <span>Kiến trúc Cloudflare gọn nhẹ</span>
          </div>
        </div>
      </div>
      <div class="hero-visual">
        <div class="hero-img-wrap is-main">
          <img src="${esc(heroMain)}" alt="Ảnh minh họa giải pháp website bán hàng T Flora" fetchpriority="high" decoding="async" referrerpolicy="no-referrer">
          <span class="img-scrim-caption">Ảnh minh họa giải pháp</span>
        </div>
        <div class="hero-img-side">
          <div class="hero-img-wrap"><img src="${esc(heroSub1)}" alt="Ảnh minh họa website du lịch DAD Explore" loading="lazy" decoding="async" referrerpolicy="no-referrer"></div>
          <div class="hero-img-wrap"><img src="${esc(heroSub2)}" alt="Ảnh minh họa công cụ marketing Autopost" loading="lazy" decoding="async" referrerpolicy="no-referrer"></div>
        </div>
      </div>
    </section>
    ${orderedIds.filter((id) => isShown(id) && sectionRenderers[id]).map((id) => sectionRenderers[id]()).join('')}
    ${ctaBand()}`;
}

export function productsPageView(D, activeGroup, searchQuery) {
  const list = sortedProjects(D);
  return `<div class="page-intro">
      <span class="section-kicker">Portfolio sản phẩm</span>
      <h1>Sản phẩm đã triển khai</h1>
      <p class="muted">Mỗi dự án dưới đây là một hệ thống độc lập phục vụ các bài toán bán hàng, du lịch, marketing và quản trị nội dung. Bạn có thể xem chi tiết hoặc truy cập website trực tiếp.</p>
    </div>
    ${productsFilterBlock(list, activeGroup, searchQuery)}
    ${ctaBand()}`;
}

export function projectDetailView(D, p) {
  const demo = safeHref(p.demo);
  const mods = (p.mods || []).map((m) => `<li>${esc(m)}</li>`).join('');
  return `<nav class="breadcrumb" aria-label="Đường dẫn">
      <a href="/">Trang chủ</a> <span aria-hidden="true">/</span>
      <a href="/products">Sản phẩm</a> <span aria-hidden="true">/</span>
      <span>${esc(p.title)}</span>
    </nav>
    <div class="detail-grid">
      <div>${mediaBlock(p, 'detail-media', p.title, true)}</div>
      <div class="detail-panel">
        <div class="card-meta-row">
          <span class="card-group-label">${esc(p.group)}</span>
          ${statusBadge(p.status)}
        </div>
        <h1>${esc(p.title)}</h1>
        <p class="muted">${esc(p.detail || p.desc)}</p>
        <ul class="detail-meta-list">
          <li><span class="detail-meta-label">Nền tảng / Kiến trúc</span>${esc(p.arch || 'Đang cập nhật')}</li>
          <li><span class="detail-meta-label">Đối tượng phù hợp</span>${esc(p.fit || 'Đang cập nhật')}</li>
          <li><span class="detail-meta-label">Tính năng nổi bật</span><ul class="module-list">${mods}</ul></li>
        </ul>
        <div class="detail-actions">
          ${demo ? `<a class="btn btn-primary" href="${esc(demo)}" target="_blank" rel="noopener noreferrer">Trải nghiệm sản phẩm ${icons.external(15)}</a>` : ''}
          <a class="btn btn-outline" href="/contact/project-${esc(p.id)}">Tư vấn mẫu tương tự</a>
        </div>
      </div>
    </div>
    ${plansSection(D, false)}`;
}

export function solutionsPageView(D, slug) {
  const list = sortedSolutions(D);
  if (slug) {
    const s = list.find((x) => x.id === slug);
    if (s) {
      return `<nav class="breadcrumb" aria-label="Đường dẫn">
          <a href="/">Trang chủ</a> <span aria-hidden="true">/</span>
          <a href="/solutions">Giải pháp</a> <span aria-hidden="true">/</span>
          <span>${esc(s.title)}</span>
        </nav>
        <div class="detail-grid">
          <div>${mediaBlock(s, 'detail-media', s.title, true)}</div>
          <div class="detail-panel">
            <span class="icon-box" style="margin-bottom:14px">${iconForSolution(s.id)}</span>
            <h1>${esc(s.title)}</h1>
            <p class="muted">${esc(s.benefits || s.summary)}</p>
            <ul class="detail-meta-list">
              <li><span class="detail-meta-label">Chức năng bao gồm</span><ul class="module-list">${(s.features || []).map((f) => `<li>${esc(f)}</li>`).join('')}</ul></li>
              <li><span class="detail-meta-label">Đối tượng phù hợp</span>${esc(s.fit)}</li>
              <li><span class="detail-meta-label">Phạm vi triển khai</span>${esc(s.scope)}</li>
            </ul>
            <div class="detail-actions">
              <a class="btn btn-primary" href="/contact/solution-${esc(s.id)}">Nhận tư vấn giải pháp này</a>
              <a class="btn btn-outline" href="/solutions">Xem giải pháp khác</a>
            </div>
          </div>
        </div>
        ${ctaBand()}`;
    }
  }
  return `<div class="page-intro">
      <span class="section-kicker">Giải pháp số</span>
      <h1>Giải pháp theo nhu cầu kinh doanh</h1>
      <p class="muted">Các nhóm giải pháp có thể điều chỉnh linh hoạt cho cá nhân, hộ kinh doanh và doanh nghiệp nhỏ.</p>
    </div>
    <div class="solutions-grid solutions-grid-wide">
      ${list
        .map(
          (s) => `<article class="project-card">
            <a class="card-media-link" href="/solutions/${esc(s.id)}">${mediaBlock(s, 'card-media')}</a>
            <div class="card-body">
              <div class="card-meta-row"><span class="icon-box icon-box-sm">${iconForSolution(s.id)}</span></div>
              <h2 class="card-title"><a href="/solutions/${esc(s.id)}">${esc(s.title)}</a></h2>
              <p class="card-desc">${esc(s.summary)}</p>
              <div class="card-actions">
                <a class="text-link" href="/solutions/${esc(s.id)}">Xem chi tiết ${icons.arrowRight(14)}</a>
                <a class="btn btn-soft btn-sm" href="/contact/solution-${esc(s.id)}">Nhận tư vấn</a>
              </div>
            </div>
          </article>`
        )
        .join('')}
    </div>
    ${ctaBand()}`;
}

export function servicesPageView(D) {
  const list = sortedServices(D);
  const groups = [...new Set(list.map((s) => s.group))];
  return `<div class="page-intro">
      <span class="section-kicker">Danh mục dịch vụ</span>
      <h1>Dịch vụ cung cấp</h1>
      <p class="muted">Phạm vi công việc rõ ràng, ưu tiên tính thực tiễn và chỉ triển khai các tích hợp khi có đủ quyền và điều kiện kỹ thuật hợp lệ.</p>
    </div>
    ${groups
      .map((g) => {
        const items = list.filter((s) => s.group === g);
        return `<section class="service-section">
          <div class="service-section-head">
            <span class="icon-box">${iconForServiceGroup(g)}</span>
            <h2>${esc(g)}</h2>
          </div>
          <div class="service-cards-2">
            ${items
              .map(
                (i) => `<article class="service-row-card">
                  <div>
                    <h3>${esc(i.title)}</h3>
                    <p class="muted">${esc(i.desc)}</p>
                    <p class="field-hint">${esc(i.scope)}</p>
                  </div>
                  <div><a class="btn btn-outline btn-sm" href="/contact/service-${esc(i.id)}">Đăng ký tư vấn ${icons.arrowRight(14)}</a></div>
                </article>`
              )
              .join('')}
          </div>
        </section>`;
      })
      .join('')}
    ${ctaBand()}`;
}

export function blogView(D, slug, activeBlogCat) {
  const posts = (D.posts || []).filter((x) => x.published);
  if (slug) {
    const post = posts.find((x) => x.id === slug);
    if (post) {
      return {
        post,
        html: `<nav class="breadcrumb" aria-label="Đường dẫn">
            <a href="/">Trang chủ</a> <span aria-hidden="true">/</span>
            <a href="/blog">Kiến thức</a> <span aria-hidden="true">/</span>
            <span>${esc(post.title)}</span>
          </nav>
          <article class="article-body">
            ${post.img ? `<div class="article-cover">${mediaBlock({ img: post.img, title: post.title }, 'detail-media', post.title, true)}</div>` : ''}
            <div class="card-meta-row">
              <span class="badge badge-blue badge-no-dot">${esc(post.category || 'Kiến thức website')}</span>
              ${post.date ? `<span class="field-hint tabular">${esc(formatDateVi(post.date))}</span>` : ''}
            </div>
            <h1>${esc(post.title)}</h1>
            <div class="prose">${renderSafeMarkdown(post.body)}</div>
            <p style="margin-top:28px"><a class="text-link" href="/blog">${icons.arrowLeft(14)} Quay lại chuyên mục Kiến thức</a></p>
          </article>
          ${ctaBand()}`,
      };
    }
  }
  const cats = [...new Set(posts.map((x) => x.category || 'Kiến thức website'))];
  const filtered = activeBlogCat ? posts.filter((x) => (x.category || 'Kiến thức website') === activeBlogCat) : posts;
  const catButtons = [
    `<button type="button" class="filter-btn${activeBlogCat === '' ? ' is-active' : ''}" data-blog-cat="">Tất cả (${posts.length})</button>`,
    ...cats.map(
      (c) => `<button type="button" class="filter-btn${activeBlogCat === c ? ' is-active' : ''}" data-blog-cat="${esc(c)}">${esc(c)}</button>`
    ),
  ].join('');

  return {
    post: null,
    html: `<div class="page-intro">
        <span class="section-kicker">Chia sẻ thực tế</span>
        <h1>Kiến thức và hướng dẫn</h1>
        <p class="muted">Kinh nghiệm về website, quản trị, kinh doanh online, chi phí hạ tầng Cloudflare và công cụ số.</p>
      </div>
      <div class="toolbar"><div class="filter-chips" role="group" aria-label="Lọc chuyên mục">${catButtons}</div></div>
      <div class="posts-grid">
        ${
          filtered
            .map(
              (x) => `<a class="post-card" href="/blog/${esc(x.id || '')}">
                ${x.img ? mediaBlock({ img: x.img, title: x.title }, 'card-media') : ''}
                <div class="post-card-body">
                  <div class="card-meta-row">
                    <span class="badge badge-blue badge-no-dot">${esc(x.category || 'Kiến thức website')}</span>
                    ${x.date ? `<span class="field-hint tabular">${esc(formatDateVi(x.date))}</span>` : ''}
                  </div>
                  <h2>${esc(x.title)}</h2>
                  <p>${esc(x.excerpt || '')}</p>
                  <span class="text-link">Đọc bài viết ${icons.arrowRight(14)}</span>
                </div>
              </a>`
            )
            .join('') || '<div class="empty-state">Chưa có bài viết trong chuyên mục này.</div>'
        }
      </div>`,
  };
}

export function aboutView(D) {
  const s = D.settings || {};
  const brand = s.name || DEFAULT_BRAND.name;
  return `<div class="page-intro">
      <span class="section-kicker">Về chúng tôi</span>
      <h1>Giới thiệu ${esc(brand)}</h1>
      <p class="muted">${esc(s.tagline || DEFAULT_BRAND.tagline)}${s.taglineEn ? ` — ${esc(s.taglineEn)}` : ''}</p>
    </div>
    <div class="about-grid">
      <div class="legal-item">
        <span class="icon-box" style="margin-bottom:12px">${icons.compass(20)}</span>
        <h2>Định hướng phát triển</h2>
        <p>Giúp cá nhân, hộ kinh doanh và doanh nghiệp nhỏ dễ dàng xây dựng website, giới thiệu sản phẩm, bán hàng, quảng bá thương hiệu và ứng dụng công nghệ số vào vận hành thực tế.</p>
        <p class="muted">Thay vì sử dụng số liệu chưa kiểm chứng, năng lực được thể hiện trực tiếp qua các sản phẩm thực tế như T Flora, Autopost, DAD Explore và Wanderer’s Journeys.</p>
      </div>
      <div class="legal-item">
        <span class="icon-box" style="margin-bottom:12px">${icons.shield(20)}</span>
        <h2>Ba giá trị cốt lõi</h2>
        <ul class="module-list">
          <li>Năng lực thực tế thông qua sản phẩm đã triển khai.</li>
          <li>Giải pháp và phạm vi dịch vụ rõ ràng, sát nhu cầu.</li>
          <li>Minh bạch chi phí, thuận tiện trong bàn giao và hỗ trợ.</li>
        </ul>
      </div>
    </div>
    ${capabilitiesBlock(D)}
    ${processBlock(D)}
    ${ctaBand()}`;
}

export function contactView(D, target) {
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
    ...sortedProjects(D).map((p) => p.title),
    ...sortedSolutions(D).map((sl) => `Giải pháp: ${sl.title}`),
    ...sortedServices(D).map((sv) => `Dịch vụ: ${sv.title}`),
    ...sortedPlans(D).map((x) => `Gói ${x.name}`),
  ];

  const customerTypes = ['Cá nhân kinh doanh', 'Hộ kinh doanh', 'Doanh nghiệp nhỏ', 'Khác'];
  const budgets = [
    { value: '', label: 'Chưa xác định' },
    { value: 'Dưới 5 triệu', label: 'Dưới 5 triệu' },
    { value: '5 – 15 triệu', label: '5 – 15 triệu' },
    { value: '15 – 30 triệu', label: '15 – 30 triệu' },
    { value: 'Trên 30 triệu', label: 'Trên 30 triệu' },
  ];

  return `<div class="contact-layout">
      <div class="contact-info-card">
        <span class="badge badge-blue badge-no-dot" style="margin-bottom:14px">Tư vấn theo nhu cầu</span>
        <h1>Liên hệ và nhận tư vấn</h1>
        <p>Chỉ cần điền họ tên, một kênh liên hệ chính và nhu cầu ngắn gọn. Các trường khác không bắt buộc.</p>
        <ul class="detail-meta-list">
          ${s.phone ? `<li><span class="detail-meta-label">Điện thoại</span><a href="tel:${esc(String(s.phone).replace(/[^+\d]/g, ''))}">${esc(s.phone)}</a></li>` : ''}
          ${zaloHref ? `<li><span class="detail-meta-label">Zalo</span><a href="${esc(zaloHref)}" target="_blank" rel="noopener noreferrer">Nhắn Zalo (${esc(s.zalo)}) ${icons.external(13)}</a></li>` : ''}
          ${s.email ? `<li><span class="detail-meta-label">Email</span><a href="mailto:${esc(s.email)}">${esc(s.email)}</a></li>` : ''}
          ${fbHref ? `<li><span class="detail-meta-label">Facebook</span><a href="${esc(fbHref)}" target="_blank" rel="noopener noreferrer">Trang Facebook ${icons.external(13)}</a></li>` : ''}
          ${s.address ? `<li><span class="detail-meta-label">Địa chỉ</span>${esc(s.address)}</li>` : ''}
          <li><span class="detail-meta-label">Cam kết dữ liệu</span>Thông tin chỉ dùng để phản hồi tư vấn. Xem <a href="/legal">chính sách bảo mật</a>.</li>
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
          <fieldset class="field" style="border:0;padding:0;margin:0">
            <legend style="font-size:0.89rem;font-weight:600;color:var(--primary-dark);margin-bottom:6px">Bạn là</legend>
            <div class="choice-grid">
              ${customerTypes
                .map(
                  (ct, idx) => `<label class="choice-card">
                    <input type="radio" name="customer_type" value="${esc(ct)}"${idx === 0 ? ' checked' : ''}>
                    <span>${esc(ct)}</span>
                  </label>`
                )
                .join('')}
            </div>
          </fieldset>
          <div class="form-row-2">
            <div class="field">
              <label for="lead-pick">Dịch vụ / sản phẩm quan tâm</label>
              <select id="lead-pick" name="pick">
                ${options.map((opt) => `<option value="${esc(opt)}"${opt === preselect ? ' selected' : ''}>${esc(opt)}</option>`).join('')}
              </select>
            </div>
            <div class="field">
              <label for="lead-industry">Lĩnh vực (tùy chọn)</label>
              <input id="lead-industry" name="industry" type="text" maxlength="120" placeholder="Ví dụ: Hoa tươi, du lịch, bán lẻ">
            </div>
          </div>
          <fieldset class="field" style="border:0;padding:0;margin:0">
            <legend style="font-size:0.89rem;font-weight:600;color:var(--primary-dark);margin-bottom:6px">Ngân sách dự kiến (không bắt buộc)</legend>
            <div class="choice-grid-compact">
              ${budgets
                .map(
                  (b, idx) => `<label class="choice-chip">
                    <input type="radio" name="budget" value="${esc(b.value)}"${idx === 0 ? ' checked' : ''}>
                    <span>${esc(b.label)}</span>
                  </label>`
                )
                .join('')}
            </div>
          </fieldset>
          <div class="field">
            <label for="lead-timeline">Thời gian dự kiến</label>
            <select id="lead-timeline" name="timeline">
              <option value="Trao đổi thêm">Trao đổi thêm</option>
              <option value="Trong 2 tuần">Trong 2 tuần</option>
              <option value="Trong 1 tháng">Trong 1 tháng</option>
              <option value="Trong 1–3 tháng">Trong 1–3 tháng</option>
            </select>
          </div>
          <div class="field">
            <label for="lead-note">Mô tả ngắn nhu cầu</label>
            <textarea id="lead-note" name="note" maxlength="1500" placeholder="Bạn đang bán gì, cần tính năng nào hoặc gặp vướng mắc gì?"></textarea>
          </div>
          <label class="checkbox-row" style="align-items:flex-start">
            <input type="checkbox" name="consent" id="lead-consent" required style="margin-top:3px">
            <span>Tôi đồng ý cho phép lưu và xử lý thông tin trên để phản hồi yêu cầu tư vấn theo <a href="/legal">chính sách bảo vệ dữ liệu cá nhân</a>. *</span>
          </label>
          <label class="checkbox-row" style="align-items:flex-start">
            <input type="checkbox" name="marketing_consent" id="lead-marketing" style="margin-top:3px">
            <span class="field-hint" style="font-size:0.88rem">Tùy chọn: Tôi đồng ý nhận thông tin bài viết, sản phẩm mới (có thể rút lại sự đồng ý bất kỳ lúc nào).</span>
          </label>
          <div><button type="submit" class="btn btn-primary btn-lg" id="lead-submit">Gửi yêu cầu tư vấn</button></div>
          <p id="lead-msg" class="form-feedback" role="status" aria-live="polite"></p>
        </form>
      </div>
    </div>`;
}

export function legalView(D) {
  const s = D.settings || {};
  const domain = s.domain || DEFAULT_BRAND.domain;
  return `<div class="page-intro">
      <span class="section-kicker">Pháp lý &amp; bảo vệ dữ liệu</span>
      <h1>Điều khoản và chính sách</h1>
      <p class="muted">Quy định sử dụng, bảo vệ dữ liệu cá nhân (tham chiếu Luật 91/2025/QH15 &amp; Nghị định 356/2025/NĐ-CP) và nguyên tắc dịch vụ trên ${esc(domain)}.</p>
      ${s.legalOwner ? `<p class="field-hint" style="margin-top:8px"><strong>Đơn vị/Chủ sở hữu vận hành:</strong> ${esc(s.legalOwner)}${s.address ? ` · ${esc(s.address)}` : ''}</p>` : ''}
    </div>
    <div class="legal-grid">
      ${Object.entries(D.pages || {})
        .map(
          ([title, content]) => `<section class="legal-item"><h2>${esc(title)}</h2><p class="preserve-lines muted">${esc(content)}</p></section>`
        )
        .join('')}
    </div>`;
}

export function renderFooterHtml(D) {
  const s = D.settings || {};
  const brand = s.name || DEFAULT_BRAND.name;
  const markUrl = safeHref(s.logoMarkUrl || DEFAULT_BRAND.logoMarkUrl, true);
  const year = new Date().getFullYear();
  const zaloHref = s.zalo ? safeHref(`https://zalo.me/${String(s.zalo).replace(/\D/g, '')}`) : '';
  const fbHref = safeHref(s.facebook);
  const products = sortedProjects(D).filter((p) => safeHref(p.demo));
  const hasContact = Boolean(s.email || s.phone || zaloHref || fbHref);

  return `<div class="container">
    <div class="footer-grid">
      <div class="footer-col">
        <a class="footer-brand" href="/">
          ${markUrl ? `<img class="brand-mark-img" src="${esc(markUrl)}" alt="" width="34" height="34">` : `<span class="brand-mark" aria-hidden="true">${esc(s.shortName || DEFAULT_BRAND.shortName)}</span>`}
          <span>${esc(brand)}</span>
        </a>
        <p class="footer-desc">${esc(s.footerNote || 'Sản phẩm công nghệ, website, phần mềm quản lý và giải pháp tự động hóa thiết thực cho cá nhân, hộ kinh doanh và doanh nghiệp nhỏ.')}</p>
        <span class="footer-tagline">${esc(s.tagline || DEFAULT_BRAND.tagline)}</span>
        ${s.legalOwner ? `<p class="footer-owner-line">Vận hành: ${esc(s.legalOwner)}</p>` : ''}
      </div>

      <div class="footer-col">
        <h3>Khám phá</h3>
        <ul class="footer-list">
          <li><a href="/products">Sản phẩm</a></li>
          <li><a href="/solutions">Giải pháp</a></li>
          <li><a href="/services">Dịch vụ</a></li>
          <li><a href="/plans">Bảng giá</a></li>
          <li><a href="/blog">Kiến thức</a></li>
          <li><a href="/about">Giới thiệu</a></li>
        </ul>
      </div>

      <div class="footer-col">
        <h3>Sản phẩm đã triển khai</h3>
        <ul class="footer-list">
          ${products
            .map((p) => {
              const shortName = String(p.title || '').split('–')[0].trim();
              return `<li><a href="${esc(safeHref(p.demo))}" target="_blank" rel="noopener noreferrer">${esc(shortName)} ${icons.external(13)}</a></li>`;
            })
            .join('')}
        </ul>
      </div>

      <div class="footer-col">
        <h3>Kết nối</h3>
        ${
          hasContact
            ? `<ul class="footer-list">
                ${s.email ? `<li><a href="mailto:${esc(s.email)}">${icons.mail(14)} ${esc(s.email)}</a></li>` : ''}
                ${s.phone ? `<li><a href="tel:${esc(String(s.phone).replace(/[^+\d]/g, ''))}">${icons.phone(14)} ${esc(s.phone)}</a></li>` : ''}
                ${zaloHref ? `<li><a href="${esc(zaloHref)}" target="_blank" rel="noopener noreferrer">Zalo (${esc(s.zalo)}) ${icons.external(13)}</a></li>` : ''}
                ${fbHref ? `<li><a href="${esc(fbHref)}" target="_blank" rel="noopener noreferrer">Facebook ${icons.external(13)}</a></li>` : ''}
              </ul>`
            : `<p class="footer-contact-note">Gửi yêu cầu trực tiếp qua biểu mẫu để nhận phản hồi tư vấn.</p>
               <div style="margin-top:12px"><a class="btn btn-primary btn-sm" href="/contact">Nhận tư vấn</a></div>`
        }
      </div>
    </div>
  </div>
  <div class="footer-bottom">
    <div class="container footer-bottom-inner">
      <span>© ${year} ${esc(brand)}. Bảo lưu mọi quyền.</span>
      <div class="footer-bottom-links">
        <a href="/legal">Bảo mật &amp; dữ liệu cá nhân</a>
        <a href="/legal">Điều khoản sử dụng</a>
        <a href="/contact">Liên hệ</a>
        <a href="/admin">Quản trị</a>
      </div>
    </div>
  </div>`;
}
