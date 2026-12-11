import { escapeHtml, renderMarkdown } from '../services/markdown.js';
import { renderSections } from './pageBuilderRenderer.js';
import { DEFAULT_IMAGES } from '../../public/assets/default-images.js';

export function renderHomePage({ page, settings, template, projects = [], posts = [] }) {
  const tplSlug = template?.slug || 'minimal-developer';
  const profile = settings?.profile || {};
  const featuredProjects = projects.filter((p) => p.featured).slice(0, 3);
  const displayProjects = featuredProjects.length > 0 ? featuredProjects : projects.slice(0, 3);
  const latestPosts = posts.filter((p) => p.status === 'published').slice(0, 3);

  // If the admin added/edited custom sections on the Home page via Page Builder, render them!
  // Otherwise, or in addition, render the template-specific layout structure so switching templates
  // genuinely transforms the visual layout without losing content.
  const builderHtml = renderSections(page?.sections || [], { settings, projects: displayProjects, posts: latestPosts });

  if (tplSlug === 'photography-portfolio') {
    return `
      <section class="pb-section spacing-lg">
        <div class="container">
          <div class="photo-hero">
            <h1>${escapeHtml(profile.name || settings?.siteName)}</h1>
            <p class="muted">${escapeHtml(profile.title || '')} &mdash; ${escapeHtml(profile.location || '')}</p>
          </div>
          <div class="masonry-grid">
            ${displayProjects
              .map(
                (p) => `
              <a href="/projects/${escapeHtml(p.slug)}" class="masonry-card">
                <img src="${escapeHtml(p.coverImage || DEFAULT_IMAGES.galleryOne.url)}" alt="${escapeHtml(p.title)}" loading="lazy" />
                <div class="masonry-caption"><strong>${escapeHtml(p.title)}</strong><span>${escapeHtml(p.category)}</span></div>
              </a>`
              )
              .join('')}
          </div>
        </div>
      </section>
      ${renderLatestWritingBlock(latestPosts)}
    `;
  }

  if (tplSlug === 'personal-blog-portfolio') {
    return `
      <section class="pb-section spacing-lg">
        <div class="container blog-first-layout">
          <div class="blog-first-main">
            <div class="compact-bio-bar">
              ${profile.avatarUrl ? `<img src="${escapeHtml(profile.avatarUrl)}" alt="${escapeHtml(profile.name || '')}" class="avatar-sm" />` : ''}
              <div>
                <h1>${escapeHtml(profile.name || settings?.siteName)}</h1>
                <p class="muted">${escapeHtml(profile.bio || '')}</p>
              </div>
            </div>
            <h2 class="section-heading">Recent Essays</h2>
            <div class="essay-feed">
              ${latestPosts
                .map(
                  (post) => `
                <article class="card essay-row">
                  <div class="card-meta"><span>${escapeHtml(post.category)}</span><span>${post.readingTime || 3} min read</span></div>
                  <h3><a href="/blog/${escapeHtml(post.slug)}">${escapeHtml(post.title)}</a></h3>
                  <p class="muted">${escapeHtml(post.excerpt || '')}</p>
                </article>`
                )
                .join('')}
            </div>
          </div>
          <aside class="blog-first-sidebar">
            <h2 class="section-heading">Selected Projects</h2>
            <div class="sidebar-project-list">
              ${displayProjects
                .map(
                  (p) => `
                <a href="/projects/${escapeHtml(p.slug)}" class="card sidebar-proj-card">
                  <strong>${escapeHtml(p.title)}</strong>
                  <p class="muted">${escapeHtml(p.summary || '')}</p>
                </a>`
                )
                .join('')}
            </div>
          </aside>
        </div>
      </section>
    `;
  }

  if (tplSlug === 'professional-freelancer') {
    const services = profile.services || [];
    const testimonials = profile.testimonials || [];
    return `
      ${builderHtml}
      ${services.length > 0 ? `
      <section class="pb-section spacing-md">
        <div class="container">
          <h2 class="section-heading">Services</h2>
          <div class="projects-grid">
            ${services.map((s) => `<div class="card"><h3>${escapeHtml(s.title)}</h3><p class="muted">${escapeHtml(s.description)}</p><span class="tag">${escapeHtml(s.price || 'Custom')}</span></div>`).join('')}
          </div>
        </div>
      </section>` : ''}
      ${testimonials.length > 0 ? `
      <section class="pb-section spacing-md">
        <div class="container">
          <h2 class="section-heading">Client Testimonials</h2>
          <div class="testimonials-grid">
            ${testimonials.map((t) => `<blockquote class="card testimonial-card"><p>"${escapeHtml(t.quote)}"</p><footer><strong>${escapeHtml(t.author)}</strong> &mdash; <span class="muted">${escapeHtml(t.role)}</span></footer></blockquote>`).join('')}
          </div>
        </div>
      </section>` : ''}
      ${renderLatestWritingBlock(latestPosts)}
    `;
  }

  if (tplSlug === 'creative-designer') {
    return `
      ${builderHtml}
      <section class="pb-section spacing-md">
        <div class="container">
          <h2 class="section-heading">Visual Journal</h2>
          <div class="asymmetric-gallery">
            <figure class="card"><img src="${escapeHtml(DEFAULT_IMAGES.galleryOne.url)}" alt="${escapeHtml(DEFAULT_IMAGES.galleryOne.alt)}" loading="lazy" /></figure>
            <figure class="card"><img src="${escapeHtml(DEFAULT_IMAGES.galleryTwo.url)}" alt="${escapeHtml(DEFAULT_IMAGES.galleryTwo.alt)}" loading="lazy" /></figure>
          </div>
        </div>
      </section>
      ${renderLatestWritingBlock(latestPosts)}
    `;
  }

  // Default: minimal-developer
  return `
    ${builderHtml}
    ${renderLatestWritingBlock(latestPosts)}
  `;
}

