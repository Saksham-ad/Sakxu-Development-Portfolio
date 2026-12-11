import { Router } from 'express';
import { GridFSBucket, ObjectId } from 'mongodb';
import { getDb } from '../db/connection.js';
import { COLLECTIONS } from '../config/constants.js';
import { requireNotInstalled } from '../middleware/setupGuard.js';
import { renderSetupWizardHtml } from '../templates/setupWizard.js';
import { renderPublicLayout } from '../templates/layout.js';
import { renderSections } from '../templates/pageBuilderRenderer.js';
import {
  render404Page,
  renderAboutPage,
  renderBlogListPage,
  renderBlogPostDetailPage,
  renderContactPage,
  renderHomePage,
  renderProjectDetailPage,
  renderProjectsListPage,
  renderStatusGatePage,
} from '../templates/publicPages.js';
import { generateRobotsTxt, generateRssXml, generateSitemapXml } from '../services/seo.js';
import { escapeHtml } from '../services/markdown.js';

const router = Router();

async function getSiteContext(db) {
  const settings = (await db.collection(COLLECTIONS.WEBSITE_SETTINGS).findOne({ _id: 'global' })) || {};
  const [theme, template, navItems] = await Promise.all([
    db.collection(COLLECTIONS.THEMES).findOne({ slug: settings.activeTheme || 'pure-white' }),
    db.collection(COLLECTIONS.TEMPLATES).findOne({ slug: settings.activeTemplate || 'minimal-developer' }),
    db.collection(COLLECTIONS.NAVIGATION).find({}).sort({ order: 1 }).toArray(),
  ]);
  return { settings, theme, template, navItems };
}

// Setup Wizard
router.get('/setup', requireNotInstalled, (req, res) => {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.send(renderSetupWizardHtml());
});

// SEO: sitemap.xml, robots.txt, rss.xml
router.get('/sitemap.xml', async (req, res, next) => {
  try {
    const db = await getDb();
    const [settings, pages, projects, posts] = await Promise.all([
      db.collection(COLLECTIONS.WEBSITE_SETTINGS).findOne({ _id: 'global' }),
      db.collection(COLLECTIONS.PAGES).find({}).toArray(),
      db.collection(COLLECTIONS.PROJECTS).find({}).toArray(),
      db.collection(COLLECTIONS.BLOG_POSTS).find({ status: 'published' }).toArray(),
    ]);
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.send(generateSitemapXml({ siteUrl: settings?.siteUrl || 'http://localhost:3000', pages, projects, posts }));
  } catch (err) {
    next(err);
  }
});

router.get('/robots.txt', async (req, res, next) => {
  try {
    const db = await getDb();
    const settings = await db.collection(COLLECTIONS.WEBSITE_SETTINGS).findOne({ _id: 'global' });
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.send(generateRobotsTxt({
      siteUrl: settings?.siteUrl || 'http://localhost:3000',
      disallowAll: Boolean(settings?.maintenanceMode || settings?.comingSoonMode),
    }));
  } catch (err) {
    next(err);
  }
});

router.get('/rss.xml', async (req, res, next) => {
  try {
    const db = await getDb();
    const [settings, posts] = await Promise.all([
      db.collection(COLLECTIONS.WEBSITE_SETTINGS).findOne({ _id: 'global' }),
      db.collection(COLLECTIONS.BLOG_POSTS).find({ status: 'published' }).sort({ publishedAt: -1 }).toArray(),
    ]);
    res.setHeader('Content-Type', 'application/rss+xml; charset=utf-8');
    res.send(generateRssXml({ settings, posts }));
  } catch (err) {
    next(err);
  }
});

// GridFS media streaming
router.get('/media/gridfs/:id', async (req, res, next) => {
  try {
    const db = await getDb();
    const bucket = new GridFSBucket(db, { bucketName: 'media_files' });
    const fileId = new ObjectId(req.params.id);
    const files = await bucket.find({ _id: fileId }).toArray();
    if (!files || files.length === 0) return res.status(404).send('Media not found');
    res.setHeader('Content-Type', files[0].contentType || 'application/octet-stream');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    bucket.openDownloadStream(fileId).pipe(res);
  } catch (err) {
    next(err);
  }
});

