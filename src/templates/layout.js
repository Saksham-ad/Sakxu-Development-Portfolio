import { escapeHtml } from '../services/markdown.js';
import { buildSeoHead } from '../services/seo.js';

export function buildThemeCssVariables(theme) {
  const t = theme?.tokens || {};
  return `
  :root {
    --primary: ${t.primaryColor || '#0f172a'};
    --secondary: ${t.secondaryColor || '#2563eb'};
    --bg: ${t.backgroundColor || '#ffffff'};
    --surface: ${t.surfaceColor || '#f8fafc'};
    --text: ${t.textColor || '#0f172a'};
    --muted: ${t.mutedTextColor || '#475569'};
    --border: ${t.borderColor || '#e2e8f0'};
    --font-heading: ${t.fontHeading || "'Inter', system-ui, sans-serif"};
    --font-body: ${t.fontBody || "'Inter', system-ui, sans-serif"};
    --font-mono: ${t.fontMono || "ui-monospace, monospace"};
    --font-size-base: ${t.fontSizeBase || '16px'};
    --radius: ${t.borderRadius || '10px'};
    --page-width: ${t.pageWidth || '1120px'};
    --section-space: ${t.sectionSpacing || '72px'};
    --anim-speed: ${t.animationSpeed || '240ms'};
  }
  html[data-theme="dark"] {
    --bg: ${t.darkBackgroundColor || '#09090b'};
    --surface: ${t.darkSurfaceColor || '#18181b'};
    --text: ${t.darkTextColor || '#fafafa'};
    --muted: ${t.darkMutedTextColor || '#a1a1aa'};
    --border: ${t.darkBorderColor || '#27272a'};
    --primary: ${t.mode === 'dark' ? (t.primaryColor || '#ffffff') : '#fafafa'};
  }
  ${t.backgroundImage ? `body { background-image: url('${escapeHtml(t.backgroundImage)}'); background-size: cover; background-attachment: fixed; }` : ''}
  ${t.customCss || ''}
  `;
}

export function renderSocialIcon(platform) {
  const icons = {
    github: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22"/></svg>',
    linkedin: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z"/><rect x="2" y="9" width="4" height="12"/><circle cx="4" cy="4" r="2"/></svg>',
    x: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 4l16 16M20 4L4 20"/></svg>',
    mail: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 7L2 7"/></svg>',
  };
  return icons[String(platform).toLowerCase()] || '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>';
}