function renderLatestWritingBlock(posts) {
  if (!posts || posts.length === 0) return '';
  return `
    <section class="pb-section spacing-md">
      <div class="container">
        <div class="section-header-row">
          <h2 class="section-heading">Latest Writing</h2>
          <a href="/blog" class="text-link">All articles &rarr;</a>
        </div>
        <div class="posts-grid">
          ${posts
            .map(
              (p) => `
            <article class="card post-card">
              ${p.coverImage ? `<a href="/blog/${escapeHtml(p.slug)}" class="card-media"><img src="${escapeHtml(p.coverImage)}" alt="${escapeHtml(p.title)}" loading="lazy" /></a>` : ''}
              <div class="card-body">
                <div class="card-meta"><span>${escapeHtml(p.category || 'Article')}</span><span>${p.readingTime || 3} min read</span></div>
                <h3><a href="/blog/${escapeHtml(p.slug)}">${escapeHtml(p.title)}</a></h3>
                <p class="muted">${escapeHtml(p.excerpt || '')}</p>
              </div>
            </article>`
            )
            .join('')}
        </div>
      </div>
    </section>
  `;
}

export function renderAboutPage({ settings }) {
  const p = settings?.profile || {};
  return `
    <section class="pb-section spacing-lg">
      <div class="container">
        <div class="about-header">
          ${p.avatarUrl ? `<img src="${escapeHtml(p.avatarUrl)}" alt="${escapeHtml(p.name || '')}" class="about-avatar" />` : ''}
          <div>
            <span class="status-pill"><span class="pulse-dot"></span>${escapeHtml(p.availabilityStatus || 'Available')}</span>
            <h1 style="margin-top:0.85rem">${escapeHtml(p.name || settings?.siteName)}</h1>
            <p class="hero-subtitle">${escapeHtml(p.title || '')}</p>
            <p>${escapeHtml(p.bio || '')}</p>
            ${p.cvUrl ? `<a href="${escapeHtml(p.cvUrl)}" class="btn btn-primary" style="margin-top:1rem">View / Download CV</a>` : ''}
          </div>
        </div>
      </div>
    </section>
    <section class="pb-section spacing-md">
      <div class="container two-col-grid">
        <div>
          <h2 class="section-heading">Experience</h2>
          <div class="timeline-list">
            ${(p.experience || []).map((e) => `<div class="timeline-item"><div class="muted">${escapeHtml(e.period)}</div><div><h3>${escapeHtml(e.role)}</h3><div class="muted">${escapeHtml(e.company)}</div><p>${escapeHtml(e.summary)}</p></div></div>`).join('')}
          </div>
        </div>
        <div>
          <h2 class="section-heading">Education & Certificates</h2>
          <div class="timeline-list">
            ${(p.education || []).map((ed) => `<div class="timeline-item"><div class="muted">${escapeHtml(ed.period)}</div><div><h3>${escapeHtml(ed.degree)}</h3><div class="muted">${escapeHtml(ed.school)}</div><p>${escapeHtml(ed.summary)}</p></div></div>`).join('')}
            ${(p.certificates || []).map((c) => `<div class="card" style="margin-top:0.75rem"><strong>${escapeHtml(c.name)}</strong><div class="muted">${escapeHtml(c.issuer)} &middot; ${escapeHtml(c.year)}</div></div>`).join('')}
          </div>
        </div>
      </div>
    </section>
  `;
}

