import { DEFAULT_BRAND, safeHref } from '../shared.js?v=20261225k';

function setMeta(selector, attr, value) {
  const el = document.querySelector(selector);
  if (el && value) el.setAttribute(attr, value);
}

function absoluteUrl(domain, pathOrUrl) {
  const base = (safeHref(domain) || 'https://xuanthang.io.vn').replace(/\/$/, '');
  if (!pathOrUrl) return `${base}/`;
  if (/^https:\/\//i.test(pathOrUrl)) return pathOrUrl;
  return `${base}${pathOrUrl.startsWith('/') ? '' : '/'}${pathOrUrl}`;
}

export function updateSeo(settings, options = {}) {
  const s = settings || {};
  const domain = (safeHref(s.domain) || DEFAULT_BRAND.domain).replace(/\/$/, '');
  const brand = s.name || DEFAULT_BRAND.name;
  const title = options.title || s.seoTitle || `${brand} | ${s.englishDesc || DEFAULT_BRAND.englishDesc}`;
  const description = options.description || s.seoDescription || s.tagline || DEFAULT_BRAND.tagline || 'Kiến tạo giá trị số - Kết nối tương lai';
  const path = options.path || window.location.pathname || '/';
  const canonicalUrl = `${domain}${path === '/' ? '/' : path.replace(/\/+$/, '')}`;
  const imageUrl = absoluteUrl(domain, options.image || s.ogImage || '/assets/brand/hero-platform.svg');
  const ogType = options.type || 'website';

  document.title = title;
  setMeta('meta[name="description"]', 'content', description);
  setMeta('link[rel="canonical"]', 'href', canonicalUrl);
  setMeta('meta[property="og:site_name"]', 'content', brand);
  setMeta('meta[property="og:type"]', 'content', ogType);
  setMeta('meta[property="og:title"]', 'content', title);
  setMeta('meta[property="og:description"]', 'content', description);
  setMeta('meta[property="og:url"]', 'content', canonicalUrl);
  setMeta('meta[property="og:image"]', 'content', imageUrl);
  setMeta('meta[name="twitter:title"]', 'content', title);
  setMeta('meta[name="twitter:description"]', 'content', description);
  setMeta('meta[name="twitter:image"]', 'content', imageUrl);

  const graph = [
    {
      '@type': 'WebSite',
      '@id': `${domain}/#website`,
      name: brand,
      url: `${domain}/`,
      description: s.seoDescription || description,
      inLanguage: 'vi',
    },
    {
      '@type': 'Organization',
      '@id': `${domain}/#organization`,
      name: brand,
      url: `${domain}/`,
      logo: absoluteUrl(domain, s.logoMarkUrl || s.logoUrl || '/assets/brand/logo-mach-so-mark.png'),
      ...(s.email ? { email: s.email } : {}),
      ...(s.phone ? { telephone: s.phone } : {}),
      ...(safeHref(s.facebook) ? { sameAs: [safeHref(s.facebook)] } : {}),
    },
  ];

  if (Array.isArray(options.breadcrumbs) && options.breadcrumbs.length) {
    graph.push({
      '@type': 'BreadcrumbList',
      itemListElement: options.breadcrumbs.map((b, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        name: b.name,
        item: absoluteUrl(domain, b.path),
      })),
    });
  }

  if (options.article) {
    graph.push({
      '@type': 'Article',
      headline: options.article.title,
      description,
      image: imageUrl,
      ...(options.article.date ? { datePublished: options.article.date } : {}),
      mainEntityOfPage: { '@type': 'WebPage', '@id': canonicalUrl },
      author: { '@type': 'Organization', name: brand },
      publisher: { '@id': `${domain}/#organization` },
      inLanguage: 'vi',
    });
  }

  const ld = document.querySelector('#ld-json');
  if (ld) {
    ld.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@graph': graph,
    });
  }
}
