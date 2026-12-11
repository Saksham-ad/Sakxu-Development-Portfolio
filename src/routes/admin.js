import { Router } from 'express';
import { ObjectId } from 'mongodb';
import multer from 'multer';
import os from 'node:os';
import { getDb } from '../db/connection.js';
import { getConfig, isServerlessEnvironment } from '../config/env.js';
import { ALL_PERMISSIONS, COLLECTIONS } from '../config/constants.js';
import { DEFAULT_THEMES, DEFAULT_TEMPLATES } from '../templates/themes/presets.js';
import { requireAuth, requirePermission } from '../middleware/auth.js';
import { cache } from '../services/cache.js';
import { getAnalyticsSummary } from '../services/analytics.js';
import { logAudit } from '../services/audit.js';
import { createBackupPayload, restoreBackupPayload, validateBackupPayload } from '../services/backup.js';
import { encryptSecret, hashPassword } from '../services/crypto.js';
import { calculateReadingTime, slugify } from '../services/markdown.js';
import { sendTemplateEmail, sendTestEmail, getSmtpConfig } from '../services/mailer.js';
import { deleteStoredMedia, storeMediaFile } from '../services/storage.js';

const router = Router();
router.use(requireAuth);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 }, // 25MB max
});

// --- Overview ---
router.get('/overview', requirePermission('overview.view'), async (req, res, next) => {
  try {
    const db = await getDb();
    const [analytics, unreadMessages, recentPosts, recentProjects, totalPages, totalMedia] = await Promise.all([
      getAnalyticsSummary(db, 30),
      db.collection(COLLECTIONS.CONTACT_MESSAGES).countDocuments({ status: 'unread' }),
      db.collection(COLLECTIONS.BLOG_POSTS).find({}).sort({ updatedAt: -1 }).limit(5).toArray(),
      db.collection(COLLECTIONS.PROJECTS).find({}).sort({ updatedAt: -1 }).limit(5).toArray(),
      db.collection(COLLECTIONS.PAGES).countDocuments({}),
      db.collection(COLLECTIONS.MEDIA).countDocuments({}),
    ]);

    res.json({
      analytics,
      counts: {
        unreadMessages,
        totalPages,
        totalProjects: recentProjects.length,
        totalMedia,
      },
      recentPosts,
      recentProjects,
      system: {
        nodeVersion: process.version,
        uptimeSeconds: Math.floor(process.uptime()),
        serverless: isServerlessEnvironment(),
        storageProvider: getConfig().storageProvider,
        redisConfigured: Boolean(getConfig().redisUrl),
      },
    });
  } catch (err) {
    next(err);
  }
});

// --- Pages & Page Revisions ---
router.get('/pages', requirePermission('pages.view'), async (req, res, next) => {
  try {
    const db = await getDb();
    const pages = await db.collection(COLLECTIONS.PAGES).find({}).sort({ order: 1, title: 1 }).toArray();
    res.json({ pages });
  } catch (err) {
    next(err);
  }
});

router.post('/pages', requirePermission('pages.create'), async (req, res, next) => {
  try {
    const db = await getDb();
    const { title, slug, status = 'draft', enabled = true, showInNav = false, sections = [], seo = {}, locale = 'en', scheduledAt = null } = req.body || {};
    if (!title) return res.status(400).json({ error: 'Page title is required.' });
    const finalSlug = slugify(slug || title);
    const now = new Date().toISOString();

    const doc = {
      slug: finalSlug,
      title: String(title).trim(),
      status,
      enabled: Boolean(enabled),
      showInNav: Boolean(showInNav),
      isBuiltin: false,
      order: 50,
      locale,
      scheduledAt,
      sections: Array.isArray(sections) ? sections : [],
      seo,
      createdAt: now,
      updatedAt: now,
    };
    const result = await db.collection(COLLECTIONS.PAGES).insertOne(doc);
    await cache.invalidatePrefix('page:');
    await logAudit(db, { actorId: req.user._id, actorName: req.user.username, action: 'page.create', target: finalSlug, ip: req.ip });
    res.status(201).json({ page: { ...doc, _id: result.insertedId } });
  } catch (err) {
    next(err);
  }
});