export function renderProjectsListPage({ projects = [], categories = [], query = '', category = '', layout = 'grid' }) {
  return `
    <section class="pb-section spacing-lg">
      <div class="container">
        <div class="page-head">
          <h1>Projects</h1>
          <p class="muted">Selected engineering, design, and open-source work.</p>
        </div>
        <form class="filter-bar" method="GET" action="/projects">
          <input type="search" name="q" value="${escapeHtml(query)}" placeholder="Search projects or tags..." aria-label="Search projects" />
          <select name="category" aria-label="Filter by category">
            <option value="">All Categories</option>
            ${categories.map((c) => `<option value="${escapeHtml(c.slug)}" ${category === c.slug ? 'selected' : ''}>${escapeHtml(c.name)}</option>`).join('')}
          </select>
          <select name="layout" aria-label="Layout">
            <option value="grid" ${layout === 'grid' ? 'selected' : ''}>Grid View</option>
            <option value="list" ${layout === 'list' ? 'selected' : ''}>List View</option>
          </select>
          <button type="submit" class="btn btn-secondary">Filter</button>
        </form>

        ${projects.length === 0 ? `<div class="card empty-state"><p class="muted">No projects matched your filter.</p></div>` : `
        <div class="${layout === 'list' ? 'projects-list' : 'projects-grid'}">
          ${projects
            .map(
              (p) => `
            <article class="card project-card">
              ${p.coverImage ? `<a href="/projects/${escapeHtml(p.slug)}" class="card-media"><img src="${escapeHtml(p.coverImage)}" alt="${escapeHtml(p.title)}" loading="lazy" /></a>` : ''}
              <div class="card-body">
                <div class="card-meta"><span>${escapeHtml(p.category)}</span><span>${escapeHtml(p.status)}</span></div>
                <h3><a href="/projects/${escapeHtml(p.slug)}">${escapeHtml(p.title)}</a></h3>
                <p class="muted">${escapeHtml(p.summary)}</p>
                <div class="tag-row">${(p.tags || []).map((t) => `<span class="tag">${escapeHtml(t)}</span>`).join('')}</div>
                <div class="card-links">
                  ${p.liveUrl ? `<a href="${escapeHtml(p.liveUrl)}" target="_blank" rel="noopener noreferrer">Live Demo &rarr;</a>` : ''}
                  ${p.githubUrl ? `<a href="${escapeHtml(p.githubUrl)}" target="_blank" rel="noopener noreferrer">GitHub</a>` : ''}
                </div>
              </div>
            </article>`
            )
            .join('')}
        </div>`}
      </div>
    </section>
  `;
}