export function renderPublicLayout({
  settings,
  theme,
  template,
  navItems = [],
  pageTitle = '',
  description = '',
  canonicalPath = '/',
  ogImage = '',
  noIndex = false,
  jsonLd = null,
  bodyHtml = '',
  locale = 'en',
}) {
  const t = theme?.tokens || {};
  const layoutClass = template?.layoutClass || 'tpl-minimal-developer';
  const navStyle = t.navStyle || 'glass';
  const footerStyle = t.footerStyle || 'columns';
  const cardDesign = t.cardDesign || 'bordered';
  const btnStyle = t.buttonStyle || 'solid';
  const headerNav = navItems.filter((n) => n.location === 'header');
  const footerNav = navItems.filter((n) => n.location === 'footer');
  const socials = settings?.profile?.socials || [];
  const siteName = settings?.siteName || 'Sakxu Portfolio';

  const seoHead = buildSeoHead({ settings, pageTitle, description, canonicalPath, ogImage, noIndex, jsonLd });
  const defaultMode = theme?.mode === 'dark' ? 'dark' : 'light';

  return `<!DOCTYPE html>
<html lang="${escapeHtml(locale)}" data-theme="${defaultMode}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  ${settings?.faviconUrl ? `<link rel="icon" href="${escapeHtml(settings.faviconUrl)}" />` : ''}
  ${seoHead}
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&family=Newsreader:ital,wght@0,400;0,600;1,400&family=Plus+Jakarta+Sans:wght@500;600;700&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="/css/base.css?v=4" />
  <link rel="stylesheet" href="/css/themes.css?v=4" />
  <style>${buildThemeCssVariables(theme)}</style>
  <script>
    (function(){
      var saved = localStorage.getItem('sakxu_theme_pref') || 'system';
      var resolved = saved === 'system' ? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : '${defaultMode}') : saved;
      document.documentElement.setAttribute('data-theme', resolved);
    })();
  </script>
</head>
<body class="${escapeHtml(layoutClass)} card-${escapeHtml(cardDesign)} btn-${escapeHtml(btnStyle)}">
  ${settings?.loadingAnimation !== 'none' ? '<div id="page-loader" class="page-loader" aria-hidden="true"><div class="loader-bar"></div></div>' : ''}
  ${settings?.announcementBanner?.enabled && settings?.announcementBanner?.text ? `
  <div class="announcement-bar">
    <div class="container">
      ${settings.announcementBanner.url ? `<a href="${escapeHtml(settings.announcementBanner.url)}">${escapeHtml(settings.announcementBanner.text)} &rarr;</a>` : `<span>${escapeHtml(settings.announcementBanner.text)}</span>`}
    </div>
  </div>` : ''}

  <header class="site-header nav-${escapeHtml(navStyle)} ${settings?.stickyNav !== false ? 'is-sticky' : ''}">
    <div class="container header-inner">
      <a href="/" class="brand-logo" aria-label="${escapeHtml(siteName)}">
        ${settings?.logoUrl ? `<img src="${escapeHtml(settings.logoUrl)}" alt="${escapeHtml(siteName)}" class="brand-img" />` : `<span class="brand-dot"></span><span>${escapeHtml(siteName)}</span>`}
      </a>

      <nav class="desktop-nav" aria-label="Primary Navigation">
        ${headerNav
          .map((item) => {
            const cls = item.isButton ? 'nav-cta' : 'nav-link';
            const active = canonicalPath === item.url ? 'is-active' : '';
            if (Array.isArray(item.children) && item.children.length > 0) {
              return `<div class="nav-dropdown">
                <a href="${escapeHtml(item.url)}" class="${cls} ${active}">${escapeHtml(item.label)}</a>
                <div class="dropdown-menu">
                  ${item.children.map((c) => `<a href="${escapeHtml(c.url)}">${escapeHtml(c.label)}</a>`).join('')}
                </div>
              </div>`;
            }
            return `<a href="${escapeHtml(item.url)}" target="${escapeHtml(item.target || '_self')}" class="${cls} ${active}">${escapeHtml(item.label)}</a>`;
          })
          .join('')}
      </nav>

      <div class="header-actions">
        <button type="button" id="theme-toggle" class="icon-btn" aria-label="Switch theme" title="Switch Light / Dark / System theme">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>
        </button>
        <button type="button" id="mobile-menu-btn" class="icon-btn mobile-only" aria-label="Toggle Menu" aria-expanded="false">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 7h16M4 12h16M4 17h16"/></svg>
        </button>
      </div>
    </div>

    <div id="mobile-nav-drawer" class="mobile-nav-drawer" aria-hidden="true">
      ${headerNav.map((item) => `<a href="${escapeHtml(item.url)}" class="mobile-nav-link">${escapeHtml(item.label)}</a>`).join('')}
    </div>
  </header>

  <main id="main-content" class="site-main">
    ${bodyHtml}
  </main>

  <footer class="site-footer footer-${escapeHtml(footerStyle)}">
    <div class="container footer-inner">
      <div class="footer-brand">
        <strong>${escapeHtml(siteName)}</strong>
        <p class="muted">${escapeHtml(settings?.profile?.title || settings?.siteDescription || '')}</p>
      </div>
      <div class="footer-links">
        ${footerNav.map((item) => `<a href="${escapeHtml(item.url)}">${escapeHtml(item.label)}</a>`).join('')}
      </div>
      <div class="footer-socials">
        ${socials.map((s) => `<a href="${escapeHtml(s.url)}" target="_blank" rel="noopener noreferrer" aria-label="${escapeHtml(s.label || s.platform)}">${renderSocialIcon(s.platform)}</a>`).join('')}
      </div>
    </div>
    <div class="container footer-bottom">
      <span class="muted">&copy; ${new Date().getFullYear()} ${escapeHtml(settings?.profile?.name || siteName)}. Crafted with precision.</span>
      <a href="/rss.xml" class="muted">RSS</a>
    </div>
  </footer>

  ${settings?.cookieConsent?.enabled ? `
  <div id="cookie-banner" class="cookie-banner" role="dialog" aria-label="Cookie Consent" hidden>
    <p>${escapeHtml(settings.cookieConsent.text || 'This site uses essential cookies for security and privacy-friendly analytics.')}</p>
    <button type="button" id="cookie-accept-btn" class="btn btn-primary btn-sm">Accept</button>
  </div>` : ''}

  <script src="/js/main.js?v=4" defer></script>
</body>
</html>`;
}
