import { DEFAULT_BRAND, apiFetch, applyBrandTheme, loadCachedSiteData, loadSiteData, safeHref, setAssetAttr, validateLeadInput } from '../shared.js?v=20261225k';
import { trackCta, trackFormStart, trackFormSubmit, trackPageView } from './analytics.js?v=20261225k';
import { updateSeo } from './seo.js?v=20261225k';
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
} from './views.js?v=20261225l';

const $ = (s) => document.querySelector(s);
let D = null;
let activeGroup = '';
let searchQuery = '';
let activeBlogCat = '';
let projectPage = 1;
let solutionPage = 1;
let blogPage = 1;
let lastBreakpoint = '';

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

function getBreakpoint() {
  const w = window.innerWidth;
  if (w >= 1200) return 'wide';
  if (w >= 961) return 'desktop';
  if (w >= 641) return 'tablet';
  return 'mobile';
}

function getPageSize(kind) {
  const bp = getBreakpoint();
  if (kind === 'solutions') {
    if (bp === 'wide') return 8;
    if (bp === 'desktop') return 6;
    if (bp === 'tablet') return 4;
    return 3;
  }
  if (kind === 'blog') {
    // 4 columns x 1 row on laptop/PC, 2 columns on tablet, 1 column on mobile
    if (bp === 'mobile') return 2;
    return 4;
  }
  // projects
  if (bp === 'wide') return 4;
  if (bp === 'desktop') return 3;
  return 2;
}

function scrollToGridTop(el) {
  if (!el) return;
  const top = el.getBoundingClientRect().top + window.scrollY - 96;
  window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
}

function renderPagination(container, totalItems, pageSize, currentPage, onPageChange) {
  if (!container) return;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  if (totalPages <= 1) {
    container.innerHTML = '';
    container.hidden = true;
    return;
  }
  container.hidden = false;
  container.innerHTML = '';

  const makeBtn = (label, page, disabled, isActive, ariaLabel) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `pagination-btn${isActive ? ' is-active' : ''}`;
    btn.textContent = label;
    btn.disabled = disabled;
    if (ariaLabel) btn.setAttribute('aria-label', ariaLabel);
    if (isActive) btn.setAttribute('aria-current', 'page');
    if (!disabled && !isActive) {
      btn.addEventListener('click', () => onPageChange(page));
    }
    return btn;
  };

  container.appendChild(makeBtn('Trước', currentPage - 1, currentPage <= 1, false, 'Trang trước'));
  for (let p = 1; p <= totalPages; p += 1) {
    container.appendChild(makeBtn(String(p), p, false, p === currentPage, `Trang ${p}`));
  }
  container.appendChild(makeBtn('Sau', currentPage + 1, currentPage >= totalPages, false, 'Trang sau'));

  const info = document.createElement('span');
  info.className = 'pagination-info tabular';
  info.textContent = `Trang ${currentPage} / ${totalPages}`;
  container.appendChild(info);
}

function applyProjectFilters(resetPage = false) {
  const grid = $('#projects-grid');
  if (!grid) return;
  if (resetPage) projectPage = 1;
  const q = searchQuery.trim().toLowerCase();
  const allCards = [...grid.querySelectorAll('.project-card')];
  const matched = [];
  allCards.forEach((card) => {
    const matchGroup = !activeGroup || card.dataset.group === activeGroup;
    const matchSearch = !q || (card.dataset.search || '').includes(q);
    if (matchGroup && matchSearch) matched.push(card);
    else card.hidden = true;
  });

  const pageSize = getPageSize('projects');
  const totalPages = Math.max(1, Math.ceil(matched.length / pageSize));
  if (projectPage > totalPages) projectPage = totalPages;
  if (projectPage < 1) projectPage = 1;

  const start = (projectPage - 1) * pageSize;
  const end = start + pageSize;
  matched.forEach((card, idx) => {
    card.hidden = idx < start || idx >= end;
  });

  const empty = $('#projects-empty');
  if (empty) empty.hidden = matched.length > 0;

  renderPagination($('#projects-pagination'), matched.length, pageSize, projectPage, (nextPage) => {
    projectPage = nextPage;
    applyProjectFilters(false);
    scrollToGridTop(grid);
  });
}

function applySimplePagination(gridSel, pagerSel, kind, getPage, setPage) {
  const grid = $(gridSel);
  if (!grid) return;
  const cards = [...grid.querySelectorAll(kind === 'solutions' ? '.project-card' : '.post-card')];
  const pageSize = getPageSize(kind);
  const totalPages = Math.max(1, Math.ceil(cards.length / pageSize));
  let cur = getPage();
  if (cur > totalPages) cur = totalPages;
  if (cur < 1) cur = 1;
  setPage(cur);

  const start = (cur - 1) * pageSize;
  const end = start + pageSize;
  cards.forEach((card, idx) => {
    card.hidden = idx < start || idx >= end;
  });

  renderPagination($(pagerSel), cards.length, pageSize, cur, (nextPage) => {
    setPage(nextPage);
    applySimplePagination(gridSel, pagerSel, kind, getPage, setPage);
    scrollToGridTop(grid);
  });
}