export function renderProjectDetailPage({ project, related = [] }) {
  return `
    <article class="pb-section spacing-lg">
      <div class="container narrow-container">
        <a href="/projects" class="text-link">&larr; Back to Projects</a>
        <h1 style="margin-top:1rem">${escapeHtml(project.title)}</h1>
        <p class="hero-subtitle">${escapeHtml(project.summary)}</p>
        <div class="card-meta" style="margin:1rem 0">
          <span>Category: ${escapeHtml(project.category)}</span>
          <span>Status: ${escapeHtml(project.status)}</span>
          ${project.timeline ? `<span>Timeline: ${escapeHtml(project.timeline)}</span>` : ''}
        </div>
        <div class="btn-row" style="margin-bottom:2rem">
          ${project.liveUrl ? `<a href="${escapeHtml(project.liveUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-primary">Live Demo</a>` : ''}
          ${project.githubUrl ? `<a href="${escapeHtml(project.githubUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary">Source on GitHub</a>` : ''}
        </div>
        ${project.coverImage ? `<figure class="pb-figure"><img src="${escapeHtml(project.coverImage)}" alt="${escapeHtml(project.title)}" /></figure>` : ''}
        <div class="prose" style="margin-top:2rem"><p>${escapeHtml(project.description || '').replace(/\n/g, '<br />')}</p></div>
        ${Array.isArray(project.features) && project.features.length > 0 ? `
          <h2 class="section-heading" style="margin-top:2rem">Key Features</h2>
          <ul class="feature-list">${project.features.map((f) => `<li>${escapeHtml(f)}</li>`).join('')}</ul>` : ''}
        ${Array.isArray(project.screenshots) && project.screenshots.length > 1 ? `
          <h2 class="section-heading" style="margin-top:2rem">Gallery</h2>
          <div class="gallery-grid">${project.screenshots.map((s) => `<figure class="gallery-item"><img src="${escapeHtml(s)}" alt="${escapeHtml(project.title)}" loading="lazy" /></figure>`).join('')}</div>` : ''}
        ${related.length > 0 ? `
          <h2 class="section-heading" style="margin-top:3rem">Related Projects</h2>
          <div class="projects-grid">${related.map((r) => `<a href="/projects/${escapeHtml(r.slug)}" class="card"><h3>${escapeHtml(r.title)}</h3><p class="muted">${escapeHtml(r.summary)}</p></a>`).join('')}</div>` : ''}
      </div>
    </article>
  `;
}

export function renderBlogListPage({ posts = [], categories = [], query = '', category = '' }) {
  return `
    <section class="pb-section spacing-lg">
      <div class="container">
        <div class="page-head">
          <h1>Blog & Writing</h1>
          <p class="muted">Essays on software architecture, design systems, and product craft.</p>
        </div>
        <form class="filter-bar" method="GET" action="/blog">
          <input type="search" name="q" value="${escapeHtml(query)}" placeholder="Search articles..." aria-label="Search articles" />
          <select name="category" aria-label="Filter by category">
            <option value="">All Topics</option>
            ${categories.map((c) => `<option value="${escapeHtml(c.slug)}" ${category === c.slug ? 'selected' : ''}>${escapeHtml(c.name)}</option>`).join('')}
          </select>
          <button type="submit" class="btn btn-secondary">Search</button>
        </form>
        ${posts.length === 0 ? `<div class="card empty-state"><p class="muted">No published articles found.</p></div>` : `
        <div class="posts-grid">
          ${posts
            .map(
              (p) => `
            <article class="card post-card">
              ${p.coverImage ? `<a href="/blog/${escapeHtml(p.slug)}" class="card-media"><img src="${escapeHtml(p.coverImage)}" alt="${escapeHtml(p.title)}" loading="lazy" /></a>` : ''}
              <div class="card-body">
                <div class="card-meta"><span>${escapeHtml(p.category)}</span><span>${p.readingTime || 3} min read</span></div>
                <h3><a href="/blog/${escapeHtml(p.slug)}">${escapeHtml(p.title)}</a></h3>
                <p class="muted">${escapeHtml(p.excerpt)}</p>
                <div class="tag-row">${(p.tags || []).map((t) => `<span class="tag">${escapeHtml(t)}</span>`).join('')}</div>
              </div>
            </article>`
            )
            .join('')}
        </div>`}
      </div>
    </section>
  `;
}

