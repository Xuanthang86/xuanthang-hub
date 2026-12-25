import { DEFAULT_BRAND, apiFetch, applyBrandTheme, loadSiteData, safeHref, validateLeadInput } from '../shared.js';
import { initAnalytics, openPrivacyBar, trackCta, trackFormStart, trackFormSubmit, trackPageView } from './analytics.js';
import { updateSeo } from './seo.js';
import {
  aboutView,
  blogView,
  contactView,
  homeView,
  legalView,
  notFoundView,
  planDetailView,
  plansSection,
  productsPageView,
  projectDetailView,
  renderFooterHtml,
  serviceDetailView,
  servicesPageView,
  solutionsPageView,
  sortedPlans,
  sortedProjects,
  sortedServices,
  sortedSolutions,
} from './views.js';

const $ = (s) => document.querySelector(s);
let D = null;
let activeGroup = '';
let searchQuery = '';
let activeBlogCat = '';

const CLEAN_PREFIXES = ['/products', '/p/', '/solutions', '/services', '/plans', '/blog', '/about', '/contact', '/legal'];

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
        : route === ''
          ? 'home'
          : '';
  document.querySelectorAll('[data-nav]').forEach((el) => {
    const isActive = el.getAttribute('data-nav') === key;
    el.classList.toggle('is-active', isActive);
    if (isActive) el.setAttribute('aria-current', 'page');
    else el.removeAttribute('aria-current');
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

function parseRoute() {
  // Support legacy hash bookmarks (#/products -> /products)
  if (window.location.hash.startsWith('#/')) {
    const clean = window.location.hash.slice(1) || '/';
    window.history.replaceState(null, '', clean);
  }
  const pathname = (window.location.pathname || '/').replace(/\/+$/, '') || '/';
  const parts = pathname.split('/').filter(Boolean);
  return { pathname, route: parts[0] || '', id: parts[1] || '' };
}

let navTimer = null;
function triggerPageTransition() {
  const bar = $('#nav-progress');
  const appEl = $('#app');
  if (bar) {
    if (navTimer) clearTimeout(navTimer);
    bar.classList.remove('is-done');
    bar.classList.add('is-running');
    navTimer = setTimeout(() => {
      bar.classList.remove('is-running');
      bar.classList.add('is-done');
      setTimeout(() => bar.classList.remove('is-done'), 320);
    }, 180);
  }
  if (appEl) {
    appEl.classList.remove('is-entering');
    void appEl.offsetWidth;
    appEl.classList.add('is-entering');
  }
}

function navigate(url, replace = false) {
  const target = url.startsWith('/') ? url : `/${url}`;
  if (replace) window.history.replaceState(null, '', target);
  else if (window.location.pathname !== target) window.history.pushState(null, '', target);
  render(true);
}

function render(animate = false) {
  if (!D) return;
  const { pathname, route, id } = parseRoute();
  const s = D.settings || {};
  const brandName = s.name || DEFAULT_BRAND.name;
  const appEl = $('#app');
  let html = '';
  let viewTitle = '';

  if (route === 'products') {
    html = productsPageView(D, activeGroup, searchQuery);
    updateSeo(s, {
      title: `Dự án tham khảo | ${brandName}`,
      description: 'Tham khảo các dự án website và công cụ số độc lập đã xây dựng hoặc đang phát triển theo nhiều mô hình kinh doanh.',
      path: '/products',
      breadcrumbs: [
        { name: 'Trang chủ', path: '/' },
        { name: 'Dự án tham khảo', path: '/products' },
      ],
    });
  } else if (route === 'p') {
    const p = sortedProjects(D).find((x) => x.id === id);
    if (p) {
      viewTitle = p.title;
      html = projectDetailView(D, p);
      updateSeo(s, {
        title: `${p.title} - Dự án tham khảo | ${brandName}`,
        description: p.desc,
        image: p.img,
        path: `/p/${p.id}`,
        breadcrumbs: [
          { name: 'Trang chủ', path: '/' },
          { name: 'Dự án tham khảo', path: '/products' },
          { name: p.title, path: `/p/${p.id}` },
        ],
      });
    } else {
      html = notFoundView();
      updateSeo(s, { title: `Không tìm thấy dự án | ${brandName}`, path: pathname });
    }
  } else if (route === 'solutions') {
    html = solutionsPageView(D, id);
    const sol = id ? sortedSolutions(D).find((x) => x.id === id) : null;
    if (sol) viewTitle = sol.title;
    updateSeo(s, {
      title: sol ? (sol.seoTitle || `${sol.title} | ${brandName}`) : `Giải pháp website & chuyển đổi số | ${brandName}`,
      description: sol ? (sol.seoDescription || sol.summary) : 'Giải pháp website cho cửa hàng bán lẻ, doanh nghiệp, dịch vụ, du lịch/lưu trú và quản lý nội bộ.',
      image: sol?.img,
      path: sol ? `/solutions/${sol.id}` : '/solutions',
      breadcrumbs: [
        { name: 'Trang chủ', path: '/' },
        { name: 'Giải pháp', path: '/solutions' },
        ...(sol ? [{ name: sol.title, path: `/solutions/${sol.id}` }] : []),
      ],
    });
  } else if (route === 'services') {
    const sv = id ? sortedServices(D).find((x) => x.id === id) : null;
    if (id && sv) {
      viewTitle = sv.title;
      html = serviceDetailView(D, sv);
      updateSeo(s, {
        title: sv.seoTitle || `${sv.title} | ${brandName}`,
        description: sv.seoDescription || sv.desc,
        image: sv.img,
        path: `/services/${sv.id}`,
        breadcrumbs: [
          { name: 'Trang chủ', path: '/' },
          { name: 'Dịch vụ', path: '/services' },
          { name: sv.title, path: `/services/${sv.id}` },
        ],
      });
    } else if (id && !sv) {
      html = notFoundView();
      updateSeo(s, { title: `Không tìm thấy dịch vụ | ${brandName}`, path: pathname });
    } else {
      html = servicesPageView(D);
      updateSeo(s, {
        title: `Dịch vụ thiết kế & xây dựng website | ${brandName}`,
        description: 'Thiết kế website doanh nghiệp, bán hàng, du lịch, CMS/CRM, nâng cấp tối ưu, tích hợp AI và tự động hóa quy trình.',
        path: '/services',
        breadcrumbs: [
          { name: 'Trang chủ', path: '/' },
          { name: 'Dịch vụ', path: '/services' },
        ],
      });
    }
  } else if (route === 'plans') {
    const plan = id ? sortedPlans(D).find((x) => x.id === id) : null;
    if (id && plan) {
      viewTitle = `Gói ${plan.name}`;
      html = planDetailView(D, plan);
      updateSeo(s, {
        title: `Gói ${plan.name} | Bảng giá | ${brandName}`,
        description: plan.desc || `Chi tiết hạng mục và quyền lợi của gói ${plan.name}.`,
        path: `/plans/${plan.id}`,
        breadcrumbs: [
          { name: 'Trang chủ', path: '/' },
          { name: 'Bảng giá', path: '/plans' },
          { name: `Gói ${plan.name}`, path: `/plans/${plan.id}` },
        ],
      });
    } else if (id && !plan) {
      html = notFoundView();
      updateSeo(s, { title: `Không tìm thấy gói dịch vụ | ${brandName}`, path: pathname });
    } else {
      html = plansSection(D, true);
      updateSeo(s, {
        title: `Bảng giá & gói dịch vụ | ${brandName}`,
        description: 'Các gói thiết kế website và giải pháp số minh bạch cho cá nhân, hộ kinh doanh và doanh nghiệp nhỏ.',
        path: '/plans',
        breadcrumbs: [
          { name: 'Trang chủ', path: '/' },
          { name: 'Bảng giá', path: '/plans' },
        ],
      });
    }
  } else if (route === 'blog') {
    const res = blogView(D, id, activeBlogCat);
    html = res.html;
    if (res.post) {
      viewTitle = res.post.title;
      updateSeo(s, {
        title: res.post.seoTitle || `${res.post.title} | ${brandName}`,
        description: res.post.seoDescription || res.post.excerpt,
        image: res.post.img,
        type: 'article',
        path: `/blog/${res.post.id}`,
        article: res.post,
        breadcrumbs: [
          { name: 'Trang chủ', path: '/' },
          { name: 'Kiến thức', path: '/blog' },
          { name: res.post.title, path: `/blog/${res.post.id}` },
        ],
      });
    } else {
      updateSeo(s, {
        title: `Kiến thức & hướng dẫn | ${brandName}`,
        description: 'Chia sẻ thực tế về website, quản trị, chi phí hạ tầng web và công cụ số cho hộ kinh doanh.',
        path: '/blog',
        breadcrumbs: [
          { name: 'Trang chủ', path: '/' },
          { name: 'Kiến thức', path: '/blog' },
        ],
      });
    }
  } else if (route === 'about') {
    html = aboutView(D);
    updateSeo(s, {
      title: `Giới thiệu | ${brandName}`,
      description: s.tagline || `Định hướng phát triển và năng lực triển khai sản phẩm công nghệ, giải pháp số của ${brandName}.`,
      path: '/about',
      breadcrumbs: [
        { name: 'Trang chủ', path: '/' },
        { name: 'Giới thiệu', path: '/about' },
      ],
    });
  } else if (route === 'contact') {
    html = contactView(D, id);
    updateSeo(s, {
      title: `Liên hệ tư vấn | ${brandName}`,
      description: 'Gửi yêu cầu tư vấn thiết kế website, giải pháp bán hàng, du lịch hoặc công cụ hỗ trợ đăng bài.',
      path: '/contact',
      breadcrumbs: [
        { name: 'Trang chủ', path: '/' },
        { name: 'Liên hệ', path: '/contact' },
      ],
    });
  } else if (route === 'legal') {
    html = legalView(D);
    updateSeo(s, {
      title: `Điều khoản & chính sách bảo mật | ${brandName}`,
      description: 'Quy định sử dụng, bảo mật thông tin khách hàng và nguyên tắc bàn giao dịch vụ.',
      path: '/legal',
      breadcrumbs: [
        { name: 'Trang chủ', path: '/' },
        { name: 'Chính sách', path: '/legal' },
      ],
    });
  } else if (route === '') {
    html = homeView(D);
    updateSeo(s, { path: '/' });
  } else {
    html = notFoundView();
    updateSeo(s, { title: `404 - Không tìm thấy trang | ${brandName}`, path: pathname });
  }

  appEl.innerHTML = html;
  if (animate) triggerPageTransition();
  updateActiveNav(route);
  closeMobileNav();
  wireImageFallbacks();
  trackPageView(pathname, route, id, viewTitle);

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
          b.setAttribute('aria-pressed', String(b === btn));
        });
        applyProjectFilters();
      });
    });
    const resetBtn = $('#reset-project-filters');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        activeGroup = '';
        searchQuery = '';
        qInput.value = '';
        document.querySelectorAll('[data-filter-group]').forEach((b, idx) => {
          b.classList.toggle('is-active', idx === 0);
          b.setAttribute('aria-pressed', String(idx === 0));
        });
        applyProjectFilters();
      });
    }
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
    let startedForm = false;
    form.addEventListener('focusin', () => {
      if (!startedForm) {
        startedForm = true;
        trackFormStart(pathname);
      }
    });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const msg = $('#lead-msg');
      const submitBtn = $('#lead-submit');
      const fd = new FormData(form);
      const marketingOptIn = form.querySelector('#lead-marketing')?.checked === true;
      const baseNote = String(fd.get('note') || '').trim();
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
        note: marketingOptIn ? `${baseNote}\n[Đồng ý nhận thông tin bài viết/sản phẩm mới]`.trim() : baseNote,
        consent: form.querySelector('#lead-consent')?.checked === true,
      };
      const checked = validateLeadInput(rawPayload);
      if (!checked.ok) {
        msg.className = 'form-feedback is-err';
        msg.textContent = checked.error;
        return;
      }
      submitBtn.disabled = true;
      msg.className = 'form-feedback is-info';
      msg.textContent = 'Đang gửi yêu cầu…';
      try {
        const res = await apiFetch('leads', checked.data);
        const data = await res.json().catch(() => ({}));
        if (res.ok) {
          msg.className = 'form-feedback is-ok';
          msg.textContent = 'Đã nhận yêu cầu tư vấn. Cảm ơn bạn đã liên hệ!';
          trackFormSubmit(checked.data.pick, pathname);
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

function isSpaHref(href) {
  if (!href) return false;
  if (href === '/') return true;
  if (href.startsWith('/admin') || href.startsWith('/api')) return false;
  return CLEAN_PREFIXES.some((prefix) => href === prefix || href.startsWith(prefix.endsWith('/') ? prefix : `${prefix}/`));
}

function handleGlobalClick(e) {
  const prefBtn = e.target.closest('#privacy-prefs-btn');
  if (prefBtn) {
    e.preventDefault();
    openPrivacyBar(true);
    return;
  }

  const link = e.target.closest('a[href]');
  if (!link) return;
  const rawHref = link.getAttribute('href') || '';
  if (link.classList.contains('btn-primary') || link.classList.contains('btn-nav-cta') || rawHref.startsWith('/contact')) {
    const label = (link.textContent || rawHref).trim().slice(0, 80);
    trackCta(label, window.location.pathname);
  }
  if (link.target === '_blank' || link.hasAttribute('download')) return;
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;

  if (rawHref.startsWith('#/')) {
    e.preventDefault();
    navigate(rawHref.slice(1));
    return;
  }
  if (rawHref.startsWith('/') && isSpaHref(rawHref)) {
    e.preventDefault();
    navigate(rawHref);
  }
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
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeMobileNav();
  });
  document.addEventListener('click', handleGlobalClick);
  window.addEventListener('popstate', () => render(true));
  window.addEventListener('hashchange', () => {
    if (window.location.hash.startsWith('#/')) {
      navigate(window.location.hash.slice(1), true);
    }
  });

  try {
    D = await loadSiteData();
    applyBrandTheme(D.settings);
    const s = D.settings || {};
    const brandName = s.name || DEFAULT_BRAND.name;
    const brandLogoImg = $('#brand-logo-img');
    const brandEl = $('#brand');
    const headerLogo = safeHref(s.logoDarkUrl || DEFAULT_BRAND.logoDarkUrl, true);
    if (brandLogoImg && headerLogo) {
      brandLogoImg.setAttribute('src', headerLogo);
      brandLogoImg.setAttribute('alt', `${brandName} - ${s.englishDesc || DEFAULT_BRAND.englishDesc}`);
    }
    if (brandEl) brandEl.setAttribute('aria-label', `${brandName} - Trang chủ`);
    $('#foot').innerHTML = renderFooterHtml(D);
    render();
    initAnalytics(() => {
      const cur = parseRoute();
      trackPageView(cur.pathname, cur.route, cur.id, '');
    });
  } catch {
    $('#app').innerHTML = '<div class="empty-state"><h2>Chưa tải được dữ liệu</h2><p>Vui lòng tải lại trang sau ít phút.</p></div>';
  }
}

init();