// Maintenance / Coming Soon gate middleware for public routes
router.use(async (req, res, next) => {
  if (req.path.startsWith('/admin') || req.path.startsWith('/api/')) return next();
  try {
    const db = await getDb();
    const settings = await db.collection(COLLECTIONS.WEBSITE_SETTINGS).findOne({ _id: 'global' });
    if (!req.user) {
      if (settings?.maintenanceMode) {
        return res.status(503).send(renderStatusGatePage({
          title: 'Scheduled Maintenance',
          subtitle: `${settings.siteName || 'This site'} is currently undergoing maintenance and will be back shortly.`,
        }));
      }
      if (settings?.comingSoonMode) {
        return res.status(200).send(renderStatusGatePage({
          title: 'Coming Soon',
          subtitle: `${settings.siteName || 'Something new'} is launching soon. Stay tuned.`,
        }));
      }
    }

    // Check custom redirects
    const redirects = settings?.seo?.redirects || [];
    const match = redirects.find((r) => r.from === req.path);
    if (match && match.to) {
      return res.redirect(Number(match.code || 301), match.to);
    }
  } catch {
    // Continue
  }
  next();
});

// Home
router.get('/', async (req, res, next) => {
  try {
    const db = await getDb();
    const [ctx, homePage, projects, posts] = await Promise.all([
      getSiteContext(db),
      db.collection(COLLECTIONS.PAGES).findOne({ slug: 'home' }),
      db.collection(COLLECTIONS.PROJECTS).find({}).sort({ featured: -1, order: 1 }).toArray(),
      db.collection(COLLECTIONS.BLOG_POSTS).find({ status: 'published' }).sort({ publishedAt: -1 }).toArray(),
    ]);

    const bodyHtml = renderHomePage({
      page: homePage,
      settings: ctx.settings,
      template: ctx.template,
      projects,
      posts,
    });

    res.send(renderPublicLayout({
      ...ctx,
      pageTitle: homePage?.seo?.metaTitle || ctx.settings.siteName,
      description: homePage?.seo?.metaDescription || ctx.settings.siteDescription,
      canonicalPath: '/',
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'Person',
        name: ctx.settings?.profile?.name || ctx.settings.siteName,
        url: ctx.settings.siteUrl,
        jobTitle: ctx.settings?.profile?.title || '',
      },
      bodyHtml,
      locale: ctx.settings.defaultLanguage || 'en',
    }));
  } catch (err) {
    next(err);
  }
});

// Projects List & Detail
router.get('/projects', async (req, res, next) => {
  try {
    const db = await getDb();
    const pageDoc = await db.collection(COLLECTIONS.PAGES).findOne({ slug: 'projects' });
    if (pageDoc && !pageDoc.enabled) return res.status(404).send(await renderNotFound(db));

    const q = String(req.query.q || '').trim();
    const category = String(req.query.category || '').trim();
    const layout = req.query.layout === 'list' ? 'list' : 'grid';

    const filter = {};
    if (category) filter.category = category;
    if (q) {
      const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ title: regex }, { summary: regex }, { tags: regex }];
    }

    const [ctx, projects, categories] = await Promise.all([
      getSiteContext(db),
      db.collection(COLLECTIONS.PROJECTS).find(filter).sort({ featured: -1, order: 1 }).toArray(),
      db.collection(COLLECTIONS.CATEGORIES).find({ type: 'project' }).toArray(),
    ]);

    res.send(renderPublicLayout({
      ...ctx,
      pageTitle: `Projects — ${ctx.settings.siteName}`,
      canonicalPath: '/projects',
      bodyHtml: renderProjectsListPage({ projects, categories, query: q, category, layout }),
    }));
  } catch (err) {
    next(err);
  }
});

router.get('/projects/:slug', async (req, res, next) => {
  try {
    const db = await getDb();
    const project = await db.collection(COLLECTIONS.PROJECTS).findOne({ slug: req.params.slug });
    if (!project) return res.status(404).send(await renderNotFound(db));

    await db.collection(COLLECTIONS.PROJECTS).updateOne({ _id: project._id }, { $inc: { views: 1 } });
    const [ctx, related] = await Promise.all([
      getSiteContext(db),
      db.collection(COLLECTIONS.PROJECTS).find({ slug: { $ne: project.slug }, category: project.category }).limit(2).toArray(),
    ]);

    res.send(renderPublicLayout({
      ...ctx,
      pageTitle: `${project.title} — ${ctx.settings.siteName}`,
      description: project.summary,
      ogImage: project.coverImage,
      canonicalPath: `/projects/${project.slug}`,
      bodyHtml: renderProjectDetailPage({ project, related }),
    }));
  } catch (err) {
    next(err);
  }
});