function refreshActivePagination() {
  if ($('#projects-grid')) applyProjectFilters(false);
  if ($('#solutions-grid')) {
    applySimplePagination('#solutions-grid', '#solutions-pagination', 'solutions', () => solutionPage, (p) => { solutionPage = p; });
  }
  if ($('#blog-grid')) {
    applySimplePagination('#blog-grid', '#blog-pagination', 'blog', () => blogPage, (p) => { blogPage = p; });
  }
}

function updateActiveNav(route) {
  const key =
    route === 'plans' || route === 'services'
      ? 'services'
      : route === 'p' || route === 'products' || route === 'solutions'
        ? 'solutions'
        : ['blog', 'about', 'contact'].includes(route)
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
let navClearTimer = null;
function triggerPageTransition() {
  const bar = $('#nav-progress');
  const appEl = $('#app');
  if (bar) {
    if (navTimer) clearTimeout(navTimer);
    if (navClearTimer) clearTimeout(navClearTimer);
    bar.classList.remove('is-done');
    bar.classList.remove('is-running');
    void bar.offsetWidth;
    bar.classList.add('is-running');
    navTimer = setTimeout(() => {
      bar.classList.remove('is-running');
      bar.classList.add('is-done');
      navClearTimer = setTimeout(() => bar.classList.remove('is-done'), 380);
    }, 220);
  }
  if (appEl) {
    appEl.classList.remove('is-entering');
    void appEl.offsetWidth;
    appEl.classList.add('is-entering');
  }
}

function navigate(url, replace = false) {
  const target = url.startsWith('/') ? url : `/${url}`;
  const current = `${window.location.pathname}${window.location.hash}`;
  if (replace) window.history.replaceState(null, '', target);
  else if (current !== target) window.history.pushState(null, '', target);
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
          { name: 'Giải pháp & Dự án', path: '/solutions#reference-projects' },
          { name: p.title, path: `/p/${p.id}` },
        ],
      });
    } else {
      html = notFoundView();
      updateSeo(s, { title: `Không tìm thấy dự án | ${brandName}`, path: pathname });
    }
  } else if (route === 'solutions') {
    html = solutionsPageView(D, id, activeGroup, searchQuery);
    const sol = id ? sortedSolutions(D).find((x) => x.id === id) : null;
    if (sol) viewTitle = sol.title;
    updateSeo(s, {
      title: sol ? (sol.seoTitle || `${sol.title} | ${brandName}`) : `Giải pháp & Dự án tham khảo | ${brandName}`,
      description: sol ? (sol.seoDescription || sol.summary) : 'Giải pháp website cho cửa hàng bán lẻ, doanh nghiệp, dịch vụ, du lịch/lưu trú và các dự án tham khảo thực tế.',
      image: sol?.img,
      path: sol ? `/solutions/${sol.id}` : '/solutions',
      breadcrumbs: [
        { name: 'Trang chủ', path: '/' },
        { name: 'Giải pháp & Dự án', path: '/solutions' },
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
          { name: 'Dịch vụ & Báo giá', path: '/services' },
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
          { name: 'Dịch vụ & Báo giá', path: '/services' },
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
          { name: 'Dịch vụ & Báo giá', path: '/services#plans' },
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
  const groupSelect = $('#project-group-select');
  if (qInput || groupSelect) {
    if (qInput) {
      qInput.addEventListener('input', () => {
        searchQuery = qInput.value;
        applyProjectFilters(true);
      });
    }
    if (groupSelect) {
      groupSelect.addEventListener('change', () => {
        activeGroup = groupSelect.value || '';
        applyProjectFilters(true);
      });
    }
    const resetBtn = $('#reset-project-filters');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        activeGroup = '';
        searchQuery = '';
        if (qInput) qInput.value = '';
        if (groupSelect) groupSelect.value = '';
        applyProjectFilters(true);
      });
    }
    applyProjectFilters(false);
  }

  if ($('#solutions-grid')) {
    applySimplePagination('#solutions-grid', '#solutions-pagination', 'solutions', () => solutionPage, (p) => { solutionPage = p; });
  }

  if ($('#blog-grid')) {
    applySimplePagination('#blog-grid', '#blog-pagination', 'blog', () => blogPage, (p) => { blogPage = p; });
  }

  const blogCatSelect = $('#blog-cat-select');
  if (blogCatSelect) {
    blogCatSelect.addEventListener('change', () => {
      activeBlogCat = blogCatSelect.value || '';
      blogPage = 1;
      render();
    });
  }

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

  const hashId = window.location.hash && !window.location.hash.startsWith('#/') ? window.location.hash.slice(1) : '';
  const targetEl = hashId ? document.getElementById(hashId) : null;
  if (targetEl) {
    const top = targetEl.getBoundingClientRect().top + window.scrollY - 88;
    window.scrollTo({ top: Math.max(0, top), behavior: 'instant' });
  } else {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
}

function isSpaHref(href) {
  if (!href) return false;
  const clean = href.split('#')[0] || '/';
  if (clean === '/') return true;
  if (clean.startsWith('/admin') || clean.startsWith('/api')) return false;
  return CLEAN_PREFIXES.some((prefix) => clean === prefix || clean.startsWith(prefix.endsWith('/') ? prefix : `${prefix}/`));
}

function handleGlobalClick(e) {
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
  const closeIfOutsideNav = (target) => {
    const nav = $('#site-nav');
    if (!nav || !nav.classList.contains('is-open')) return;
    if (!(target instanceof Element)) {
      closeMobileNav();
      return;
    }
    if (!target.closest('#site-nav, #nav-toggle')) {
      closeMobileNav();
    }
  };
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeMobileNav();
  });
  let touchStartPos = null;
  document.addEventListener('touchstart', (e) => {
    const nav = $('#site-nav');
    if (!nav || !nav.classList.contains('is-open')) {
      touchStartPos = null;
      return;
    }
    const t = e.touches && e.touches[0];
    touchStartPos = t ? { x: t.clientX, y: t.clientY } : null;
  }, { passive: true });
  document.addEventListener('touchend', (e) => {
    if (!touchStartPos) return;
    const t = e.changedTouches && e.changedTouches[0];
    const moved = t ? Math.hypot(t.clientX - touchStartPos.x, t.clientY - touchStartPos.y) : 0;
    touchStartPos = null;
    if (moved < 12) closeIfOutsideNav(e.target);
  }, { passive: true });
  document.addEventListener('click', (e) => {
    closeIfOutsideNav(e.target);
    handleGlobalClick(e);
  });
  lastBreakpoint = getBreakpoint();
  let resizeTimer = null;
  window.addEventListener('resize', () => {
    if (resizeTimer) clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      const nextBp = getBreakpoint();
      if (nextBp !== lastBreakpoint) {
        lastBreakpoint = nextBp;
        refreshActivePagination();
      }
    }, 120);
  });
  window.addEventListener('popstate', () => render(true));
  window.addEventListener('hashchange', () => {
    if (window.location.hash.startsWith('#/')) {
      navigate(window.location.hash.slice(1), true);
    }
  });

  const applySiteShell = (data, animate = false) => {
    D = data;
    applyBrandTheme(D.settings);
    const s = D.settings || {};
    const brandName = s.name || DEFAULT_BRAND.name;
    const brandLogoImg = $('#brand-logo-img');
    const brandEl = $('#brand');
    const headerLogo = safeHref(s.logoDarkUrl || DEFAULT_BRAND.logoDarkUrl, true);
    if (brandLogoImg && headerLogo) {
      setAssetAttr(brandLogoImg, 'src', headerLogo);
      brandLogoImg.setAttribute('alt', `${brandName} - ${s.tagline || 'Kiến tạo giá trị số - Kết nối tương lai'}`);
    }
    if (brandEl) brandEl.setAttribute('aria-label', `${brandName} - Trang chủ`);
    $('#foot').innerHTML = renderFooterHtml(D);
    render(animate);
  };

  const syncAuthHeaderButton = async () => {
    try {
      const res = await apiFetch('auth-status', undefined, 5000);
      if (!res.ok) return;
      const status = await res.json().catch(() => null);
      if (status?.authenticated) {
        document.querySelectorAll('a[href="/admin"]').forEach((link) => {
          link.textContent = 'Quản trị';
          link.setAttribute('title', 'Mở hệ thống quản trị');
          link.setAttribute('aria-label', 'Mở hệ thống quản trị');
        });
      }
    } catch {
      // keep default login button silently
    }
  };
  void syncAuthHeaderButton();

  const cached = loadCachedSiteData();
  let renderedFromCache = false;
  let cachedJson = '';
  if (cached) {
    renderedFromCache = true;
    cachedJson = JSON.stringify(cached);
    applySiteShell(cached, false);
  }

  try {
    const fresh = await loadSiteData();
    if (!renderedFromCache || JSON.stringify(fresh) !== cachedJson) {
      applySiteShell(fresh, false);
    }
  } catch {
    if (!renderedFromCache) {
      $('#app').innerHTML = '<div class="empty-state"><h2>Chưa tải được dữ liệu</h2><p>Vui lòng kiểm tra kết nối mạng và thử lại.</p><button type="button" class="btn btn-primary btn-sm" id="retry-load-btn">Tải lại trang</button></div>';
      $('#retry-load-btn')?.addEventListener('click', () => window.location.reload());
    }
  }
}

init();
