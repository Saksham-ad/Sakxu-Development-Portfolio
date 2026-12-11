import { Router } from 'express';
import { getDb } from '../db/connection.js';
import { COLLECTIONS } from '../config/constants.js';
import { rateLimit } from '../middleware/rateLimit.js';
import { recordPageView } from '../services/analytics.js';
import { sendTemplateEmail } from '../services/mailer.js';
import { escapeHtml } from '../services/markdown.js';

const router = Router();

router.post('/analytics/collect', rateLimit({ windowSeconds: 60, maxRequests: 120, keyPrefix: 'beacon' }), async (req, res) => {
  try {
    const db = await getDb();
    await recordPageView(db, {
      path: req.body?.path || '/',
      referrer: req.body?.referrer || req.headers.referer || '',
      ip: req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.ip,
      userAgent: req.headers['user-agent'] || '',
    });
  } catch {
    // Non-blocking
  }
  res.json({ ok: true });
});

router.post('/contact', rateLimit({ windowSeconds: 300, maxRequests: 5, keyPrefix: 'contact' }), async (req, res, next) => {
  try {
    const db = await getDb();
    const { name, email, subject, message, website } = req.body || {};

    // Honeypot anti-spam check
    if (website) {
      return res.json({ ok: true, message: 'Message received.' });
    }

    if (!name || !email || !message) {
      return res.status(400).json({ error: 'Name, email, and message are required.' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email))) {
      return res.status(400).json({ error: 'Please provide a valid email address.' });
    }

    const now = new Date().toISOString();
    const submission = {
      name: String(name).trim().slice(0, 120),
      email: String(email).trim().toLowerCase().slice(0, 160),
      subject: String(subject || 'Portfolio Inquiry').trim().slice(0, 200),
      message: String(message).trim().slice(0, 5000),
      status: 'unread',
      ip: req.ip,
      createdAt: now,
    };

    await db.collection(COLLECTIONS.CONTACT_MESSAGES).insertOne(submission);

    const settings = await db.collection(COLLECTIONS.WEBSITE_SETTINGS).findOne({ _id: 'global' });
    const adminEmail = settings?.profile?.email;
    if (adminEmail) {
      await sendTemplateEmail(db, {
        templateKey: 'contact_notification',
        to: adminEmail,
        variables: submission,
      }).catch(() => {});
    }

    await sendTemplateEmail(db, {
      templateKey: 'contact_confirmation',
      to: submission.email,
      variables: submission,
    }).catch(() => {});

    res.json({ ok: true, message: 'Thank you! Your message has been sent.' });
  } catch (err) {
    next(err);
  }
});

router.post('/blog/:slug/comments', rateLimit({ windowSeconds: 120, maxRequests: 5, keyPrefix: 'comment' }), async (req, res, next) => {
  try {
    const db = await getDb();
    const settings = await db.collection(COLLECTIONS.WEBSITE_SETTINGS).findOne({ _id: 'global' });
    if (settings?.commentsEnabled === false) {
      return res.status(403).json({ error: 'Comments are disabled.' });
    }
    const post = await db.collection(COLLECTIONS.BLOG_POSTS).findOne({ slug: req.params.slug, status: 'published' });
    if (!post || post.allowComments === false) {
      return res.status(404).json({ error: 'Post not found or comments closed.' });
    }

    const { authorName, authorEmail, content, website } = req.body || {};
    if (website) return res.json({ ok: true, status: 'pending' });
    if (!authorName || !content) {
      return res.status(400).json({ error: 'Name and comment are required.' });
    }

    await db.collection(COLLECTIONS.COMMENTS).insertOne({
      postId: post._id.toString(),
      postSlug: post.slug,
      authorName: escapeHtml(String(authorName).trim().slice(0, 80)),
      authorEmail: String(authorEmail || '').trim().slice(0, 160),
      content: escapeHtml(String(content).trim().slice(0, 2000)),
      status: 'pending', // Moderated by default
      createdAt: new Date().toISOString(),
    });

    res.json({ ok: true, message: 'Comment submitted and awaiting moderation.' });
  } catch (err) {
    next(err);
  }
});

router.get('/search', async (req, res, next) => {
  try {
    const db = await getDb();
    const q = String(req.query.q || '').trim();
    if (!q) return res.json({ projects: [], posts: [] });
    const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');

    const [projects, posts] = await Promise.all([
      db.collection(COLLECTIONS.PROJECTS)
        .find({ $or: [{ title: regex }, { summary: regex }, { tags: regex }] }, { projection: { title: 1, slug: 1, summary: 1, category: 1 } })
        .limit(10)
        .toArray(),
      db.collection(COLLECTIONS.BLOG_POSTS)
        .find({ status: 'published', $or: [{ title: regex }, { excerpt: regex }, { tags: regex }] }, { projection: { title: 1, slug: 1, excerpt: 1, category: 1 } })
        .limit(10)
        .toArray(),
    ]);
    res.json({ projects, posts });
  } catch (err) {
    next(err);
  }
});

export default router;
