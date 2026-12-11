import { Router } from 'express';
import crypto from 'node:crypto';
import { getConfig, isServerlessEnvironment, saveRuntimeConfig } from '../config/env.js';
import { COLLECTIONS } from '../config/constants.js';
import { connectToDatabase, testDatabaseConnection } from '../db/connection.js';
import { runMigrations } from '../db/migrations.js';
import { seedInitialData } from '../db/seed.js';
import { encryptSecret, hashPassword, randomToken, sha256 } from '../services/crypto.js';
import { sendTestEmail } from '../services/mailer.js';
import { requireNotInstalled } from '../middleware/setupGuard.js';
import { SESSION_COOKIE } from '../middleware/auth.js';

const router = Router();
router.use(requireNotInstalled);

function verifySetupSecret(provided) {
  const cfg = getConfig();
  if (!cfg.setupSecret) return true; // If no SETUP_SECRET env set, allow local/first-run setup
  if (!provided) return false;
  const a = Buffer.from(String(provided));
  const b = Buffer.from(String(cfg.setupSecret));
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

router.get('/status', (req, res) => {
  const cfg = getConfig();
  res.json({
    requiresSetupSecret: Boolean(cfg.setupSecret),
    isServerless: isServerlessEnvironment(),
    hasEnvMongoUri: Boolean(process.env.MONGODB_URI),
    defaultDbName: cfg.mongodbDbName,
  });
});

router.post('/verify-secret', (req, res) => {
  if (!verifySetupSecret(req.body?.setupSecret)) {
    return res.status(403).json({ error: 'Invalid setup secret.' });
  }
  res.json({ ok: true });
});

router.post('/test-db', async (req, res) => {
  if (!verifySetupSecret(req.body?.setupSecret)) {
    return res.status(403).json({ error: 'Invalid setup secret.' });
  }
  const cfg = getConfig();
  const uri = req.body?.mongodbUri || cfg.mongodbUri;
  const dbName = req.body?.mongodbDbName || cfg.mongodbDbName || 'sakxu_portfolio';

  if (!uri) {
    return res.status(400).json({ error: 'MongoDB connection URI is required.' });
  }
  try {
    const result = await testDatabaseConnection(uri, dbName);
    res.json({ ok: true, dbName: result.dbName });
  } catch (err) {
    res.status(400).json({ error: `Connection failed: ${err.message}` });
  }
});

router.post('/test-smtp', async (req, res) => {
  if (!verifySetupSecret(req.body?.setupSecret)) {
    return res.status(403).json({ error: 'Invalid setup secret.' });
  }
  const { host, port, secure, user, pass, from, testTo } = req.body || {};
  try {
    const result = await sendTestEmail({ host, port, secure, user, pass, from }, testTo || user);
    res.json({ ok: true, messageId: result.messageId });
  } catch (err) {
    res.status(400).json({ error: `SMTP test failed: ${err.message}` });
  }
});

router.post('/complete', async (req, res, next) => {
  try {
    if (!verifySetupSecret(req.body?.setupSecret)) {
      return res.status(403).json({ error: 'Invalid setup secret.' });
    }

    const cfg = getConfig();
    const {
      mongodbUri,
      mongodbDbName,
      admin,
      website,
      template,
      smtp,
    } = req.body || {};

    const finalUri = mongodbUri || cfg.mongodbUri;
    const finalDbName = mongodbDbName || cfg.mongodbDbName || 'sakxu_portfolio';
    if (!finalUri) {
      return res.status(400).json({ error: 'MongoDB URI is required.' });
    }

    if (!admin?.fullName || !admin?.email || !admin?.username || !admin?.password) {
      return res.status(400).json({ error: 'All administrator account fields are required.' });
    }
    if (String(admin.password).length < 8) {
      return res.status(400).json({ error: 'Administrator password must be at least 8 characters.' });
    }

    if (!isServerlessEnvironment()) {
      saveRuntimeConfig({
        mongodbUri: finalUri,
        mongodbDbName: finalDbName,
        appUrl: website?.siteUrl || cfg.appUrl,
      });
    }

    const { db } = await connectToDatabase(finalUri, finalDbName);
    await runMigrations(db);

    const now = new Date().toISOString();
    const passwordHash = hashPassword(admin.password);

    // Seed initial data
    await seedInitialData(db, {
      siteName: website?.siteName || 'Sakxu Portfolio',
      siteUrl: website?.siteUrl || cfg.appUrl,
      siteDescription: website?.siteDescription || 'Personal portfolio and digital garden.',
      defaultLanguage: website?.defaultLanguage || 'en',
      timezone: website?.timezone || 'UTC',
      selectedTemplate: template?.selectedTemplate || 'minimal-developer',
      selectedTheme: template?.selectedTheme || 'pure-white',
      enabledPages: template?.enabledPages || null,
      ownerName: admin.fullName,
      ownerEmail: admin.email,
      avatarUrl: admin.avatarUrl || undefined,
    });

    // Save optional SMTP encrypted in settings
    if (smtp?.host && smtp?.user) {
      await db.collection(COLLECTIONS.WEBSITE_SETTINGS).updateOne(
        { _id: 'global' },
        {
          $set: {
            smtp: {
              host: smtp.host,
              port: Number(smtp.port || 587),
              secure: Boolean(smtp.secure),
              user: smtp.user,
              passEncrypted: smtp.pass ? encryptSecret(smtp.pass, cfg.sessionSecret) : '',
              from: smtp.from || smtp.user,
            },
          },
        }
      );
    }

    // Save website logo/favicon if provided
    if (website?.logoUrl || website?.faviconUrl) {
      await db.collection(COLLECTIONS.WEBSITE_SETTINGS).updateOne(
        { _id: 'global' },
        {
          $set: {
            logoUrl: website.logoUrl || '',
            faviconUrl: website.faviconUrl || '',
          },
        }
      );
    }

    // Create Owner user
    const userInsert = await db.collection(COLLECTIONS.USERS).insertOne({
      fullName: admin.fullName.trim(),
      email: admin.email.trim().toLowerCase(),
      username: admin.username.trim().toLowerCase(),
      passwordHash,
      avatarUrl: admin.avatarUrl || '',
      role: 'owner',
      status: 'active',
      emailVerified: true,
      twoFactorEnabled: false,
      twoFactorSecret: '',
      recoveryCodes: [],
      loginHistory: [{ at: now, ip: req.ip, userAgent: req.headers['user-agent'] || '' }],
      createdAt: now,
      updatedAt: now,
    });

    // Create session cookie so owner is immediately logged into /admin
    const rawToken = randomToken(32);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    await db.collection(COLLECTIONS.SESSIONS).insertOne({
      userId: userInsert.insertedId.toString(),
      tokenHash: sha256(rawToken),
      userAgent: req.headers['user-agent'] || '',
      ip: req.ip,
      createdAt: now,
      lastActiveAt: now,
      expiresAt,
    });

    res.cookie(SESSION_COOKIE, rawToken, {
      httpOnly: true,
      sameSite: 'lax',
      secure: cfg.nodeEnv === 'production' && cfg.appUrl.startsWith('https://'),
      path: '/',
      expires: expiresAt,
    });

    res.json({ ok: true, redirectTo: '/admin' });
  } catch (err) {
    next(err);
  }
});

export default router;