router.put('/pages/:id', requirePermission('pages.edit'), async (req, res, next) => {
  try {
    const db = await getDb();
    const pageId = new ObjectId(req.params.id);
    const existing = await db.collection(COLLECTIONS.PAGES).findOne({ _id: pageId });
    if (!existing) return res.status(404).json({ error: 'Page not found.' });

    // Save revision before overwriting
    await db.collection(COLLECTIONS.PAGE_REVISIONS).insertOne({
      pageId: existing._id.toString(),
      slug: existing.slug,
      title: existing.title,
      sections: existing.sections || [],
      seo: existing.seo || {},
      savedBy: req.user.username,
      createdAt: new Date().toISOString(),
    });

    const updates = { ...req.body, updatedAt: new Date().toISOString() };
    delete updates._id;
    if (updates.slug && !existing.isBuiltin) {
      updates.slug = slugify(updates.slug);
    } else {
      updates.slug = existing.slug;
    }

    await db.collection(COLLECTIONS.PAGES).updateOne({ _id: pageId }, { $set: updates });
    await cache.invalidatePrefix('page:');
    await logAudit(db, { actorId: req.user._id, actorName: req.user.username, action: 'page.update', target: existing.slug, ip: req.ip });
    const updated = await db.collection(COLLECTIONS.PAGES).findOne({ _id: pageId });
    res.json({ page: updated });
  } catch (err) {
    next(err);
  }
});

router.post('/pages/:id/duplicate', requirePermission('pages.create'), async (req, res, next) => {
  try {
    const db = await getDb();
    const existing = await db.collection(COLLECTIONS.PAGES).findOne({ _id: new ObjectId(req.params.id) });
    if (!existing) return res.status(404).json({ error: 'Page not found.' });
    const now = new Date().toISOString();
    const copy = {
      ...existing,
      _id: undefined,
      slug: `${existing.slug}-copy-${Date.now().toString().slice(-4)}`,
      title: `${existing.title} (Copy)`,
      isBuiltin: false,
      status: 'draft',
      createdAt: now,
      updatedAt: now,
    };
    delete copy._id;
    const resIns = await db.collection(COLLECTIONS.PAGES).insertOne(copy);
    res.status(201).json({ page: { ...copy, _id: resIns.insertedId } });
  } catch (err) {
    next(err);
  }
});

router.get('/pages/:id/revisions', requirePermission('pages.view'), async (req, res, next) => {
  try {
    const db = await getDb();
    const revisions = await db.collection(COLLECTIONS.PAGE_REVISIONS).find({ pageId: req.params.id }).sort({ createdAt: -1 }).limit(20).toArray();
    res.json({ revisions });
  } catch (err) {
    next(err);
  }
});