// Blog List & Detail
router.get('/blog', async (req, res, next) => {
  try {
    const db = await getDb();
    const pageDoc = await db.collection(COLLECTIONS.PAGES).findOne({ slug: 'blog' });
    if (pageDoc && !pageDoc.enabled) return res.status(404).send(await renderNotFound(db));

    const q = String(req.query.q || '').trim();
    const category = String(req.query.category || '').trim();
    const filter = { status: 'published' };
    if (category) filter.category = category;
    if (q) {
      const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ title: regex }, { excerpt: regex }, { tags: regex }];
    }

    const [ctx, posts, categories] = await Promise.all([
      getSiteContext(db),
      db.collection(COLLECTIONS.BLOG_POSTS).find(filter).sort({ publishedAt: -1 }).toArray(),
      db.collection(COLLECTIONS.CATEGORIES).find({ type: 'blog' }).toArray(),
    ]);

    res.send(renderPublicLayout({
      ...ctx,
      pageTitle: `Blog — ${ctx.settings.siteName}`,
      canonicalPath: '/blog',
      bodyHtml: renderBlogListPage({ posts, categories, query: q, category }),
    }));
  } catch (err) {
    next(err);
  }
});

router.get('/blog/:slug', async (req, res, next) => {
  try {
    const db = await getDb();
    const post = await db.collection(COLLECTIONS.BLOG_POSTS).findOne({ slug: req.params.slug, status: 'published' });
    if (!post) return res.status(404).send(await renderNotFound(db));

    await db.collection(COLLECTIONS.BLOG_POSTS).updateOne({ _id: post._id }, { $inc: { views: 1 } });
    const [ctx, related, comments] = await Promise.all([
      getSiteContext(db),
      db.collection(COLLECTIONS.BLOG_POSTS).find({ status: 'published', slug: { $ne: post.slug }, category: post.category }).limit(2).toArray(),
      db.collection(COLLECTIONS.COMMENTS).find({ postId: post._id.toString(), status: 'approved' }).sort({ createdAt: 1 }).toArray(),
    ]);

    res.send(renderPublicLayout({
      ...ctx,
      pageTitle: `${post.title} — ${ctx.settings.siteName}`,
      description: post.excerpt,
      ogImage: post.coverImage,
      canonicalPath: `/blog/${post.slug}`,
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'BlogPosting',
        headline: post.title,
        datePublished: post.publishedAt,
        author: { '@type': 'Person', name: post.authorName || ctx.settings?.profile?.name },
      },
      bodyHtml: renderBlogPostDetailPage({ post, related, comments, settings: ctx.settings }),
    }));
  } catch (err) {
    next(err);
  }
});

// Dynamic / Built-in CMS Pages
router.get('/:slug', async (req, res, next) => {
  if (req.params.slug === 'admin' || req.params.slug === 'api') return next();
  try {
    const db = await getDb();
    const slug = req.params.slug.toLowerCase();
    const page = await db.collection(COLLECTIONS.PAGES).findOne({ slug });

    if (!page || !page.enabled || page.status !== 'published') {
      return res.status(404).send(await renderNotFound(db));
    }

    const ctx = await getSiteContext(db);
    let bodyHtml = '';

    if (slug === 'about' && (!page.sections || page.sections.length === 0)) {
      bodyHtml = renderAboutPage({ settings: ctx.settings });
    } else if (slug === 'contact' && (!page.sections || page.sections.length === 0)) {
      bodyHtml = renderContactPage({ settings: ctx.settings });
    } else if (slug === 'resume' && (!page.sections || page.sections.length === 0)) {
      bodyHtml = renderAboutPage({ settings: ctx.settings });
    } else if (page.sections && page.sections.length > 0) {
      const projects = await db.collection(COLLECTIONS.PROJECTS).find({}).sort({ order: 1 }).toArray();
      bodyHtml = renderSections(page.sections, { settings: ctx.settings, projects });
    } else {
      bodyHtml = `<section class="pb-section spacing-lg"><div class="container"><h1>${escapeHtml(page.title)}</h1><p class="muted">Edit this page in Admin &rarr; Page Builder.</p></div></section>`;
    }

    res.send(renderPublicLayout({
      ...ctx,
      pageTitle: page.seo?.metaTitle || `${page.title} — ${ctx.settings.siteName}`,
      description: page.seo?.metaDescription || ctx.settings.siteDescription,
      noIndex: Boolean(page.seo?.noIndex),
      canonicalPath: `/${slug}`,
      bodyHtml,
    }));
  } catch (err) {
    next(err);
  }
});

async function renderNotFound(db) {
  const [ctx, page404] = await Promise.all([
    getSiteContext(db),
    db.collection(COLLECTIONS.PAGES).findOne({ slug: '404' }),
  ]);
  return renderPublicLayout({
    ...ctx,
    pageTitle: `404 — ${ctx.settings.siteName}`,
    noIndex: true,
    bodyHtml: render404Page({ page: page404 }),
  });
}

export default router;
