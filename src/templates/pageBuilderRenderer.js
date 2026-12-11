import { escapeHtml, sanitizeHtml } from '../services/markdown.js';

export function renderSections(sections = [], context = {}) {
  if (!Array.isArray(sections) || sections.length === 0) return '';
  return sections.map((sec) => renderSection(sec, context)).join('\n');
}

export function renderSection(section, context = {}) {
  const { type, data = {}, style = {} } = section || {};
  const align = style.alignment || 'left';
  const spacing = style.spacing || 'md';
  const anim = style.animation && style.animation !== 'none' ? `data-animate="${escapeHtml(style.animation)}"` : '';
  const visClasses = [
    style.visibleDesktop === false ? 'hide-desktop' : '',
    style.visibleMobile === false ? 'hide-mobile' : '',
  ]
    .filter(Boolean)
    .join(' ');
  const customBg = style.backgroundColor ? `style="background:${escapeHtml(style.backgroundColor)}"` : '';

  const wrap = (inner) =>
    `<section class="pb-section spacing-${escapeHtml(spacing)} align-${escapeHtml(align)} ${visClasses}" ${anim} ${customBg}><div class="container">${inner}</div></section>`;

  switch (type) {
    case 'hero': {
      const socials = context.settings?.profile?.socials || [];
      return wrap(`
        <div class="hero-block">
          <div class="hero-copy">
            ${data.badge ? `<span class="status-pill"><span class="pulse-dot"></span>${escapeHtml(data.badge)}</span>` : ''}
            <h1 class="hero-title">${escapeHtml(data.heading || '')}</h1>
            ${data.subheading ? `<p class="hero-subtitle">${escapeHtml(data.subheading)}</p>` : ''}
            <div class="hero-actions">
              ${data.primaryBtnText ? `<a href="${escapeHtml(data.primaryBtnUrl || '/projects')}" class="btn btn-primary">${escapeHtml(data.primaryBtnText)}</a>` : ''}
              ${data.secondaryBtnText ? `<a href="${escapeHtml(data.secondaryBtnUrl || '/contact')}" class="btn btn-secondary">${escapeHtml(data.secondaryBtnText)}</a>` : ''}
            </div>
            ${socials.length > 0 ? `<div class="hero-socials">${socials.map((s) => `<a href="${escapeHtml(s.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(s.label || s.platform)}</a>`).join(' &middot; ')}</div>` : ''}
          </div>
          ${data.imageUrl ? `<div class="hero-media"><img src="${escapeHtml(data.imageUrl)}" alt="${escapeHtml(data.heading || 'Profile')}" loading="eager" /></div>` : ''}
        </div>
      `);
    }

    case 'text':
      return wrap(`
        ${data.heading ? `<h2 class="section-heading">${escapeHtml(data.heading)}</h2>` : ''}
        <div class="prose">${escapeHtml(data.body || '').replace(/\n/g, '<br />')}</div>
      `);

    case 'image':
      return wrap(`
        <figure class="pb-figure">
          <img src="${escapeHtml(data.url || '')}" alt="${escapeHtml(data.alt || '')}" loading="lazy" />
          ${data.caption ? `<figcaption class="muted">${escapeHtml(data.caption)}</figcaption>` : ''}
        </figure>
      `);

    case 'video':
      return wrap(`
        ${data.heading ? `<h2 class="section-heading">${escapeHtml(data.heading)}</h2>` : ''}
        <div class="video-frame">
          <video controls preload="metadata" src="${escapeHtml(data.url || '')}"></video>
        </div>
      `);

    case 'buttons': {
      const btns = Array.isArray(data.buttons) ? data.buttons : [];
      return wrap(`
        <div class="cta-banner">
          ${data.heading ? `<h2>${escapeHtml(data.heading)}</h2>` : ''}
          <div class="btn-row">
            ${btns.map((b) => `<a href="${escapeHtml(b.url || '#')}" class="btn btn-${b.variant === 'secondary' ? 'secondary' : 'primary'}">${escapeHtml(b.label || 'Action')}</a>`).join('')}
          </div>
        </div>
      `);
    }

    case 'gallery': {
      const imgs = Array.isArray(data.images) ? data.images : [];
      return wrap(`
        ${data.heading ? `<h2 class="section-heading">${escapeHtml(data.heading)}</h2>` : ''}
        <div class="gallery-grid">
          ${imgs.map((img) => `<figure class="gallery-item"><img src="${escapeHtml(img.url || img)}" alt="${escapeHtml(img.alt || 'Gallery image')}" loading="lazy" /></figure>`).join('')}
        </div>
      `);
    }

    case 'projects': {
      const projects = (context.projects || []).slice(0, Number(data.limit || 3));
      return wrap(`
        <div class="section-header-row">
          <h2 class="section-heading">${escapeHtml(data.heading || 'Featured Projects')}</h2>
          <a href="/projects" class="text-link">All projects &rarr;</a>
        </div>
        <div class="projects-grid">
          ${projects
            .map(
              (p) => `
            <article class="card project-card">
              ${p.coverImage ? `<a href="/projects/${escapeHtml(p.slug)}" class="card-media"><img src="${escapeHtml(p.coverImage)}" alt="${escapeHtml(p.title)}" loading="lazy" /></a>` : ''}
              <div class="card-body">
                <div class="card-meta"><span>${escapeHtml(p.category || '')}</span><span>${escapeHtml(p.status || '')}</span></div>
                <h3><a href="/projects/${escapeHtml(p.slug)}">${escapeHtml(p.title)}</a></h3>
                <p class="muted">${escapeHtml(p.summary || '')}</p>
                <div class="tag-row">${(p.tags || []).slice(0, 4).map((t) => `<span class="tag">${escapeHtml(t)}</span>`).join('')}</div>
              </div>
            </article>`
            )
            .join('')}
        </div>
      `);
    }

    case 'skills': {
      const skills = context.settings?.profile?.skills || data.items || [];
      return wrap(`
        <h2 class="section-heading">${escapeHtml(data.heading || 'Skills & Capabilities')}</h2>
        <div class="skills-grid">
          ${skills
            .map(
              (s) => `
            <div class="card skill-card">
              <div class="skill-top"><strong>${escapeHtml(s.name)}</strong><span class="muted">${escapeHtml(s.category || '')}</span></div>
              <div class="skill-bar"><div class="skill-fill" style="width:${Math.min(100, Number(s.level || 80))}%"></div></div>
            </div>`
            )
            .join('')}
        </div>
      `);
    }

    case 'statistics': {
      const stats = Array.isArray(data.items) ? data.items : [];
      return wrap(`
        <div class="stats-grid">
          ${stats.map((st) => `<div class="card stat-card"><div class="stat-val">${escapeHtml(st.value)}</div><div class="muted">${escapeHtml(st.label)}</div></div>`).join('')}
        </div>
      `);
    }

    case 'timeline': {
      const items = Array.isArray(data.items) ? data.items : context.settings?.profile?.experience || [];
      return wrap(`
        ${data.heading ? `<h2 class="section-heading">${escapeHtml(data.heading)}</h2>` : ''}
        <div class="timeline-list">
          ${items
            .map(
              (it) => `
            <div class="timeline-item">
              <div class="timeline-period muted">${escapeHtml(it.period || '')}</div>
              <div class="timeline-content">
                <h3>${escapeHtml(it.role || it.title || '')}</h3>
                <div class="muted">${escapeHtml(it.company || it.subtitle || '')}</div>
                <p>${escapeHtml(it.summary || it.description || '')}</p>
              </div>
            </div>`
            )
            .join('')}
        </div>
      `);
    }

    case 'testimonials': {
      const items = Array.isArray(data.items) ? data.items : context.settings?.profile?.testimonials || [];
      return wrap(`
        ${data.heading ? `<h2 class="section-heading">${escapeHtml(data.heading)}</h2>` : ''}
        <div class="testimonials-grid">
          ${items
            .map(
              (t) => `
            <blockquote class="card testimonial-card">
              <p>"${escapeHtml(t.quote)}"</p>
              <footer><strong>${escapeHtml(t.author)}</strong> &mdash; <span class="muted">${escapeHtml(t.role || '')}</span></footer>
            </blockquote>`
            )
            .join('')}
        </div>
      `);
    }

    case 'faq': {
      const items = Array.isArray(data.items) ? data.items : [];
      return wrap(`
        ${data.heading ? `<h2 class="section-heading">${escapeHtml(data.heading)}</h2>` : ''}
        <div class="faq-list">
          ${items
            .map(
              (f) => `
            <details class="card faq-item">
              <summary>${escapeHtml(f.q)}</summary>
              <p class="muted">${escapeHtml(f.a)}</p>
            </details>`
            )
            .join('')}
        </div>
      `);
    }

    case 'contact_form':
      return wrap(`
        ${data.heading ? `<h2 class="section-heading">${escapeHtml(data.heading)}</h2>` : ''}
        <form class="card contact-form js-contact-form">
          <input type="text" name="website" tabindex="-1" autocomplete="off" class="hp-field" aria-hidden="true" />
          <div class="form-row">
            <label>Name <input type="text" name="name" required /></label>
            <label>Email <input type="email" name="email" required /></label>
          </div>
          <label>Subject <input type="text" name="subject" /></label>
          <label>Message <textarea name="message" rows="5" required></textarea></label>
          <button type="submit" class="btn btn-primary">Send Message</button>
          <div class="form-feedback" aria-live="polite"></div>
        </form>
      `);

    case 'social_links': {
      const socials = context.settings?.profile?.socials || [];
      return wrap(`
        <div class="social-pill-row">
          ${socials.map((s) => `<a href="${escapeHtml(s.url)}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary">${escapeHtml(s.label || s.platform)}</a>`).join('')}
        </div>
      `);
    }

    case 'code_block':
      return wrap(`
        <pre class="code-block"><code>${escapeHtml(data.code || '')}</code></pre>
      `);

    case 'divider':
      return `<div class="container"><hr class="pb-divider" /></div>`;

    case 'columns': {
      const cols = Array.isArray(data.columns) ? data.columns : [];
      return wrap(`
        <div class="pb-columns cols-${Math.min(4, Math.max(2, cols.length || 2))}">
          ${cols.map((c) => `<div class="card">${escapeHtml(c.text || '')}</div>`).join('')}
        </div>
      `);
    }

    case 'embed': {
      const url = String(data.url || '');
      const safe = url.startsWith('https://www.youtube.com/embed/') || url.startsWith('https://player.vimeo.com/video/');
      if (!safe) return '';
      return wrap(`<div class="embed-frame"><iframe src="${escapeHtml(url)}" loading="lazy" allowfullscreen></iframe></div>`);
    }

    case 'custom_html':
      return wrap(`<div class="custom-html-block">${sanitizeHtml(data.html || '')}</div>`);

    default:
      return '';
  }
}
