import { escapeHtml } from './markdown.js';

export function buildSeoHead({ settings, pageTitle, description, canonicalPath = '/', ogImage = '', noIndex = false, jsonLd = null }) {
  const siteUrl = (settings?.siteUrl || 'http://localhost:3000').replace(/\/+$/, '');
  const siteName = settings?.siteName || 'Portfolio';
  const title = pageTitle ? `${pageTitle}` : siteName;
  const desc = description || settings?.siteDescription || '';
  const canonical = `${siteUrl}${canonicalPath.startsWith('/') ? canonicalPath : `/${canonicalPath}`}`;
  const image = ogImage || settings?.seo?.defaultOgImage || '';

  const tags = [
    `<title>${escapeHtml(title)}</title>`,
    `<meta name="description" content="${escapeHtml(desc)}" />`,
    `<link rel="canonical" href="${escapeHtml(canonical)}" />`,
    noIndex ? `<meta name="robots" content="noindex, nofollow" />` : `<meta name="robots" content="index, follow" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="${escapeHtml(siteName)}" />`,
    `<meta property="og:title" content="${escapeHtml(title)}" />`,
    `<meta property="og:description" content="${escapeHtml(desc)}" />`,
    `<meta property="og:url" content="${escapeHtml(canonical)}" />`,
    image ? `<meta property="og:image" content="${escapeHtml(image)}" />` : '',
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escapeHtml(title)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(desc)}" />`,
    image ? `<meta name="twitter:image" content="${escapeHtml(image)}" />` : '',
    settings?.seo?.googleVerification ? `<meta name="google-site-verification" content="${escapeHtml(settings.seo.googleVerification)}" />` : '',
    settings?.seo?.bingVerification ? `<meta name="msvalidate.01" content="${escapeHtml(settings.seo.bingVerification)}" />` : '',
    `<link rel="alternate" type="application/rss+xml" title="${escapeHtml(siteName)} RSS" href="${escapeHtml(siteUrl)}/rss.xml" />`,
  ];

  if (jsonLd) {
    tags.push(`<script type="application/ld+json">${JSON.stringify(jsonLd)}</script>`);
  }

  return tags.filter(Boolean).join('\n  ');
}

export function generateSitemapXml({ siteUrl, pages = [], projects = [], posts = [] }) {
  const base = siteUrl.replace(/\/+$/, '');
  const urls = [];

  for (const p of pages) {
    if (!p.enabled || p.status !== 'published' || p.seo?.noIndex) continue;
    const loc = p.slug === 'home' ? `${base}/` : `${base}/${p.slug}`;
    urls.push({ loc, lastmod: (p.updatedAt || p.createdAt || new Date().toISOString()).slice(0, 10), priority: p.slug === 'home' ? '1.0' : '0.8' });
  }

  for (const proj of projects) {
    urls.push({ loc: `${base}/projects/${proj.slug}`, lastmod: (proj.updatedAt || proj.createdAt || new Date().toISOString()).slice(0, 10), priority: '0.7' });
  }

  for (const post of posts) {
    if (post.status !== 'published') continue;
    urls.push({ loc: `${base}/blog/${post.slug}`, lastmod: (post.updatedAt || post.publishedAt || new Date().toISOString()).slice(0, 10), priority: '0.7' });
  }

  const body = urls
    .map(
      (u) =>
        `  <url>\n    <loc>${escapeHtml(u.loc)}</loc>\n    <lastmod>${escapeHtml(u.lastmod)}</lastmod>\n    <priority>${u.priority}</priority>\n  </url>`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;
}

export function generateRobotsTxt({ siteUrl, disallowAll = false }) {
  const base = siteUrl.replace(/\/+$/, '');
  if (disallowAll) {
    return `User-agent: *\nDisallow: /\n`;
  }
  return `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\nDisallow: /setup\n\nSitemap: ${base}/sitemap.xml\n`;
}

export function generateRssXml({ settings, posts = [] }) {
  const base = (settings?.siteUrl || 'http://localhost:3000').replace(/\/+$/, '');
  const items = posts
    .filter((p) => p.status === 'published')
    .slice(0, 25)
    .map(
      (p) => `    <item>
      <title>${escapeHtml(p.title)}</title>
      <link>${escapeHtml(`${base}/blog/${p.slug}`)}</link>
      <guid>${escapeHtml(`${base}/blog/${p.slug}`)}</guid>
      <pubDate>${new Date(p.publishedAt || p.createdAt).toUTCString()}</pubDate>
      <description>${escapeHtml(p.excerpt || '')}</description>
    </item>`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>${escapeHtml(settings?.siteName || 'Portfolio Blog')}</title>
    <link>${escapeHtml(base)}</link>
    <description>${escapeHtml(settings?.siteDescription || '')}</description>
${items}
  </channel>
</rss>\n`;
}