export function renderBlogPostDetailPage({ post, related = [], comments = [], settings }) {
  const { html, toc } = renderMarkdown(post.content || '');
  return `
    <article class="pb-section spacing-lg">
      <div class="container post-detail-layout">
        <div class="post-main">
          <a href="/blog" class="text-link">&larr; Back to Blog</a>
          <h1 style="margin-top:1rem">${escapeHtml(post.title)}</h1>
          <div class="card-meta" style="margin:1rem 0">
            <span>By ${escapeHtml(post.authorName || settings?.profile?.name || 'Author')}</span>
            <span>${new Date(post.publishedAt || post.createdAt).toLocaleDateString()}</span>
            <span>${post.readingTime || 3} min read</span>
          </div>
          ${post.coverImage ? `<figure class="pb-figure"><img src="${escapeHtml(post.coverImage)}" alt="${escapeHtml(post.title)}" /></figure>` : ''}
          <div class="prose article-body">${html}</div>

          ${settings?.commentsEnabled !== false && post.allowComments !== false ? `
          <section class="comments-section" style="margin-top:3rem">
            <h2>Comments (${comments.length})</h2>
            <div class="comments-list">
              ${comments.map((c) => `<div class="card comment-item"><strong>${c.authorName}</strong><span class="muted"> &middot; ${new Date(c.createdAt).toLocaleDateString()}</span><p>${c.content}</p></div>`).join('')}
            </div>
            <form class="card contact-form js-comment-form" data-slug="${escapeHtml(post.slug)}" style="margin-top:1.5rem">
              <h3>Leave a Comment</h3>
              <input type="text" name="website" tabindex="-1" autocomplete="off" class="hp-field" aria-hidden="true" />
              <div class="form-row">
                <label>Name <input type="text" name="authorName" required /></label>
                <label>Email (optional) <input type="email" name="authorEmail" /></label>
              </div>
              <label>Comment <textarea name="content" rows="4" required></textarea></label>
              <button type="submit" class="btn btn-primary">Submit Comment</button>
              <div class="form-feedback" aria-live="polite"></div>
            </form>
          </section>` : ''}

          ${related.length > 0 ? `
          <section style="margin-top:3rem">
            <h2>Related Articles</h2>
            <div class="posts-grid">${related.map((r) => `<a href="/blog/${escapeHtml(r.slug)}" class="card"><h3>${escapeHtml(r.title)}</h3><p class="muted">${escapeHtml(r.excerpt)}</p></a>`).join('')}</div>
          </section>` : ''}
        </div>

        ${toc.length > 0 ? `
        <aside class="post-toc">
          <div class="card toc-card">
            <strong>Table of Contents</strong>
            <ul>
              ${toc.map((item) => `<li class="toc-l${item.level}"><a href="#${escapeHtml(item.id)}">${escapeHtml(item.text)}</a></li>`).join('')}
            </ul>
          </div>
        </aside>` : ''}
      </div>
    </article>
  `;
}

export function renderContactPage({ settings }) {
  const p = settings?.profile || {};
  return `
    <section class="pb-section spacing-lg">
      <div class="container two-col-grid">
        <div>
          <h1>Get in Touch</h1>
          <p class="hero-subtitle">Have a project in mind, or just want to say hello? Send a message below.</p>
          <div class="card" style="margin-top:1.5rem">
            ${p.email ? `<p><strong>Email:</strong> <a href="mailto:${escapeHtml(p.email)}">${escapeHtml(p.email)}</a></p>` : ''}
            ${p.location ? `<p><strong>Location:</strong> ${escapeHtml(p.location)}</p>` : ''}
            <p><strong>Availability:</strong> ${escapeHtml(p.availabilityStatus || 'Open to inquiries')}</p>
          </div>
        </div>
        <div>
          <form class="card contact-form js-contact-form">
            <input type="text" name="website" tabindex="-1" autocomplete="off" class="hp-field" aria-hidden="true" />
            <label>Name <input type="text" name="name" required /></label>
            <label>Email <input type="email" name="email" required /></label>
            <label>Subject <input type="text" name="subject" /></label>
            <label>Message <textarea name="message" rows="5" required></textarea></label>
            <button type="submit" class="btn btn-primary">Send Message</button>
            <div class="form-feedback" aria-live="polite"></div>
          </form>
        </div>
      </div>
    </section>
  `;
}

export function render404Page({ page }) {
  const custom = page?.sections?.length ? renderSections(page.sections, {}) : '';
  return custom || `
    <section class="pb-section spacing-lg align-center">
      <div class="container narrow-container" style="text-align:center">
        <h1 style="font-size:4rem;margin-bottom:0.5rem">404</h1>
        <p class="hero-subtitle">The page you are looking for does not exist or has been moved.</p>
        <a href="/" class="btn btn-primary" style="margin-top:1.5rem">Return Home</a>
      </div>
    </section>
  `;
}

export function renderStatusGatePage({ title, subtitle }) {
  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(title)}</title>
<link rel="stylesheet" href="/css/base.css" />
</head>
<body style="display:grid;place-items:center;min-height:100vh;text-align:center;padding:2rem">
  <main class="card" style="max-width:520px;padding:2.5rem">
    <h1>${escapeHtml(title)}</h1>
    <p class="muted">${escapeHtml(subtitle)}</p>
    <a href="/admin" class="text-link" style="display:inline-block;margin-top:1rem">Administrator Login &rarr;</a>
  </main>
</body>
</html>`;
}
