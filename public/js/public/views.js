import {
  DEFAULT_BRAND,
  PLAN_COMPARE_ROWS,
  esc,
  formatDateVi,
  renderSafeMarkdown,
  safeHref,
} from '../shared.js';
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

export function compareBadge(val) {
  const s = String(val || 'Tùy chọn mở rộng');
  if (s === 'Có sẵn') return `<span class="badge badge-success badge-no-dot">✓ ${esc(s)}</span>`;
  if (s === 'Có giới hạn') return `<span class="badge badge-warning badge-no-dot">◐ ${esc(s)}</span>`;
  if (s === 'Báo giá riêng') return `<span class="badge badge-blue badge-no-dot">◆ ${esc(s)}</span>`;
  return `<span class="badge badge-neutral badge-no-dot">+ ${esc(s)}</span>`;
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

const splitLines = (raw) =>
  String(raw || '')
    .split('\n')
    .map((f) => f.trim())
    .filter(Boolean);

export function projectCard(p, compact = false) {
  const demo = safeHref(p.demo);
  const badgeOverlay = `<div class="card-media-badges">
    ${statusBadge(p.status)}
    <span class="badge badge-blue badge-no-dot">Dự án tham khảo</span>
  </div>`;
  const modPreview = compact ? [] : (p.mods || []).slice(0, 3);

  return `<article class="project-card" data-group="${esc(p.group)}" data-search="${esc(`${p.title} ${p.desc} ${p.group} ${p.status}`.toLowerCase())}">
    <a class="card-media-link" href="/p/${esc(p.id)}" aria-label="Xem chi tiết dự án tham khảo ${esc(p.title)}">
      ${mediaBlock({ ...p, mediaBadges: badgeOverlay }, 'card-media')}
    </a>
    <div class="card-body">
      <div class="card-meta-row">
        <span class="card-group-label">${esc(p.group)}</span>
      </div>
      <h3 class="card-title"><a href="/p/${esc(p.id)}">${esc(p.title)}</a></h3>
      <p class="card-desc content-copy">${esc(p.desc)}</p>
      ${modPreview.length ? `<ul class="card-fit-list">${modPreview.map((m) => `<li>${esc(m)}</li>`).join('')}</ul>` : ''}
      <div class="card-actions">
        <a class="text-link" href="/p/${esc(p.id)}">Xem chi tiết ${icons.arrowRight(14)}</a>
        ${!compact && demo ? `<a class="btn btn-sm btn-outline" href="${esc(demo)}" target="_blank" rel="noopener noreferrer">Xem demo ${icons.external(14)}</a>` : ''}
      </div>
    </div>
  </article>`;
}

export function productsFilterBlock(list, activeGroup, searchQuery) {
  const groups = [...new Set(list.map((p) => p.group))];
  const options = [
    `<option value=""${activeGroup === '' ? ' selected' : ''}>Tất cả danh mục (${list.length})</option>`,
    ...groups.map((g) => {
      const count = list.filter((x) => x.group === g).length;
      return `<option value="${esc(g)}"${activeGroup === g ? ' selected' : ''}>${esc(g)} (${count})</option>`;
    }),
  ].join('');
  return `<div class="filter-toolbar">
      <div class="filter-select-wrap">
        <label for="project-group-select">Danh mục</label>
        <select id="project-group-select" aria-label="Lọc dự án theo danh mục">${options}</select>
      </div>
      <div class="search-wrap">
        ${icons.search(16)}
        <input id="q" type="search" value="${esc(searchQuery)}" placeholder="Tìm dự án tham khảo…" aria-label="Tìm dự án tham khảo">
      </div>
    </div>
    <div class="projects-grid" id="projects-grid">${list.map((p) => projectCard(p, false)).join('')}</div>
    <div class="empty-state" id="projects-empty" hidden>
      <p>Không tìm thấy dự án tham khảo phù hợp với bộ lọc hiện tại.</p>
      <button type="button" class="btn btn-outline btn-sm" id="reset-project-filters">Xóa bộ lọc</button>
    </div>
    <nav class="pagination" id="projects-pagination" aria-label="Phân trang dự án"></nav>`;
}

export function homeServicesBlock(D) {
  const highlights = [
    {
      group: 'Website',
      title: 'Thiết kế website mới',
      desc: 'Xây dựng website hoàn chỉnh trên tên miền riêng, giao diện sáng rõ, dễ sử dụng và sẵn sàng vận hành.',
      benefit: 'Lợi ích: Sở hữu kênh chính chủ chuẩn SEO và chủ động quản trị.',
      href: '/services/website-doanh-nghiep',
    },
    {
      group: 'Website',
      title: 'Website bán hàng',
      desc: 'Trưng bày danh mục sản phẩm, tìm kiếm nhanh, đặt hàng gọn nhẹ và quản lý dữ liệu khách hàng tập trung.',
      benefit: 'Lợi ích: Giảm sót đơn và giảm phụ thuộc hoàn toàn vào mạng xã hội.',
      href: '/services/website-ban-hang',
    },
    {
      group: 'Website',
      title: 'Website doanh nghiệp & dịch vụ',
      desc: 'Giới thiệu uy tín năng lực, dịch vụ, quy trình, du lịch/lưu trú và biểu mẫu nhận tư vấn rõ ràng.',
      benefit: 'Lợi ích: Tạo niềm tin chuyên nghiệp khi khách tìm hiểu trực tuyến.',
      href: '/services/website-dich-vu-du-lich',
    },
    {
      group: 'Hệ thống',
      title: 'Website quản lý & CMS',
      desc: 'Trang quản trị tiếng Việt giúp tự cập nhật nội dung, bảng giá, bài viết, hình ảnh và theo dõi CRM.',
      benefit: 'Lợi ích: Chủ động thay đổi thông tin hàng ngày không cần sửa code.',
      href: '/services/he-thong-cms',
    },
    {
      group: 'Tối ưu',
      title: 'Nâng cấp website hiện có',
      desc: 'Cải thiện giao diện mobile, tốc độ tải, bổ sung CMS, biểu mẫu hoặc tối ưu SEO kỹ thuật trên nền tảng sẵn có.',
      benefit: 'Lợi ích: Tận dụng tài nguyên cũ, tối ưu chi phí hơn xây mới hoàn toàn.',
      href: '/services/nang-cap-website',
    },
    {
      group: 'Tự động hóa',
      title: 'Tích hợp AI & tự động hóa',
      desc: 'Kết nối API AI hợp lệ, email, Google Sheets, webhook hoặc mạng xã hội theo API chính thức.',
      benefit: 'Lợi ích: Giảm thao tác nhập liệu và biên tập lặp lại mỗi ngày.',
      href: '/services/tich-hop-ai',
    },
  ];
  return `<section class="section" id="services">
    <div class="section-head">
      <div>
        <span class="section-kicker">Dịch vụ trọng tâm</span>
        <h2>Giải pháp xây dựng website &amp; chuyển đổi số</h2>
        <p class="muted content-copy">Tập trung đúng nhu cầu thực tế của cá nhân, hộ kinh doanh và doanh nghiệp nhỏ. Chi tiết từng hạng mục được trình bày ở trang riêng để dễ theo dõi.</p>
      </div>
      <a class="btn btn-outline btn-sm section-head-btn" href="/services">Xem tất cả ${sortedServices(D).length} dịch vụ ${icons.arrowRight(14)}</a>
    </div>
    <div class="service-group-grid">
      ${highlights
        .map(
          (item) => `<article class="service-group-card">
            <div class="service-group-head">
              <span class="icon-box icon-box-sm">${iconForServiceGroup(item.group)}</span>
              <h3><a href="${esc(item.href)}">${esc(item.title)}</a></h3>
            </div>
            <p class="muted content-copy" style="font-size:0.91rem;margin-bottom:10px;flex:1">${esc(item.desc)}</p>
            <p class="field-hint" style="margin:0 0 14px">${esc(item.benefit)}</p>
            <a class="text-link" href="${esc(item.href)}">Xem chi tiết ${icons.arrowRight(14)}</a>
          </article>`
        )
        .join('')}
    </div>
  </section>`;
}

export function capabilitiesBlock(D, compact = false) {
  const caps = D.capabilities || [];
  return `<section class="section" id="capabilities">
    <div class="section-head">
      <div>
        <span class="section-kicker">Năng lực &amp; chức năng nền tảng</span>
        <h2>Tiêu chuẩn kỹ thuật cốt lõi</h2>
        <p class="muted content-copy">Mỗi website đều được xây dựng gọn nhẹ, dễ dùng và sẵn sàng mở rộng từng bước khi nhu cầu phát triển.</p>
      </div>
      <a class="btn btn-outline btn-sm section-head-btn" href="${compact ? '/services' : '/about'}">${compact ? 'Khám phá nhóm dịch vụ' : 'Tìm hiểu cách làm việc'} ${icons.arrowRight(14)}</a>
    </div>
    <div class="cap-grid${compact ? ' cap-grid-compact' : ''}">
      ${caps
        .map(
          (c, i) => `<article class="cap-card">
            <div class="cap-card-head">
              <span class="icon-box icon-box-sm">${iconForCapability(i)}</span>
              <h3>${esc(c.title)}</h3>
              <span class="cap-num tabular">${String(i + 1).padStart(2, '0')}</span>
            </div>
            <p${compact ? '' : ' class="content-copy"'}>${esc(c.desc)}</p>
          </article>`
        )
        .join('')}
    </div>
  </section>`;
}

export function solutionsPreviewBlock(D) {
  const list = sortedSolutions(D).slice(0, 6);
  return `<section class="section" id="solutions">
    <div class="section-head">
      <div>
        <span class="section-kicker">Giải pháp theo nhu cầu</span>
        <h2>Lựa chọn đúng mô hình kinh doanh</h2>
        <p class="muted content-copy">Mỗi giải pháp xoay quanh hành trình khách hàng thực tế, tránh dư thừa tính năng.</p>
      </div>
      <a class="btn btn-outline btn-sm section-head-btn" href="/solutions">Xem tất cả giải pháp ${icons.arrowRight(14)}</a>
    </div>
    <div class="solutions-grid">
      ${list
        .map(
          (s) => `<a class="solution-card" href="/solutions/${esc(s.id)}">
            <div class="solution-card-head">
              <span class="icon-box icon-box-sm">${iconForSolution(s.id)}</span>
              <h3>${esc(s.title)}</h3>
            </div>
            <p class="content-copy">${esc(s.summary)}</p>
            <div class="solution-card-meta">Phù hợp: ${esc(s.fit)}</div>
            <span class="text-link">Xem chi tiết ${icons.arrowRight(14)}</span>
          </a>`
        )
        .join('')}
    </div>
  </section>`;
}

export function processBlock(D, summaryOnly = false) {
  const steps = D.process || [];
  return `<section class="section" id="process">
    <div class="section-head">
      <div>
        <span class="section-kicker">Cách làm việc</span>
        <h2>Quy trình xây dựng website ${steps.length} bước</h2>
        <p class="muted content-copy">Minh bạch từng giai đoạn từ tiếp nhận nhu cầu, thống nhất phạm vi, thiết kế, kiểm thử đến bàn giao và hỗ trợ.</p>
      </div>
      ${summaryOnly ? `<a class="btn btn-outline btn-sm section-head-btn" href="/about">Xem quy trình chi tiết ${icons.arrowRight(14)}</a>` : ''}
    </div>
    <ol class="process-grid${summaryOnly ? ' process-grid-summary' : ''}">
      ${steps
        .map(
          (st) => `<li class="process-step">
            <div class="process-step-head">
              <span class="process-step-num tabular">${esc(st.step)}</span>
              <h3>${esc(st.title)}</h3>
            </div>
            <p class="content-copy">${esc(st.desc)}</p>
          </li>`
        )
        .join('')}
    </ol>
  </section>`;
}

function renderPlanCard(x, summaryOnly = false) {
  const highlights = splitLines(x.features).slice(0, summaryOnly ? 3 : 4);
  const shortDesc = String(x.desc || '').trim();
  const planUrl = `/plans/${esc(x.id || '')}`;

  return `<article class="plan-card">
    <div class="plan-kicker">${x.id === 'co-ban' ? '<span class="badge badge-blue badge-no-dot">Website hoàn chỉnh</span>' : x.hot ? '<span class="badge badge-blue badge-no-dot">Phổ biến</span>' : ''}</div>
    <h3><a href="${planUrl}" style="color:inherit;text-decoration:none">${esc(x.name)}</a></h3>
    ${shortDesc ? `<p class="muted plan-desc content-copy">${esc(shortDesc)}</p>` : ''}
    <div class="plan-price tabular">${esc(x.price)}</div>
    <ul class="plan-feature-list">${highlights.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>
    <div class="plan-card-actions">
      <a class="btn btn-outline btn-sm btn-wrap" href="${planUrl}">Xem chi tiết ${icons.arrowRight(14)}</a>
      <a class="btn btn-soft btn-sm btn-wrap" href="/contact/plan-${esc(x.id || '')}">Nhận báo giá</a>
    </div>
  </article>`;
}

export function planDetailView(D, plan) {
  const plans = sortedPlans(D);
  const others = plans.filter((p) => p.id !== plan.id);
  const coreList = splitLines(plan.coreFeatures);
  const extList = splitLines(plan.extendedFeatures);
  const highlights = splitLines(plan.features);

  return `<nav class="breadcrumb" aria-label="Đường dẫn">
      <a href="/">Trang chủ</a> <span aria-hidden="true">/</span>
      <a href="/services#plans">Dịch vụ &amp; Báo giá</a> <span aria-hidden="true">/</span>
      <span>Gói ${esc(plan.name)}</span>
    </nav>
    <div class="plan-detail-grid">
      <div class="plan-detail-panel">
        <div class="plan-kicker">${plan.id === 'co-ban' ? '<span class="badge badge-blue badge-no-dot">Website hoàn chỉnh</span>' : plan.hot ? '<span class="badge badge-blue badge-no-dot">Phổ biến</span>' : '<span class="badge badge-neutral badge-no-dot">Gói dịch vụ</span>'}</div>
        <h1>Gói ${esc(plan.name)}</h1>
        <p class="muted content-copy">${esc(plan.desc || '')}</p>
        <div class="plan-price-lg tabular">${esc(plan.price)}</div>
        <div class="detail-actions" style="margin-top:0">
          <a class="btn btn-primary" href="/contact/plan-${esc(plan.id)}">Nhận báo giá gói ${esc(plan.name)} ${icons.arrowRight(15)}</a>
          <a class="btn btn-outline" href="/services#plans">${icons.arrowLeft(14)} Quay lại Dịch vụ &amp; Báo giá</a>
        </div>
        ${
          highlights.length
            ? `<div class="plan-detail-section">
                <h2>Tóm tắt quyền lợi chính</h2>
                <ul class="module-list">${highlights.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>
              </div>`
            : ''
        }
        ${
          coreList.length
            ? `<div class="plan-detail-section">
                <h2>Chức năng nền tảng bao gồm</h2>
                <ul class="module-list">${coreList.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>
              </div>`
            : ''
        }
        ${
          extList.length
            ? `<div class="plan-detail-section">
                <h2>Phạm vi mở rộng &amp; lưu ý</h2>
                <ul class="module-list">${extList.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>
              </div>`
            : ''
        }
      </div>
      <div class="stack-form">
        <div class="detail-sidebar-card">
          <h2>Hạng mục chi tiết của gói</h2>
          <div class="table-wrap" style="box-shadow:none">
            <table class="data-table">
              <tbody>
                ${PLAN_COMPARE_ROWS.map(
                  (row) => `<tr>
                    <th scope="row" style="white-space:normal;font-size:0.84rem">${esc(row.label)}</th>
                    <td style="text-align:right">${compareBadge(plan.compare?.[row.key] || 'Tùy chọn mở rộng')}</td>
                  </tr>`
                ).join('')}
              </tbody>
            </table>
          </div>
        </div>
        ${
          others.length
            ? `<div class="detail-sidebar-card">
                <h2>Các gói dịch vụ khác</h2>
                <div class="related-plan-list">
                  ${others
                    .map(
                      (p) => `<a class="related-plan-item" href="/plans/${esc(p.id)}">
                        <div>
                          <strong>Gói ${esc(p.name)}</strong>
                          <span class="field-hint" style="display:block">${esc(p.price)}</span>
                        </div>
                        <span class="text-link">Xem ${icons.arrowRight(13)}</span>
                      </a>`
                    )
                    .join('')}
                </div>
              </div>`
            : ''
        }
      </div>
    </div>
    <div class="cost-note content-copy">
      <strong>Phân loại chi phí vận hành minh bạch:</strong>
      (1) <em>Bắt buộc</em>: tên miền riêng hàng năm và chi phí thiết kế/phát triển theo phạm vi thống nhất.
      (2) <em>Theo mức sử dụng</em>: hạ tầng Cloudflare Pages, Functions, D1 có gói miễn phí phù hợp quy mô nhỏ; hạn mức có thể thay đổi và phát sinh phí khi lưu lượng vượt giới hạn.
      (3) <em>Tùy chọn</em>: API AI (Gemini/OpenAI/Claude), dịch vụ lưu trữ media lớn (R2/ImageKit), email chuyên nghiệp hoặc gói bảo trì sau bàn giao.
    </div>
    ${ctaBand()}`;
}

export function planCompareTable(plans) {
  if (!plans.length) return '';
  return `<section class="section" id="plan-compare">
    <div class="section-head">
      <div>
        <span class="section-kicker">So sánh chi tiết</span>
        <h2>Bảng so sánh các gói dịch vụ</h2>
        <p class="muted content-copy">Gói Cơ bản đã là một website hoàn chỉnh có chức năng nền tảng để vận hành thực tế. Các gói sau mở rộng thêm phạm vi quản trị, bán hàng và tích hợp theo nhu cầu.</p>
      </div>
    </div>
    <div class="compare-legend" aria-label="Chú thích trạng thái">
      ${compareBadge('Có sẵn')}
      ${compareBadge('Có giới hạn')}
      ${compareBadge('Tùy chọn mở rộng')}
      ${compareBadge('Báo giá riêng')}
    </div>
    <div class="table-wrap compare-table-wrap">
      <table class="data-table compare-table">
        <thead>
          <tr>
            <th scope="col" class="compare-sticky-col">Hạng mục chức năng</th>
            ${plans.map((p) => `<th scope="col">${esc(p.name)}</th>`).join('')}
          </tr>
        </thead>
        <tbody>
          ${PLAN_COMPARE_ROWS.map(
            (row) => `<tr>
              <th scope="row" class="compare-sticky-col">${esc(row.label)}</th>
              ${plans.map((p) => `<td>${compareBadge(p.compare?.[row.key] || 'Tùy chọn mở rộng')}</td>`).join('')}
            </tr>`
          ).join('')}
        </tbody>
      </table>
    </div>
  </section>`;
}

export function plansSummaryBlock(D) {
  const plans = sortedPlans(D);
  return `<section class="section" id="plans">
    <div class="section-head">
      <div>
        <span class="section-kicker">Chi phí minh bạch</span>
        <h2>Gói dịch vụ tham khảo</h2>
        <p class="muted content-copy">Gói Cơ bản đã bao gồm website hoàn chỉnh với các chức năng nền tảng để sử dụng thực tế; các gói tiếp theo mở rộng thêm tính năng quản trị và nghiệp vụ.</p>
      </div>
      <a class="btn btn-outline btn-sm section-head-btn" href="/services#plans">Xem dịch vụ &amp; bảng giá ${icons.arrowRight(14)}</a>
    </div>
    <div class="plans-grid">${plans.map((x) => renderPlanCard(x, true)).join('')}</div>
  </section>`;
}

export function plansSection(D, compactHeader = false, showCompare = compactHeader) {
  const plans = sortedPlans(D);
  return `<section class="section${compactHeader ? ' section-top-flush' : ''}" id="plans">
    ${
      compactHeader
        ? `<div class="page-intro">
            <span class="section-kicker">Chi phí minh bạch</span>
            <h1>Bảng giá và gói dịch vụ</h1>
            <p class="muted content-copy">Mọi gói dịch vụ đều xây dựng trên nền tảng website hoàn chỉnh, dễ dùng và chủ động quyền quản trị. Hiện các gói áp dụng trao đổi báo giá theo phạm vi thực tế để tránh phát sinh chi phí không cần thiết.</p>
          </div>`
        : `<div class="section-head">
            <div>
              <span class="section-kicker">Chi phí minh bạch</span>
              <h2>Bảng giá và gói dịch vụ</h2>
              <p class="muted content-copy">Các gói hiện để chế độ trao đổi báo giá theo phạm vi thực tế, tránh phát sinh tính năng không cần thiết.</p>
            </div>
          </div>`
    }
    <div class="plans-grid">${plans.map((x) => renderPlanCard(x, false)).join('')}</div>
    ${showCompare ? planCompareTable(plans) : ''}
    <div class="cost-note content-copy">
      <strong>Phân loại chi phí vận hành minh bạch:</strong>
      (1) <em>Bắt buộc</em>: tên miền riêng hàng năm và chi phí thiết kế/phát triển theo phạm vi thống nhất.
      (2) <em>Theo mức sử dụng</em>: hạ tầng Cloudflare Pages, Functions, D1 có gói miễn phí phù hợp quy mô nhỏ; hạn mức có thể thay đổi và phát sinh phí khi lưu lượng vượt giới hạn.
      (3) <em>Tùy chọn</em>: API AI (Gemini/OpenAI/Claude), dịch vụ lưu trữ media lớn (R2/ImageKit), email chuyên nghiệp hoặc gói bảo trì sau bàn giao.
    </div>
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
      <details class="faq-item"><summary>Gói Cơ bản có phải chỉ là một trang landing page đơn giản không?</summary><p class="faq-answer content-copy">Không. Gói Cơ bản là một website hoàn chỉnh gồm các trang Public cần thiết (Trang chủ, Giới thiệu, Sản phẩm/Dịch vụ, Liên hệ, Chính sách), trang quản trị cơ bản để tự cập nhật nội dung và xem yêu cầu liên hệ, cùng HTTPS, tên miền riêng, SEO nền tảng và hướng dẫn sử dụng.</p></details>
      <details class="faq-item"><summary>Tôi chưa có tên miền hoặc tài khoản hạ tầng thì sao?</summary><p class="faq-answer content-copy">Bạn sẽ được hướng dẫn đăng ký tên miền đứng tên chính mình và mở tài khoản hạ tầng riêng để chủ động kiểm soát mã nguồn, dữ liệu và gia hạn lâu dài.</p></details>
      <details class="faq-item"><summary>Chi phí vận hành hàng tháng có cao không?</summary><p class="faq-answer content-copy">Với website quy mô nhỏ, chúng tôi ưu tiên kiến trúc gọn nhẹ (Cloudflare Pages, Functions, D1) có gói miễn phí phù hợp. Bạn chỉ trả phí cho tên miền riêng và các dịch vụ tùy chọn như API AI, lưu trữ mở rộng hoặc bảo trì khi thực sự cần.</p></details>
      <details class="faq-item"><summary>Các dự án như T Flora hay DAD Explore có phải là chức năng mặc định của website này?</summary><p class="faq-answer content-copy">Không. Đó là các dự án độc lập đã xây dựng hoặc đang phát triển, được trưng bày làm dự án tham khảo để minh chứng năng lực triển khai và cho khách hàng xem trước giao diện thực tế.</p></details>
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
      <a class="btn btn-outline" href="/services">Xem dịch vụ</a>
    </div>
  </section>`;
}

export function ctaBand() {
  return `<section class="cta-band" aria-label="Kêu gọi tư vấn">
    <div>
      <h2>Bạn đang cần xây dựng website hoặc nâng cấp hệ thống hiện tại?</h2>
      <p>Hãy gửi nhu cầu để được tư vấn phạm vi chức năng, gói triển khai và phương án phù hợp với ngân sách thực tế.</p>
    </div>
    <div class="hero-actions">
      <a class="btn btn-nav-cta btn-lg" href="/contact">Nhận tư vấn xây dựng website ${icons.arrowRight(16)}</a>
      <a class="btn btn-ghost-dark btn-lg" href="/plans">Xem bảng giá</a>
    </div>
  </section>`;
}

export function homeView(D) {
  const h = D.home || {};
  const s = D.settings || {};
  const maxHomeProjects = Math.min(6, Math.max(1, Number(h.maxHomeProjects) || 3));
  const refProjects = sortedProjects(D).slice(0, maxHomeProjects);
  const visibleMap = new Map((h.sections || []).map((sec) => [sec.id, sec.visible !== false]));
  const isShown = (id) => (visibleMap.has(id) ? visibleMap.get(id) : true);

  const sectionRenderers = {
    services: () => homeServicesBlock(D),
    capabilities: () => capabilitiesBlock(D, true),
    process: () => processBlock(D, true),
    plans: () => plansSummaryBlock(D),
    products: () => `<section class="section" id="reference-projects">
      <div class="section-head">
        <div>
          <span class="section-kicker">Dự án tham khảo</span>
          <h2>Một số website đã xây dựng &amp; đang phát triển</h2>
          <p class="muted content-copy">Các dự án độc lập giúp minh chứng năng lực thực tế và cho bạn tham khảo giao diện. Website tổng này tập trung cung cấp dịch vụ xây dựng website và giải pháp số theo nhu cầu.</p>
        </div>
        <a class="btn btn-outline btn-sm section-head-btn" href="/solutions#reference-projects">Xem tất cả dự án tham khảo ${icons.arrowRight(14)}</a>
      </div>
      <div class="projects-grid projects-grid-3">${refProjects.map((p) => projectCard(p, true)).join('')}</div>
    </section>`,
    solutions: () => solutionsPreviewBlock(D),
    faq: faqBlock,
  };

  const orderedIds =
    Array.isArray(h.sections) && h.sections.length
      ? h.sections.map((sec) => sec.id)
      : ['services', 'capabilities', 'process', 'plans', 'products', 'faq'];

  const heroMain = safeHref(h.heroImageMain || '/assets/brand/hero-platform.svg', true);

  return `<section class="hero">
      <div class="hero-copy">
        <div class="hero-kicker">${esc(h.heroKicker || 'Dịch vụ xây dựng website & giải pháp số')}</div>
        <h1>${esc(h.heroTitle || 'Xây dựng website chuyên nghiệp - Giải pháp số cho kinh doanh hiện đại')}</h1>
        <p class="hero-lead content-copy">${esc(h.heroLead || s.seoDescription || '')}</p>
        <div class="hero-actions">
          <a class="btn btn-primary btn-lg" href="/services">${esc(h.heroPrimaryCta || 'Khám phá dịch vụ')} ${icons.arrowRight(16)}</a>
          <a class="btn btn-outline btn-lg" href="/contact">${esc(h.heroSecondaryCta || 'Nhận tư vấn xây dựng website')}</a>
          <a class="text-link" href="/solutions#reference-projects">${esc(h.heroTertiaryCta || 'Xem các dự án tham khảo')}</a>
        </div>
      </div>
      <div class="hero-visual hero-visual-single">
        <div class="hero-img-wrap hero-illustration-wrap">
          <img src="${esc(heroMain)}" alt="Minh họa dịch vụ thiết kế website, giao diện quản trị CMS và hiển thị responsive" fetchpriority="high" decoding="async" referrerpolicy="no-referrer">
        </div>
      </div>
      <div class="hero-highlights">
        <div class="hero-stat">
          <div class="hero-stat-head">
            <span class="icon-box icon-box-sm">${icons.globe(16)}</span>
            <strong>Website hoàn chỉnh</strong>
          </div>
          <span>Đủ chức năng nền tảng từ gói Cơ bản</span>
        </div>
        <div class="hero-stat">
          <div class="hero-stat-head">
            <span class="icon-box icon-box-sm">${icons.shield(16)}</span>
            <strong>CMS &amp; CRM tiếng Việt</strong>
          </div>
          <span>Tự cập nhật nội dung &amp; khách hàng</span>
        </div>
        <div class="hero-stat">
          <div class="hero-stat-head">
            <span class="icon-box icon-box-sm">${icons.layers(16)}</span>
            <strong>Tối ưu chi phí</strong>
          </div>
          <span>Kiến trúc gọn nhẹ, dễ mở rộng</span>
        </div>
      </div>
    </section>
    ${orderedIds
      .filter((id) => isShown(id) && sectionRenderers[id])
      .map((id, idx) => {
        const bandCls = idx % 3 === 1 ? 'section-band section-band-blue' : idx % 3 === 2 ? 'section-band section-band-cyan' : 'section-band section-band-surface';
        return `<div class="${bandCls}">${sectionRenderers[id]()}</div>`;
      })
      .join('')}
    ${ctaBand()}`;
}

export function productsPageView(D, activeGroup, searchQuery) {
  const list = sortedProjects(D);
  return `<div class="page-intro">
      <span class="section-kicker">Portfolio năng lực</span>
      <h1>Dự án tham khảo</h1>
      <p class="muted content-copy">Các website và ứng dụng độc lập dưới đây được xây dựng hoặc đang phát triển nhằm minh chứng năng lực thực tế và giúp bạn tham khảo giao diện, chức năng theo từng ngành nghề. Đây không phải danh mục chức năng mặc định của website tổng.</p>
    </div>
    ${productsFilterBlock(list, activeGroup, searchQuery)}
    ${ctaBand()}`;
}

export function projectDetailView(D, p) {
  const demo = safeHref(p.demo);
  const mods = (p.mods || []).map((m) => `<li>${esc(m)}</li>`).join('');
  return `<nav class="breadcrumb" aria-label="Đường dẫn">
      <a href="/">Trang chủ</a> <span aria-hidden="true">/</span>
      <a href="/solutions#reference-projects">Giải pháp &amp; Dự án</a> <span aria-hidden="true">/</span>
      <span>${esc(p.title)}</span>
    </nav>
    <div class="detail-grid">
      <div>${mediaBlock(p, 'detail-media', p.title, true)}</div>
      <div class="detail-panel">
        <div class="card-meta-row">
          <span class="card-group-label">${esc(p.group)}</span>
          ${statusBadge(p.status)}
          <span class="badge badge-blue badge-no-dot">Dự án tham khảo độc lập</span>
        </div>
        <h1>${esc(p.title)}</h1>
        <p class="muted content-copy">${esc(p.detail || p.desc)}</p>
        <ul class="detail-meta-list">
          <li><span class="detail-meta-label">Nền tảng / Kiến trúc</span>${esc(p.arch || 'Đang cập nhật')}</li>
          <li><span class="detail-meta-label">Đối tượng phù hợp</span><span class="content-copy">${esc(p.fit || 'Đang cập nhật')}</span></li>
          <li>
            <details class="inline-accordion">
              <summary>Chức năng tiêu biểu (${(p.mods || []).length})</summary>
              <ul class="module-list">${mods}</ul>
            </details>
          </li>
        </ul>
        <div class="detail-actions">
          ${demo ? `<a class="btn btn-primary" href="${esc(demo)}" target="_blank" rel="noopener noreferrer">Xem website demo ${icons.external(15)}</a>` : ''}
          <a class="btn btn-outline" href="/contact/project-${esc(p.id)}">Tư vấn xây dựng website tương tự</a>
        </div>
      </div>
    </div>
    ${plansSummaryBlock(D)}`;
}

export function solutionsPageView(D, slug, activeGroup = '', searchQuery = '') {
  const list = sortedSolutions(D);
  if (slug) {
    const s = list.find((x) => x.id === slug);
    if (s) {
      return `<nav class="breadcrumb" aria-label="Đường dẫn">
          <a href="/">Trang chủ</a> <span aria-hidden="true">/</span>
          <a href="/solutions">Giải pháp &amp; Dự án</a> <span aria-hidden="true">/</span>
          <span>${esc(s.title)}</span>
        </nav>
        <div class="detail-grid">
          <div>${mediaBlock(s, 'detail-media', s.title, true)}</div>
          <div class="detail-panel solution-detail-content">
            <span class="icon-box" style="margin-bottom:14px">${iconForSolution(s.id)}</span>
            <h1>${esc(s.title)}</h1>
            <p class="muted content-copy">${esc(s.benefits || s.summary)}</p>
            <ul class="detail-meta-list">
              <li>
                <details class="inline-accordion">
                  <summary>Chức năng chính (${(s.features || []).length})</summary>
                  <ul class="module-list">${(s.features || []).map((f) => `<li>${esc(f)}</li>`).join('')}</ul>
                </details>
              </li>
              <li><span class="detail-meta-label">Đối tượng phù hợp</span><span class="content-copy">${esc(s.fit)}</span></li>
              <li><span class="detail-meta-label">Phạm vi triển khai</span><span class="content-copy">${esc(s.scope)}</span></li>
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
  const projects = sortedProjects(D);
  return `<div class="page-intro">
      <span class="section-kicker">Giải pháp &amp; Dự án</span>
      <h1>Giải pháp số &amp; dự án tham khảo</h1>
      <p class="muted content-copy">Các nhóm giải pháp theo mô hình kinh doanh thực tế của cửa hàng, doanh nghiệp dịch vụ, du lịch/lưu trú và vận hành nội bộ, kèm các dự án tham khảo đã triển khai.</p>
    </div>
    <div class="solutions-grid solutions-grid-wide" id="solutions-grid">
      ${list
        .map(
          (s) => `<article class="project-card">
            <a class="card-media-link" href="/solutions/${esc(s.id)}">${mediaBlock(s, 'card-media')}</a>
            <div class="card-body">
              <div class="card-meta-row"><span class="icon-box icon-box-sm">${iconForSolution(s.id)}</span></div>
              <h2 class="card-title"><a href="/solutions/${esc(s.id)}">${esc(s.title)}</a></h2>
              <p class="card-desc content-copy">${esc(s.summary)}</p>
              <div class="card-actions">
                <a class="text-link" href="/solutions/${esc(s.id)}">Xem chi tiết ${icons.arrowRight(14)}</a>
                <a class="btn btn-soft btn-sm" href="/contact/solution-${esc(s.id)}">Nhận tư vấn</a>
              </div>
            </div>
          </article>`
        )
        .join('')}
    </div>
    <nav class="pagination" id="solutions-pagination" aria-label="Phân trang giải pháp"></nav>
    <section class="section" id="reference-projects">
      <div class="section-head">
        <div>
          <span class="section-kicker">Portfolio năng lực</span>
          <h2>Dự án tham khảo</h2>
          <p class="muted content-copy">Các website và ứng dụng độc lập dưới đây được xây dựng hoặc đang phát triển nhằm minh chứng năng lực thực tế và giúp bạn tham khảo giao diện, chức năng theo từng ngành nghề.</p>
        </div>
      </div>
      ${productsFilterBlock(projects, activeGroup, searchQuery)}
    </section>
    ${ctaBand()}`;
}

export function serviceDetailView(D, sv) {
  const plans = sortedPlans(D);
  const matchedPlans = Array.isArray(sv.relatedPlans) && sv.relatedPlans.length
    ? plans.filter((p) => sv.relatedPlans.includes(p.id))
    : [];
  const otherServices = sortedServices(D).filter((x) => x.group === sv.group && x.id !== sv.id).slice(0, 4);

  return `<nav class="breadcrumb" aria-label="Đường dẫn">
      <a href="/">Trang chủ</a> <span aria-hidden="true">/</span>
      <a href="/services">Dịch vụ</a> <span aria-hidden="true">/</span>
      <span>${esc(sv.title)}</span>
    </nav>
    <div class="detail-grid">
      <div class="detail-panel service-detail-content">
        <span class="icon-box" style="margin-bottom:12px">${iconForServiceGroup(sv.group)}</span>
        <div class="card-meta-row"><span class="card-group-label">${esc(sv.group)}</span></div>
        <h1>${esc(sv.title)}</h1>
        <p class="muted content-copy">${esc(sv.desc)}</p>
        ${
          sv.problem
            ? `<div class="detail-callout">
                <span class="detail-meta-label">Nhu cầu giải quyết</span>
                <p class="content-copy" style="margin:0">${esc(sv.problem)}</p>
              </div>`
            : ''
        }
        ${
          sv.benefits
            ? `<div style="margin-top:16px">
                <span class="detail-meta-label">Lợi ích chính</span>
                <p class="content-copy" style="margin:0">${esc(sv.benefits)}</p>
              </div>`
            : ''
        }
        <ul class="detail-meta-list">
          ${
            (sv.features || []).length
              ? `<li>
                  <details class="inline-accordion">
                    <summary>Chức năng bao gồm (${sv.features.length})</summary>
                    <ul class="module-list">${sv.features.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>
                  </details>
                </li>`
              : ''
          }
          ${sv.fit ? `<li><span class="detail-meta-label">Đối tượng phù hợp</span><span class="content-copy">${esc(sv.fit)}</span></li>` : ''}
          ${sv.scope ? `<li><span class="detail-meta-label">Phạm vi triển khai</span><span class="content-copy">${esc(sv.scope)}</span></li>` : ''}
          ${sv.processNote ? `<li><span class="detail-meta-label">Quy trình thực hiện</span><span class="content-copy">${esc(sv.processNote)}</span></li>` : ''}
        </ul>
        <div class="detail-actions">
          <a class="btn btn-primary" href="/contact/service-${esc(sv.id)}">Nhận tư vấn dịch vụ này ${icons.arrowRight(15)}</a>
          <a class="btn btn-outline" href="/services">Tất cả dịch vụ</a>
        </div>
      </div>
      <div class="stack-form">
        <div class="detail-media hero-illustration-wrap">${mediaBlock({ img: sv.img || '/assets/brand/hero-platform.svg', title: sv.title }, 'detail-media-inner', sv.title, true)}</div>
        ${
          matchedPlans.length
            ? `<div class="detail-sidebar-card">
                <h2>Gói dịch vụ phù hợp</h2>
                <div class="related-plan-list">
                  ${matchedPlans
                    .map(
                      (p) => `<a class="related-plan-item" href="/plans/${esc(p.id)}">
                        <div>
                          <strong>Gói ${esc(p.name)}</strong>
                          <span class="field-hint" style="display:block">${esc(p.price)}</span>
                        </div>
                        <span class="text-link">Xem gói ${icons.arrowRight(13)}</span>
                      </a>`
                    )
                    .join('')}
                </div>
              </div>`
            : ''
        }
        ${
          otherServices.length
            ? `<div class="detail-sidebar-card">
                <h2>Dịch vụ cùng nhóm</h2>
                <ul class="related-link-list">
                  ${otherServices.map((o) => `<li><a href="/services/${esc(o.id)}">${esc(o.title)} ${icons.arrowRight(13)}</a></li>`).join('')}
                </ul>
              </div>`
            : ''
        }
      </div>
    </div>
    ${ctaBand()}`;
}

export function servicesPageView(D) {
  const list = sortedServices(D);
  const groups = [...new Set(list.map((s) => s.group))];
  return `<div class="page-intro">
      <span class="section-kicker">Dịch vụ &amp; Báo giá</span>
      <h1>Dịch vụ xây dựng website &amp; bảng giá tham khảo</h1>
      <p class="muted content-copy">Dịch vụ được phân thành từng nhóm rõ ràng, kèm các gói báo giá minh bạch ngay bên dưới để bạn dễ dàng lựa chọn theo nhu cầu và ngân sách.</p>
    </div>
    ${groups
      .map((g) => {
        const items = list.filter((s) => s.group === g);
        return `<section class="service-section">
          <div class="service-section-head">
            <span class="icon-box">${iconForServiceGroup(g)}</span>
            <div>
              <h2 style="margin:0">${esc(g)}</h2>
              <span class="field-hint">${items.length} hạng mục dịch vụ</span>
            </div>
          </div>
          <div class="services-card-grid">
            ${items
              .map(
                (i) => `<article class="service-row-card">
                  <div class="service-row-card-body">
                    <h3><a href="/services/${esc(i.id)}">${esc(i.title)}</a></h3>
                    <p class="service-row-card-desc content-copy">${esc(i.desc)}</p>
                    ${
                      (i.features || []).length
                        ? `<details class="inline-accordion">
                            <summary>Chức năng chính (${i.features.length})</summary>
                            <ul class="module-list">${i.features.slice(0, 4).map((f) => `<li>${esc(f)}</li>`).join('')}</ul>
                          </details>`
                        : ''
                    }
                  </div>
                  <div class="service-row-card-actions">
                    <a class="btn btn-outline btn-sm" href="/services/${esc(i.id)}">Xem chi tiết ${icons.arrowRight(14)}</a>
                    <a class="btn btn-primary btn-sm" href="/contact/service-${esc(i.id)}">Tư vấn</a>
                  </div>
                </article>`
              )
              .join('')}
          </div>
        </section>`;
      })
      .join('')}
    ${plansSection(D, false, true)}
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
            <div class="prose content-copy">${renderSafeMarkdown(post.body)}</div>
            <p style="margin-top:28px"><a class="text-link" href="/blog">${icons.arrowLeft(14)} Quay lại chuyên mục Kiến thức</a></p>
          </article>
          ${ctaBand()}`,
      };
    }
  }
  const cats = [...new Set(posts.map((x) => x.category || 'Kiến thức website'))];
  const filtered = activeBlogCat ? posts.filter((x) => (x.category || 'Kiến thức website') === activeBlogCat) : posts;
  const catOptions = [
    `<option value=""${activeBlogCat === '' ? ' selected' : ''}>Tất cả chuyên mục (${posts.length})</option>`,
    ...cats.map((c) => {
      const count = posts.filter((x) => (x.category || 'Kiến thức website') === c).length;
      return `<option value="${esc(c)}"${activeBlogCat === c ? ' selected' : ''}>${esc(c)} (${count})</option>`;
    }),
  ].join('');

  return {
    post: null,
    html: `<div class="page-intro">
        <span class="section-kicker">Chia sẻ thực tế</span>
        <h1>Kiến thức và hướng dẫn</h1>
        <p class="muted content-copy">Kinh nghiệm thực tế về xây dựng website, quản trị CMS, chi phí hạ tầng web và vận hành kinh doanh online.</p>
      </div>
      <div class="filter-toolbar">
        <div class="filter-select-wrap">
          <label for="blog-cat-select">Chuyên mục</label>
          <select id="blog-cat-select" aria-label="Lọc bài viết theo chuyên mục">${catOptions}</select>
        </div>
      </div>
      <div class="posts-grid" id="blog-grid">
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
                  <p class="content-copy">${esc(x.excerpt || '')}</p>
                  <span class="text-link">Đọc bài viết ${icons.arrowRight(14)}</span>
                </div>
              </a>`
            )
            .join('') || '<div class="empty-state">Chưa có bài viết trong chuyên mục này.</div>'
        }
      </div>
      <nav class="pagination" id="blog-pagination" aria-label="Phân trang bài viết"></nav>`,
  };
}

export function aboutView(D) {
  const s = D.settings || {};
  const brand = s.name || DEFAULT_BRAND.name;
  return `<div class="page-intro">
      <span class="section-kicker">Về chúng tôi</span>
      <h1>Giới thiệu ${esc(brand)}</h1>
      ${(s.tagline || s.taglineEn) ? `<p class="muted content-copy">${esc([s.tagline, s.taglineEn].filter(Boolean).join(' - '))}</p>` : ''}
    </div>
    <div class="about-grid">
      <div class="legal-item">
        <div class="card-inline-head">
          <span class="icon-box icon-box-sm">${icons.compass(18)}</span>
          <h2>Định hướng dịch vụ</h2>
        </div>
        <p class="content-copy">Chúng tôi xây dựng website và giải pháp số phù hợp với nhu cầu thực tế, giúp cá nhân, hộ kinh doanh và doanh nghiệp giới thiệu thương hiệu, phát triển kinh doanh, quản lý hoạt động và từng bước chuyển đổi số.</p>
        <p class="muted content-copy">Các dự án độc lập như T Flora, Autopost, DAD Explore và Wanderer’s Journeys được chia sẻ trong mục Dự án tham khảo nhằm minh chứng năng lực thực tế thay vì sử dụng số liệu chưa kiểm chứng.</p>
      </div>
      <div class="legal-item">
        <div class="card-inline-head">
          <span class="icon-box icon-box-sm">${icons.shield(18)}</span>
          <h2>Ba nguyên tắc triển khai</h2>
        </div>
        <ul class="module-list">
          <li>Gói Cơ bản đã là một website hoàn chỉnh, đủ chức năng nền tảng.</li>
          <li>Phạm vi, chức năng và chi phí bên thứ ba được trao đổi minh bạch trước khi làm.</li>
          <li>Bàn giao quyền quản trị, tài liệu sử dụng và hỗ trợ nâng cấp từng giai đoạn.</li>
        </ul>
      </div>
    </div>
    ${capabilitiesBlock(D, false)}
    ${processBlock(D, false)}
    ${ctaBand()}`;
}

export function contactView(D, target) {
  let preselect = 'Tư vấn chung';
  if (target?.startsWith('plan-')) {
    const x = (D.plans || []).find((p) => p.id === target.slice(5));
    if (x) preselect = `Gói ${x.name}`;
  } else if (target?.startsWith('project-')) {
    const p = (D.projects || []).find((x) => x.id === target.slice(8));
    if (p) preselect = `Dự án tương tự: ${p.title}`;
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
    ...sortedServices(D).map((sv) => `Dịch vụ: ${sv.title}`),
    ...sortedPlans(D).map((x) => `Gói ${x.name}`),
    ...sortedSolutions(D).map((sl) => `Giải pháp: ${sl.title}`),
    ...sortedProjects(D).map((p) => `Dự án tương tự: ${p.title}`),
  ];

  const customerTypes = ['Cá nhân kinh doanh', 'Hộ kinh doanh', 'Doanh nghiệp nhỏ', 'Khác'];
  const budgets = [
    { value: '', label: 'Chưa xác định' },
    { value: 'Dưới 5 triệu', label: 'Dưới 5 triệu' },
    { value: '5 - 15 triệu', label: '5 - 15 triệu' },
    { value: '15 - 30 triệu', label: '15 - 30 triệu' },
    { value: 'Trên 30 triệu', label: 'Trên 30 triệu' },
  ];

  return `<div class="contact-layout">
      <div class="contact-info-card">
        <span class="badge badge-blue badge-no-dot" style="margin-bottom:14px">Tư vấn theo nhu cầu</span>
        <h1>Liên hệ và nhận tư vấn</h1>
        <p class="content-copy">Chỉ cần điền họ tên, một kênh liên hệ chính và nhu cầu ngắn gọn. Các trường khác không bắt buộc.</p>
        <ul class="detail-meta-list">
          ${s.phone ? `<li><span class="detail-meta-label">Điện thoại</span><a href="tel:${esc(String(s.phone).replace(/[^+\d]/g, ''))}">${esc(s.phone)}</a></li>` : ''}
          ${zaloHref ? `<li><span class="detail-meta-label">Zalo</span><a href="${esc(zaloHref)}" target="_blank" rel="noopener noreferrer">Nhắn Zalo (${esc(s.zalo)}) ${icons.external(13)}</a></li>` : ''}
          ${s.email ? `<li><span class="detail-meta-label">Email</span><a href="mailto:${esc(s.email)}">${esc(s.email)}</a></li>` : ''}
          ${fbHref ? `<li><span class="detail-meta-label">Facebook</span><a href="${esc(fbHref)}" target="_blank" rel="noopener noreferrer">Trang Facebook ${icons.external(13)}</a></li>` : ''}
          ${s.address ? `<li><span class="detail-meta-label">Địa chỉ</span>${esc(s.address)}</li>` : ''}
          <li><span class="detail-meta-label">Cam kết dữ liệu</span>Thông tin chỉ dùng để phản hồi tư vấn. Xem <a href="/legal">chính sách bảo vệ dữ liệu cá nhân</a>.</li>
        </ul>
      </div>
      <div class="form-card">
        <p class="field-hint" style="margin:0 0 14px">Các trường có dấu <span class="req-mark" aria-hidden="true">*</span> là bắt buộc.</p>
        <form id="lead-form" class="stack-form" novalidate>
          <div class="form-row-2">
            <div class="field">
              <label for="lead-name">Họ và tên <span class="req-mark" aria-hidden="true">*</span></label>
              <input id="lead-name" name="name" type="text" required maxlength="120" placeholder="Ví dụ: Nguyễn Minh Anh" autocomplete="name">
            </div>
            <div class="field">
              <label for="lead-phone">Số điện thoại / Liên hệ chính <span class="req-mark" aria-hidden="true">*</span></label>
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
                  (ct) => `<label class="choice-card">
                    <input type="radio" name="customer_type" value="${esc(ct)}">
                    <span>${esc(ct)}</span>
                  </label>`
                )
                .join('')}
            </div>
          </fieldset>
          <div class="form-row-2">
            <div class="field">
              <label for="lead-pick">Dịch vụ / gói quan tâm</label>
              <select id="lead-pick" name="pick">
                ${options.map((opt) => `<option value="${esc(opt)}"${opt === preselect ? ' selected' : ''}>${esc(opt)}</option>`).join('')}
              </select>
            </div>
            <div class="field">
              <label for="lead-industry">Lĩnh vực (tùy chọn)</label>
              <input id="lead-industry" name="industry" type="text" maxlength="120" placeholder="Ví dụ: Bán lẻ, dịch vụ, du lịch">
            </div>
          </div>
          <fieldset class="field" style="border:0;padding:0;margin:0">
            <legend style="font-size:0.89rem;font-weight:600;color:var(--primary-dark);margin-bottom:6px">Ngân sách dự kiến (không bắt buộc)</legend>
            <div class="choice-grid-compact">
              ${budgets
                .map(
                  (b) => `<label class="choice-chip">
                    <input type="radio" name="budget" value="${esc(b.value)}">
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
              <option value="Trong 1-3 tháng">Trong 1-3 tháng</option>
            </select>
          </div>
          <div class="field">
            <label for="lead-note">Mô tả ngắn nhu cầu</label>
            <textarea id="lead-note" name="note" maxlength="1500" placeholder="Bạn đang cần xây dựng loại website nào, tính năng mong muốn hoặc gặp vướng mắc gì?"></textarea>
          </div>
          <label class="checkbox-row" style="align-items:flex-start">
            <input type="checkbox" name="consent" id="lead-consent" required style="margin-top:3px">
            <span>Tôi đồng ý cho phép lưu và xử lý thông tin trên để phản hồi yêu cầu tư vấn theo <a href="/legal">chính sách bảo vệ dữ liệu cá nhân</a>. <span class="req-mark" aria-hidden="true">*</span></span>
          </label>
          <label class="checkbox-row" style="align-items:flex-start">
            <input type="checkbox" name="marketing_consent" id="lead-marketing" style="margin-top:3px">
            <span class="field-hint" style="font-size:0.88rem">Tùy chọn: Tôi đồng ý nhận thông tin bài viết, dịch vụ mới (có thể rút lại sự đồng ý bất kỳ lúc nào).</span>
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
      <p class="muted content-copy">Quy định sử dụng, bảo vệ dữ liệu cá nhân (tham chiếu Luật 91/2025/QH15 &amp; Nghị định 356/2025/NĐ-CP) và nguyên tắc dịch vụ trên ${esc(domain)}.</p>
      ${s.legalOwner ? `<p class="field-hint" style="margin-top:8px"><strong>Đơn vị/Chủ sở hữu vận hành:</strong> ${esc(s.legalOwner)}${s.address ? ` · ${esc(s.address)}` : ''}</p>` : ''}
      ${s.privacyContact ? `<p class="field-hint" style="margin-top:4px"><strong>Đầu mối dữ liệu cá nhân:</strong> ${esc(s.privacyContact)}</p>` : ''}
    </div>
    <div class="legal-grid">
      ${Object.entries(D.pages || {})
        .map(
          ([title, content]) => `<section class="legal-item"><h2>${esc(title)}</h2><p class="preserve-lines muted content-copy">${esc(content)}</p></section>`
        )
        .join('')}
    </div>`;
}

export function renderFooterHtml(D) {
  const s = D.settings || {};
  const brand = s.name || DEFAULT_BRAND.name;
  const footerLogoUrl = safeHref(s.logoDarkUrl || DEFAULT_BRAND.logoDarkUrl, true);
  const year = new Date().getFullYear();
  const zaloHref = s.zalo ? safeHref(`https://zalo.me/${String(s.zalo).replace(/\D/g, '')}`) : '';
  const fbHref = safeHref(s.facebook);
  const products = sortedProjects(D).filter((p) => safeHref(p.demo));
  const hasContact = Boolean(s.email || s.phone || zaloHref || fbHref);

  return `<div class="container">
    <div class="footer-grid">
      <div class="footer-col">
        <a class="footer-brand" href="/">
          ${footerLogoUrl ? `<img class="footer-logo-img" src="${esc(footerLogoUrl)}" alt="${esc(brand)} - ${esc(s.tagline || 'Kiến tạo giá trị số - Kết nối tương lai')}" width="234" height="54">` : `<span class="brand-mark" aria-hidden="true">${esc(s.shortName || DEFAULT_BRAND.shortName)}</span><span>${esc(brand)}</span>`}
        </a>
        <p class="footer-desc content-copy">${esc(s.footerNote || 'Chúng tôi xây dựng website và giải pháp số phù hợp với nhu cầu thực tế, giúp khách hàng phát triển kinh doanh và từng bước chuyển đổi số.')}</p>
        ${s.tagline ? `<span class="footer-tagline">${esc(s.tagline)}</span>` : ''}
        ${s.legalOwner ? `<p class="footer-owner-line">Vận hành: ${esc(s.legalOwner)}</p>` : ''}
      </div>

      <div class="footer-col">
        <h3>Dịch vụ &amp; Khám phá</h3>
        <ul class="footer-list">
          <li><a href="/services">Dịch vụ &amp; Báo giá</a></li>
          <li><a href="/solutions">Giải pháp &amp; Dự án</a></li>
          <li><a href="/blog">Kiến thức</a></li>
          <li><a href="/about">Giới thiệu</a></li>
          <li><a href="/legal">Chính sách &amp; điều khoản</a></li>
        </ul>
      </div>

      <div class="footer-col">
        <h3>Dự án tham khảo</h3>
        <ul class="footer-list">
          ${products
            .map((p) => {
              const shortName = String(p.title || '').split(' - ')[0].trim();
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
                <li><button type="button" class="footer-link-btn" id="privacy-prefs-btn">Tùy chọn thống kê</button></li>
              </ul>`
            : `<p class="footer-contact-note">Gửi yêu cầu trực tiếp qua biểu mẫu để nhận phản hồi tư vấn.</p>
               <div class="footer-cta-row">
                 <a class="btn btn-primary btn-sm" href="/contact">Nhận tư vấn</a>
                 <button type="button" class="footer-link-btn" id="privacy-prefs-btn">Tùy chọn thống kê</button>
               </div>`
        }
      </div>
    </div>
  </div>
  <div class="footer-bottom">
    <div class="container footer-bottom-inner">
      <span>Copyright © ${year} by ${esc(brand)}. Bảo lưu mọi quyền.</span>
    </div>
  </div>`;
}