router.delete('/pages/:id', requirePermission('pages.delete'), async (req, res, next) => {
  try {
    const db = await getDb();
    const existing = await db.collection(COLLECTIONS.PAGES).findOne({ _id: new ObjectId(req.params.id) });
    if (!existing) return res.status(404).json({ error: 'Page not found.' });
    if (existing.isBuiltin) return res.status(400).json({ error: 'Built-in pages cannot be deleted; disable them instead.' });
    await db.collection(COLLECTIONS.PAGES).deleteOne({ _id: existing._id });
    await cache.invalidatePrefix('page:');
    await logAudit(db, { actorId: req.user._id, actorName: req.user.username, action: 'page.delete', target: existing.slug, ip: req.ip });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// --- Projects ---
router.get('/projects', requirePermission('projects.view'), async (req, res, next) => {
  try {
    const db = await getDb();
    const projects = await db.collection(COLLECTIONS.PROJECTS).find({}).sort({ order: 1, createdAt: -1 }).toArray();
    res.json({ projects });
  } catch (err) {
    next(err);
  }
});

router.post('/projects', requirePermission('projects.create'), async (req, res, next) => {
  try {
    const db = await getDb();
    const b = req.body || {};
    if (!b.title) return res.status(400).json({ error: 'Project title is required.' });
    const now = new Date().toISOString();
    const doc = {
      slug: slugify(b.slug || b.title),
      title: String(b.title).trim(),
      summary: b.summary || '',
      description: b.description || '',
      category: b.category || 'web-apps',
      tags: Array.isArray(b.tags) ? b.tags : String(b.tags || '').split(',').map((s) => s.trim()).filter(Boolean),
      status: b.status || 'completed',
      featured: Boolean(b.featured),
      order: Number(b.order || 10),
      coverImage: b.coverImage || '',
      screenshots: Array.isArray(b.screenshots) ? b.screenshots : [],
      videoUrl: b.videoUrl || '',
      githubUrl: b.githubUrl || '',
      liveUrl: b.liveUrl || '',
      timeline: b.timeline || '',
      features: Array.isArray(b.features) ? b.features : [],
      views: 0,
      createdAt: now,
      updatedAt: now,
    };
    const result = await db.collection(COLLECTIONS.PROJECTS).insertOne(doc);
    await logAudit(db, { actorId: req.user._id, actorName: req.user.username, action: 'project.create', target: doc.slug, ip: req.ip });
    res.status(201).json({ project: { ...doc, _id: result.insertedId } });
  } catch (err) {
    next(err);
  }
});

router.put('/projects/:id', requirePermission('projects.edit'), async (req, res, next) => {
  try {
    const db = await getDb();
    const updates = { ...req.body, updatedAt: new Date().toISOString() };
    delete updates._id;
    if (typeof updates.tags === 'string') {
      updates.tags = updates.tags.split(',').map((s) => s.trim()).filter(Boolean);
    }
    await db.collection(COLLECTIONS.PROJECTS).updateOne({ _id: new ObjectId(req.params.id) }, { $set: updates });
    const project = await db.collection(COLLECTIONS.PROJECTS).findOne({ _id: new ObjectId(req.params.id) });
    res.json({ project });
  } catch (err) {
    next(err);
  }
});

router.delete('/projects/:id', requirePermission('projects.delete'), async (req, res, next) => {
  try {
    const db = await getDb();
    await db.collection(COLLECTIONS.PROJECTS).deleteOne({ _id: new ObjectId(req.params.id) });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// --- Blog Posts & Comments ---
router.get('/blog', requirePermission('blog.view'), async (req, res, next) => {
  try {
    const db = await getDb();
    const [posts, comments] = await Promise.all([
      db.collection(COLLECTIONS.BLOG_POSTS).find({}).sort({ createdAt: -1 }).toArray(),
      db.collection(COLLECTIONS.COMMENTS).find({}).sort({ createdAt: -1 }).limit(100).toArray(),
    ]);
    res.json({ posts, comments });
  } catch (err) {
    next(err);
  }
});

router.post('/blog', requirePermission('blog.create'), async (req, res, next) => {
  try {
    const db = await getDb();
    const b = req.body || {};
    if (!b.title) return res.status(400).json({ error: 'Post title is required.' });
    const now = new Date().toISOString();
    const doc = {
      slug: slugify(b.slug || b.title),
      title: String(b.title).trim(),
      excerpt: b.excerpt || '',
      content: b.content || '',
      category: b.category || 'engineering',
      tags: Array.isArray(b.tags) ? b.tags : String(b.tags || '').split(',').map((s) => s.trim()).filter(Boolean),
      coverImage: b.coverImage || '',
      authorName: b.authorName || req.user.fullName,
      status: b.status || 'draft',
      publishedAt: b.status === 'published' ? (b.publishedAt || now) : b.publishedAt || null,
      readingTime: calculateReadingTime(b.content || ''),
      allowComments: b.allowComments !== false,
      views: 0,
      createdAt: now,
      updatedAt: now,
    };
    const result = await db.collection(COLLECTIONS.BLOG_POSTS).insertOne(doc);
    res.status(201).json({ post: { ...doc, _id: result.insertedId } });
  } catch (err) {
    next(err);
  }
});

router.put('/blog/:id', requirePermission('blog.edit'), async (req, res, next) => {
  try {
    const db = await getDb();
    const updates = { ...req.body, updatedAt: new Date().toISOString() };
    delete updates._id;
    if (updates.content !== undefined) {
      updates.readingTime = calculateReadingTime(updates.content);
    }
    if (typeof updates.tags === 'string') {
      updates.tags = updates.tags.split(',').map((s) => s.trim()).filter(Boolean);
    }
    if (updates.status === 'published' && !updates.publishedAt) {
      updates.publishedAt = new Date().toISOString();
    }
    await db.collection(COLLECTIONS.BLOG_POSTS).updateOne({ _id: new ObjectId(req.params.id) }, { $set: updates });
    const post = await db.collection(COLLECTIONS.BLOG_POSTS).findOne({ _id: new ObjectId(req.params.id) });
    res.json({ post });
  } catch (err) {
    next(err);
  }
});

router.delete('/blog/:id', requirePermission('blog.delete'), async (req, res, next) => {
  try {
    const db = await getDb();
    await db.collection(COLLECTIONS.BLOG_POSTS).deleteOne({ _id: new ObjectId(req.params.id) });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.put('/comments/:id', requirePermission('blog.moderate'), async (req, res, next) => {
  try {
    const db = await getDb();
    const status = ['approved', 'pending', 'rejected'].includes(req.body?.status) ? req.body.status : 'approved';
    await db.collection(COLLECTIONS.COMMENTS).updateOne({ _id: new ObjectId(req.params.id) }, { $set: { status } });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.delete('/comments/:id', requirePermission('blog.moderate'), async (req, res, next) => {
  try {
    const db = await getDb();
    await db.collection(COLLECTIONS.COMMENTS).deleteOne({ _id: new ObjectId(req.params.id) });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// --- Categories ---
router.get('/categories', requirePermission('categories.manage'), async (req, res, next) => {
  try {
    const db = await getDb();
    const categories = await db.collection(COLLECTIONS.CATEGORIES).find({}).sort({ type: 1, name: 1 }).toArray();
    res.json({ categories });
  } catch (err) {
    next(err);
  }
});

router.post('/categories', requirePermission('categories.manage'), async (req, res, next) => {
  try {
    const db = await getDb();
    const { name, type = 'project', description = '' } = req.body || {};
    if (!name) return res.status(400).json({ error: 'Category name is required.' });
    const doc = {
      slug: slugify(name),
      name: String(name).trim(),
      type,
      description,
      createdAt: new Date().toISOString(),
    };
    const r = await db.collection(COLLECTIONS.CATEGORIES).insertOne(doc);
    res.status(201).json({ category: { ...doc, _id: r.insertedId } });
  } catch (err) {
    next(err);
  }
});

router.delete('/categories/:id', requirePermission('categories.manage'), async (req, res, next) => {
  try {
    const db = await getDb();
    await db.collection(COLLECTIONS.CATEGORIES).deleteOne({ _id: new ObjectId(req.params.id) });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// --- Media Library ---
router.get('/media', requirePermission('media.view'), async (req, res, next) => {
  try {
    const db = await getDb();
    const { folder, q } = req.query;
    const filter = {};
    if (folder && folder !== 'all') filter.folder = folder;
    if (q) filter.filename = new RegExp(String(q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    const items = await db.collection(COLLECTIONS.MEDIA).find(filter).sort({ createdAt: -1 }).toArray();
    const totalBytes = items.reduce((acc, m) => acc + (m.size || 0), 0);
    res.json({ media: items, stats: { count: items.length, totalBytes } });
  } catch (err) {
    next(err);
  }
});

router.post('/media/upload', requirePermission('media.upload'), upload.array('files', 10), async (req, res, next) => {
  try {
    const db = await getDb();
    const files = req.files || [];
    if (files.length === 0) return res.status(400).json({ error: 'No files uploaded.' });
    const folder = String(req.body?.folder || 'general').trim() || 'general';
    const altText = String(req.body?.altText || '');
    const created = [];

    for (const file of files) {
      const stored = await storeMediaFile(db, file, { folder });
      const doc = {
        filename: stored.filename,
        originalName: file.originalname,
        mimeType: file.mimetype,
        size: file.size,
        folder,
        altText: altText || file.originalname,
        provider: stored.provider,
        url: stored.url,
        storageKey: stored.storageKey,
        uploadedBy: req.user.username,
        createdAt: new Date().toISOString(),
      };
      const ins = await db.collection(COLLECTIONS.MEDIA).insertOne(doc);
      created.push({ ...doc, _id: ins.insertedId });
    }
    res.status(201).json({ media: created });
  } catch (err) {
    next(err);
  }
});

router.put('/media/:id', requirePermission('media.edit'), async (req, res, next) => {
  try {
    const db = await getDb();
    const { altText, folder, filename } = req.body || {};
    const updates = {};
    if (altText !== undefined) updates.altText = String(altText);
    if (folder !== undefined) updates.folder = String(folder);
    if (filename !== undefined) updates.filename = String(filename);
    await db.collection(COLLECTIONS.MEDIA).updateOne({ _id: new ObjectId(req.params.id) }, { $set: updates });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.delete('/media/:id', requirePermission('media.delete'), async (req, res, next) => {
  try {
    const db = await getDb();
    const doc = await db.collection(COLLECTIONS.MEDIA).findOne({ _id: new ObjectId(req.params.id) });
    if (doc) {
      await deleteStoredMedia(db, doc);
      await db.collection(COLLECTIONS.MEDIA).deleteOne({ _id: doc._id });
    }
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// --- Contact Inbox ---
router.get('/inbox', requirePermission('inbox.view'), async (req, res, next) => {
  try {
    const db = await getDb();
    const messages = await db.collection(COLLECTIONS.CONTACT_MESSAGES).find({}).sort({ createdAt: -1 }).toArray();
    res.json({ messages });
  } catch (err) {
    next(err);
  }
});

router.put('/inbox/:id', requirePermission('inbox.reply'), async (req, res, next) => {
  try {
    const db = await getDb();
    const status = req.body?.status || 'read';
    await db.collection(COLLECTIONS.CONTACT_MESSAGES).updateOne({ _id: new ObjectId(req.params.id) }, { $set: { status } });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.delete('/inbox/:id', requirePermission('inbox.delete'), async (req, res, next) => {
  try {
    const db = await getDb();
    await db.collection(COLLECTIONS.CONTACT_MESSAGES).deleteOne({ _id: new ObjectId(req.params.id) });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// --- Navigation ---
router.get('/navigation', requirePermission('navigation.manage'), async (req, res, next) => {
  try {
    const db = await getDb();
    const items = await db.collection(COLLECTIONS.NAVIGATION).find({}).sort({ location: 1, order: 1 }).toArray();
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

router.put('/navigation', requirePermission('navigation.manage'), async (req, res, next) => {
  try {
    const db = await getDb();
    const items = Array.isArray(req.body?.items) ? req.body.items : [];
    await db.collection(COLLECTIONS.NAVIGATION).deleteMany({});
    if (items.length > 0) {
      await db.collection(COLLECTIONS.NAVIGATION).insertMany(
        items.map((item, idx) => ({
          location: item.location || 'header',
          label: String(item.label || 'Link'),
          url: String(item.url || '/'),
          order: Number(item.order ?? idx + 1),
          target: item.target || '_self',
          isButton: Boolean(item.isButton),
          children: Array.isArray(item.children) ? item.children : [],
        }))
      );
    }
    await cache.invalidatePrefix('nav:');
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// --- Themes ---
router.get('/themes', requirePermission('themes.manage'), async (req, res, next) => {
  try {
    const db = await getDb();
    const themes = await db.collection(COLLECTIONS.THEMES).find({}).sort({ isSystem: -1, name: 1 }).toArray();
    const settings = await db.collection(COLLECTIONS.WEBSITE_SETTINGS).findOne({ _id: 'global' });
    res.json({ themes, activeTheme: settings?.activeTheme || 'pure-white' });
  } catch (err) {
    next(err);
  }
});

router.post('/themes', requirePermission('themes.manage'), async (req, res, next) => {
  try {
    const db = await getDb();
    const { name, slug, description = '', mode = 'light', tokens = {} } = req.body || {};
    if (!name) return res.status(400).json({ error: 'Theme name is required.' });
    const finalSlug = slugify(slug || `${name}-${Date.now().toString().slice(-4)}`);
    const doc = {
      slug: finalSlug,
      name: String(name).trim(),
      description,
      mode,
      isSystem: false,
      tokens,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    const r = await db.collection(COLLECTIONS.THEMES).insertOne(doc);
    res.status(201).json({ theme: { ...doc, _id: r.insertedId } });
  } catch (err) {
    next(err);
  }
});

router.put('/themes/:slug', requirePermission('themes.manage'), async (req, res, next) => {
  try {
    const db = await getDb();
    const { name, description, mode, tokens, activate } = req.body || {};
    const updates = { updatedAt: new Date().toISOString() };
    if (name !== undefined) updates.name = name;
    if (description !== undefined) updates.description = description;
    if (mode !== undefined) updates.mode = mode;
    if (tokens !== undefined) updates.tokens = tokens;

    await db.collection(COLLECTIONS.THEMES).updateOne({ slug: req.params.slug }, { $set: updates });
    if (activate) {
      await db.collection(COLLECTIONS.WEBSITE_SETTINGS).updateOne(
        { _id: 'global' },
        { $set: { activeTheme: req.params.slug, updatedAt: new Date().toISOString() } }
      );
    }
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.post('/themes/:slug/reset', requirePermission('themes.manage'), async (req, res, next) => {
  try {
    const db = await getDb();
    const preset = DEFAULT_THEMES.find((t) => t.slug === req.params.slug);
    if (!preset) return res.status(404).json({ error: 'Default preset not found.' });
    await db.collection(COLLECTIONS.THEMES).updateOne(
      { slug: preset.slug },
      { $set: { ...preset, updatedAt: new Date().toISOString() } },
      { upsert: true }
    );
    res.json({ ok: true, theme: preset });
  } catch (err) {
    next(err);
  }
});

router.delete('/themes/:slug', requirePermission('themes.manage'), async (req, res, next) => {
  try {
    const db = await getDb();
    const existing = await db.collection(COLLECTIONS.THEMES).findOne({ slug: req.params.slug });
    if (!existing) return res.status(404).json({ error: 'Theme not found.' });
    if (existing.isSystem) return res.status(400).json({ error: 'Built-in themes cannot be deleted.' });
    await db.collection(COLLECTIONS.THEMES).deleteOne({ slug: req.params.slug });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// --- Templates ---
router.get('/templates', requirePermission('templates.manage'), async (req, res, next) => {
  try {
    const db = await getDb();
    const templates = await db.collection(COLLECTIONS.TEMPLATES).find({}).toArray();
    const settings = await db.collection(COLLECTIONS.WEBSITE_SETTINGS).findOne({ _id: 'global' });
    res.json({ templates, activeTemplate: settings?.activeTemplate || 'minimal-developer' });
  } catch (err) {
    next(err);
  }
});

router.post('/templates/:slug/activate', requirePermission('templates.manage'), async (req, res, next) => {
  try {
    const db = await getDb();
    const tpl = await db.collection(COLLECTIONS.TEMPLATES).findOne({ slug: req.params.slug });
    if (!tpl) return res.status(404).json({ error: 'Template not found.' });
    await db.collection(COLLECTIONS.WEBSITE_SETTINGS).updateOne(
      { _id: 'global' },
      { $set: { activeTemplate: tpl.slug, updatedAt: new Date().toISOString() } }
    );
    res.json({ ok: true, activeTemplate: tpl.slug });
  } catch (err) {
    next(err);
  }
});

router.post('/templates/restore-defaults', requirePermission('templates.manage'), async (req, res, next) => {
  try {
    const db = await getDb();
    for (const tpl of DEFAULT_TEMPLATES) {
      await db.collection(COLLECTIONS.TEMPLATES).updateOne(
        { slug: tpl.slug },
        { $set: { ...tpl, updatedAt: new Date().toISOString() } },
        { upsert: true }
      );
    }
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// --- Users & Roles ---
router.get('/users', requirePermission('users.view'), async (req, res, next) => {
  try {
    const db = await getDb();
    const [users, roles] = await Promise.all([
      db.collection(COLLECTIONS.USERS).find({}, { projection: { passwordHash: 0, twoFactorSecret: 0, recoveryCodes: 0 } }).toArray(),
      db.collection(COLLECTIONS.ROLES).find({}).toArray(),
    ]);
    res.json({ users, roles, allPermissions: ALL_PERMISSIONS });
  } catch (err) {
    next(err);
  }
});

router.post('/users', requirePermission('users.manage'), async (req, res, next) => {
  try {
    const db = await getDb();
    const { fullName, email, username, password, role = 'editor' } = req.body || {};
    if (!fullName || !email || !username || !password) {
      return res.status(400).json({ error: 'All user fields are required.' });
    }
    const now = new Date().toISOString();
    const doc = {
      fullName: String(fullName).trim(),
      email: String(email).trim().toLowerCase(),
      username: String(username).trim().toLowerCase(),
      passwordHash: hashPassword(password),
      role,
      status: 'active',
      emailVerified: true,
      twoFactorEnabled: false,
      createdAt: now,
      updatedAt: now,
    };
    const r = await db.collection(COLLECTIONS.USERS).insertOne(doc);
    await logAudit(db, { actorId: req.user._id, actorName: req.user.username, action: 'user.create', target: doc.username, ip: req.ip });
    res.status(201).json({ user: { ...doc, passwordHash: undefined, _id: r.insertedId } });
  } catch (err) {
    next(err);
  }
});

router.put('/users/:id', requirePermission('users.manage'), async (req, res, next) => {
  try {
    const db = await getDb();
    const updates = { updatedAt: new Date().toISOString() };
    if (req.body?.role) updates.role = req.body.role;
    if (req.body?.status) updates.status = req.body.status;
    if (req.body?.fullName) updates.fullName = req.body.fullName;
    if (req.body?.password) updates.passwordHash = hashPassword(req.body.password);
    await db.collection(COLLECTIONS.USERS).updateOne({ _id: new ObjectId(req.params.id) }, { $set: updates });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.post('/roles', requirePermission('roles.manage'), async (req, res, next) => {
  try {
    const db = await getDb();
    const { name, description = '', permissions = [] } = req.body || {};
    if (!name) return res.status(400).json({ error: 'Role name is required.' });
    const slug = slugify(name);
    await db.collection(COLLECTIONS.ROLES).updateOne(
      { slug },
      { $set: { slug, name, description, permissions, isSystem: false, updatedAt: new Date().toISOString() } },
      { upsert: true }
    );
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// --- Analytics ---
router.get('/analytics', requirePermission('analytics.view'), async (req, res, next) => {
  try {
    const db = await getDb();
    const days = Math.min(365, Math.max(1, Number(req.query.days || 30)));
    const summary = await getAnalyticsSummary(db, days);
    res.json(summary);
  } catch (err) {
    next(err);
  }
});

// --- Email Templates & Logs ---
router.get('/emails', requirePermission('emails.manage'), async (req, res, next) => {
  try {
    const db = await getDb();
    const [templates, logs] = await Promise.all([
      db.collection(COLLECTIONS.EMAIL_TEMPLATES).find({}).toArray(),
      db.collection(COLLECTIONS.EMAIL_LOGS).find({}).sort({ createdAt: -1 }).limit(50).toArray(),
    ]);
    res.json({ templates, logs });
  } catch (err) {
    next(err);
  }
});

router.put('/emails/:key', requirePermission('emails.manage'), async (req, res, next) => {
  try {
    const db = await getDb();
    const { subject, html } = req.body || {};
    await db.collection(COLLECTIONS.EMAIL_TEMPLATES).updateOne(
      { key: req.params.key },
      { $set: { subject, html, updatedAt: new Date().toISOString() } }
    );
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.post('/emails/test', requirePermission('emails.manage'), async (req, res, next) => {
  try {
    const db = await getDb();
    const smtp = await getSmtpConfig(db);
    const to = req.body?.to || req.user.email;
    const result = await sendTestEmail(smtp, to);
    res.json({ ok: true, messageId: result.messageId });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// --- Backups & Restore ---
router.get('/backups', requirePermission('backups.view'), async (req, res, next) => {
  try {
    const db = await getDb();
    const history = await db.collection(COLLECTIONS.BACKUPS).find({}).sort({ createdAt: -1 }).limit(30).toArray();
    res.json({ history });
  } catch (err) {
    next(err);
  }
});

router.post('/backups/export', requirePermission('backups.create'), async (req, res, next) => {
  try {
    const db = await getDb();
    const type = req.body?.type || 'full';
    const payload = await createBackupPayload(db, { type, createdBy: req.user.username });
    await logAudit(db, { actorId: req.user._id, actorName: req.user.username, action: 'backup.export', target: type, ip: req.ip });
    res.json({ backup: payload });
  } catch (err) {
    next(err);
  }
});

router.post('/backups/restore', requirePermission('backups.restore'), async (req, res, next) => {
  try {
    const db = await getDb();
    const { payload, confirmed } = req.body || {};
    if (!confirmed) {
      const check = validateBackupPayload(payload);
      return res.json({ valid: check.valid, error: check.error, requiresConfirmation: true });
    }
    const restoredCounts = await restoreBackupPayload(db, payload);
    await logAudit(db, { actorId: req.user._id, actorName: req.user.username, action: 'backup.restore', details: restoredCounts, ip: req.ip, level: 'warn' });
    res.json({ ok: true, restoredCounts });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// --- Audit Logs ---
router.get('/logs', requirePermission('logs.view'), async (req, res, next) => {
  try {
    const db = await getDb();
    const logs = await db.collection(COLLECTIONS.AUDIT_LOGS).find({}).sort({ createdAt: -1 }).limit(150).toArray();
    res.json({ logs });
  } catch (err) {
    next(err);
  }
});

// --- Website Settings & Profile ---
router.get('/settings', requirePermission('settings.manage'), async (req, res, next) => {
  try {
    const db = await getDb();
    const settings = await db.collection(COLLECTIONS.WEBSITE_SETTINGS).findOne({ _id: 'global' });
    const safe = { ...settings };
    if (safe.smtp?.passEncrypted) {
      safe.smtp = { ...safe.smtp, passEncrypted: undefined, hasPassword: true };
    }
    res.json({ settings: safe });
  } catch (err) {
    next(err);
  }
});

router.put('/settings', requirePermission('settings.manage'), async (req, res, next) => {
  try {
    const db = await getDb();
    const cfg = getConfig();
    const updates = { ...req.body, updatedAt: new Date().toISOString() };
    delete updates._id;
    delete updates.installed;

    if (updates.smtp && updates.smtp.pass) {
      updates.smtp.passEncrypted = encryptSecret(updates.smtp.pass, cfg.sessionSecret);
      delete updates.smtp.pass;
    }

    await db.collection(COLLECTIONS.WEBSITE_SETTINGS).updateOne({ _id: 'global' }, { $set: updates });
    await logAudit(db, { actorId: req.user._id, actorName: req.user.username, action: 'settings.update', ip: req.ip });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// --- Translations / Multilingual ---
router.get('/translations', requirePermission('i18n.manage'), async (req, res, next) => {
  try {
    const db = await getDb();
    const locales = await db.collection(COLLECTIONS.TRANSLATIONS).find({}).toArray();
    res.json({ locales });
  } catch (err) {
    next(err);
  }
});

router.put('/translations/:locale', requirePermission('i18n.manage'), async (req, res, next) => {
  try {
    const db = await getDb();
    const { name, strings, isDefault } = req.body || {};
    await db.collection(COLLECTIONS.TRANSLATIONS).updateOne(
      { locale: req.params.locale },
      {
        $set: {
          locale: req.params.locale,
          name: name || req.params.locale,
          strings: strings || {},
          isDefault: Boolean(isDefault),
          updatedAt: new Date().toISOString(),
        },
      },
      { upsert: true }
    );
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// --- System Information ---
router.get('/system', requirePermission('overview.view'), async (req, res, next) => {
  try {
    const db = await getDb();
    const dbStats = await db.stats();
    res.json({
      nodeVersion: process.version,
      platform: `${os.type()} ${os.release()} (${os.arch()})`,
      memoryUsageMb: Math.round(process.memoryUsage().rss / 1024 / 1024),
      uptimeSeconds: Math.floor(process.uptime()),
      serverless: isServerlessEnvironment(),
      storageProvider: getConfig().storageProvider,
      redisConfigured: Boolean(getConfig().redisUrl),
      db: {
        name: db.databaseName,
        collections: dbStats.collections,
        objects: dbStats.objects,
        dataSizeKb: Math.round((dbStats.dataSize || 0) / 1024),
      },
    });
  } catch (err) {
    next(err);
  }
});

export default router;
