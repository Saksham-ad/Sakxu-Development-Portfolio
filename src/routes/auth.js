import { Router } from 'express';
import { ObjectId } from 'mongodb';
import { getDb } from '../db/connection.js';
import { getConfig } from '../config/env.js';
import { COLLECTIONS } from '../config/constants.js';
import {
  generateRecoveryCodes,
  generateTotpSecret,
  hashPassword,
  randomToken,
  sha256,
  verifyPassword,
  verifyTotpCode,
} from '../services/crypto.js';
import { sendTemplateEmail } from '../services/mailer.js';
import { logAudit } from '../services/audit.js';
import { rateLimit } from '../middleware/rateLimit.js';
import { requireAuth, SESSION_COOKIE } from '../middleware/auth.js';

const router = Router();

router.post('/login', rateLimit({ windowSeconds: 60, maxRequests: 15, keyPrefix: 'login' }), async (req, res, next) => {
  try {
    const db = await getDb();
    const cfg = getConfig();
    const { identifier, password, totpCode } = req.body || {};

    if (!identifier || !password) {
      return res.status(400).json({ error: 'Email/username and password are required.' });
    }

    const normalized = String(identifier).trim().toLowerCase();
    const user = await db.collection(COLLECTIONS.USERS).findOne({
      $or: [{ email: normalized }, { username: normalized }],
    });

    if (!user || !verifyPassword(password, user.passwordHash)) {
      await logAudit(db, {
        actorName: normalized,
        action: 'auth.login_failed',
        ip: req.ip,
        level: 'warn',
      });
      return res.status(401).json({ error: 'Invalid credentials.' });
    }

    if (user.status === 'disabled') {
      return res.status(403).json({ error: 'This account has been disabled.' });
    }

    if (user.twoFactorEnabled) {
      if (!totpCode) {
        return res.status(200).json({ requires2FA: true });
      }
      const validTotp = verifyTotpCode(user.twoFactorSecret, totpCode);
      let usedRecovery = false;
      if (!validTotp && Array.isArray(user.recoveryCodes)) {
        const codeHash = sha256(String(totpCode).trim().toUpperCase());
        const idx = user.recoveryCodes.indexOf(codeHash);
        if (idx !== -1) {
          usedRecovery = true;
          const remaining = [...user.recoveryCodes];
          remaining.splice(idx, 1);
          await db.collection(COLLECTIONS.USERS).updateOne(
            { _id: user._id },
            { $set: { recoveryCodes: remaining } }
          );
        }
      }
      if (!validTotp && !usedRecovery) {
        return res.status(401).json({ error: 'Invalid two-factor authentication code.' });
      }
    }

    const rawToken = randomToken(32);
    const now = new Date().toISOString();
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    await db.collection(COLLECTIONS.SESSIONS).insertOne({
      userId: user._id.toString(),
      tokenHash: sha256(rawToken),
      userAgent: req.headers['user-agent'] || '',
      ip: req.ip,
      createdAt: now,
      lastActiveAt: now,
      expiresAt,
    });

    await db.collection(COLLECTIONS.USERS).updateOne(
      { _id: user._id },
      {
        $push: {
          loginHistory: {
            $each: [{ at: now, ip: req.ip, userAgent: req.headers['user-agent'] || '' }],
            $slice: -20,
          },
        },
      }
    );

    await logAudit(db, {
      actorId: user._id.toString(),
      actorName: user.username,
      action: 'auth.login',
      ip: req.ip,
    });

    res.cookie(SESSION_COOKIE, rawToken, {
      httpOnly: true,
      sameSite: 'lax',
      secure: cfg.nodeEnv === 'production' && cfg.appUrl.startsWith('https://'),
      path: '/',
      expires: expiresAt,
    });

    res.json({
      ok: true,
      user: {
        id: user._id.toString(),
        fullName: user.fullName,
        email: user.email,
        username: user.username,
        role: user.role,
        avatarUrl: user.avatarUrl,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/logout', async (req, res, next) => {
  try {
    const token = req.cookies?.[SESSION_COOKIE];
    if (token) {
      const db = await getDb();
      await db.collection(COLLECTIONS.SESSIONS).deleteOne({ tokenHash: sha256(token) });
    }
    res.clearCookie(SESSION_COOKIE, { path: '/' });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.get('/me', requireAuth, (req, res) => {
  res.json({
    user: {
      id: req.user._id.toString(),
      fullName: req.user.fullName,
      email: req.user.email,
      username: req.user.username,
      role: req.user.role,
      avatarUrl: req.user.avatarUrl,
      twoFactorEnabled: Boolean(req.user.twoFactorEnabled),
      loginHistory: req.user.loginHistory || [],
    },
    permissions: Array.from(req.permissions),
  });
});

router.post('/password-reset/request', rateLimit({ windowSeconds: 300, maxRequests: 5, keyPrefix: 'pwreset' }), async (req, res, next) => {
  try {
    const db = await getDb();
    const cfg = getConfig();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const user = await db.collection(COLLECTIONS.USERS).findOne({ email });
    if (user) {
      const token = randomToken(32);
      const expiresAt = new Date(Date.now() + 3600_000).toISOString();
      await db.collection(COLLECTIONS.USERS).updateOne(
        { _id: user._id },
        { $set: { resetTokenHash: sha256(token), resetTokenExpiresAt: expiresAt } }
      );
      await sendTemplateEmail(db, {
        templateKey: 'password_reset',
        to: user.email,
        variables: {
          name: user.fullName,
          resetUrl: `${cfg.appUrl}/admin/login?reset=${token}`,
        },
      });
    }
    // Always return success to prevent user enumeration
    res.json({ ok: true, message: 'If an account matches that email, a reset link has been sent.' });
  } catch (err) {
    next(err);
  }
});

router.post('/password-reset/confirm', async (req, res, next) => {
  try {
    const db = await getDb();
    const { token, newPassword } = req.body || {};
    if (!token || !newPassword || String(newPassword).length < 8) {
      return res.status(400).json({ error: 'Valid reset token and password (min 8 chars) are required.' });
    }
    const user = await db.collection(COLLECTIONS.USERS).findOne({
      resetTokenHash: sha256(token),
      resetTokenExpiresAt: { $gt: new Date().toISOString() },
    });
    if (!user) {
      return res.status(400).json({ error: 'Invalid or expired password reset token.' });
    }
    await db.collection(COLLECTIONS.USERS).updateOne(
      { _id: user._id },
      {
        $set: { passwordHash: hashPassword(newPassword), updatedAt: new Date().toISOString() },
        $unset: { resetTokenHash: '', resetTokenExpiresAt: '' },
      }
    );
    await db.collection(COLLECTIONS.SESSIONS).deleteMany({ userId: user._id.toString() });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.post('/2fa/setup', requireAuth, async (req, res, next) => {
  try {
    const db = await getDb();
    const secret = generateTotpSecret();
    const settings = await db.collection(COLLECTIONS.WEBSITE_SETTINGS).findOne({ _id: 'global' });
    const issuer = encodeURIComponent(settings?.siteName || 'Sakxu Portfolio');
    const label = encodeURIComponent(req.user.email);
    const otpauthUrl = `otpauth://totp/${issuer}:${label}?secret=${secret}&issuer=${issuer}`;
    await db.collection(COLLECTIONS.USERS).updateOne(
      { _id: req.user._id },
      { $set: { pendingTwoFactorSecret: secret } }
    );
    res.json({ secret, otpauthUrl });
  } catch (err) {
    next(err);
  }
});

router.post('/2fa/enable', requireAuth, async (req, res, next) => {
  try {
    const db = await getDb();
    const user = await db.collection(COLLECTIONS.USERS).findOne({ _id: req.user._id });
    if (!user?.pendingTwoFactorSecret || !verifyTotpCode(user.pendingTwoFactorSecret, req.body?.code)) {
      return res.status(400).json({ error: 'Invalid verification code.' });
    }
    const recoveryCodes = generateRecoveryCodes(8);
    await db.collection(COLLECTIONS.USERS).updateOne(
      { _id: user._id },
      {
        $set: {
          twoFactorEnabled: true,
          twoFactorSecret: user.pendingTwoFactorSecret,
          recoveryCodes: recoveryCodes.map((c) => sha256(c)),
        },
        $unset: { pendingTwoFactorSecret: '' },
      }
    );
    await logAudit(db, { actorId: user._id.toString(), actorName: user.username, action: 'auth.2fa_enabled', ip: req.ip });
    res.json({ ok: true, recoveryCodes });
  } catch (err) {
    next(err);
  }
});

router.post('/2fa/disable', requireAuth, async (req, res, next) => {
  try {
    const db = await getDb();
    await db.collection(COLLECTIONS.USERS).updateOne(
      { _id: req.user._id },
      { $set: { twoFactorEnabled: false, twoFactorSecret: '', recoveryCodes: [] } }
    );
    await logAudit(db, { actorId: req.user._id.toString(), actorName: req.user.username, action: 'auth.2fa_disabled', ip: req.ip });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.get('/sessions', requireAuth, async (req, res, next) => {
  try {
    const db = await getDb();
    const sessions = await db
      .collection(COLLECTIONS.SESSIONS)
      .find({ userId: req.user._id.toString() }, { projection: { tokenHash: 0 } })
      .sort({ lastActiveAt: -1 })
      .toArray();
    res.json({
      sessions: sessions.map((s) => ({
        ...s,
        id: s._id.toString(),
        current: req.sessionDoc?._id.toString() === s._id.toString(),
      })),
    });
  } catch (err) {
    next(err);
  }
});

router.delete('/sessions/:id', requireAuth, async (req, res, next) => {
  try {
    const db = await getDb();
    await db.collection(COLLECTIONS.SESSIONS).deleteOne({
      _id: new ObjectId(req.params.id),
      userId: req.user._id.toString(),
    });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// Optional OAuth2 redirect endpoints (Google & Discord)
router.get('/oauth/:provider', (req, res) => {
  const cfg = getConfig();
  const { provider } = req.params;
  const redirectUri = `${cfg.appUrl}/api/auth/oauth/${provider}/callback`;

  if (provider === 'google' && cfg.oauth.googleClientId) {
    const url = `https://accounts.google.com/o/oauth2/v2/auth?client_id=${encodeURIComponent(cfg.oauth.googleClientId)}&redirect_uri=${encodeURIComponent(redirectUri)}&response_type=code&scope=openid%20email%20profile`;
    return res.redirect(url);
  }
  if (provider === 'discord' && cfg.oauth.discordClientId) {
    const url = `https://discord.com/api/oauth2/authorize?client_id=${encodeURIComponent(cfg.oauth.discordClientId)}&redirect_uri=${encodeURIComponent(redirectUri)}&response_type=code&scope=identify%20email`;
    return res.redirect(url);
  }
  res.status(400).json({ error: `OAuth provider "${provider}" is not configured in environment variables.` });
});

router.get('/oauth/:provider/callback', async (req, res, next) => {
  try {
    const cfg = getConfig();
    const { provider } = req.params;
    const { code } = req.query;
    if (!code) return res.redirect('/admin/login?error=oauth_cancelled');

    const redirectUri = `${cfg.appUrl}/api/auth/oauth/${provider}/callback`;
    let email = '';

    if (provider === 'google' && cfg.oauth.googleClientId && cfg.oauth.googleClientSecret) {
      const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          code: String(code),
          client_id: cfg.oauth.googleClientId,
          client_secret: cfg.oauth.googleClientSecret,
          redirect_uri: redirectUri,
          grant_type: 'authorization_code',
        }),
      });
      const tokenData = await tokenRes.json();
      const userRes = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
      });
      const userData = await userRes.json();
      email = userData.email || '';
    } else if (provider === 'discord' && cfg.oauth.discordClientId && cfg.oauth.discordClientSecret) {
      const tokenRes = await fetch('https://discord.com/api/oauth2/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          code: String(code),
          client_id: cfg.oauth.discordClientId,
          client_secret: cfg.oauth.discordClientSecret,
          redirect_uri: redirectUri,
          grant_type: 'authorization_code',
        }),
      });
      const tokenData = await tokenRes.json();
      const userRes = await fetch('https://discord.com/api/users/@me', {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
      });
      const userData = await userRes.json();
      email = userData.email || '';
    }

    if (!email) return res.redirect('/admin/login?error=oauth_failed');

    const db = await getDb();
    const user = await db.collection(COLLECTIONS.USERS).findOne({ email: email.toLowerCase(), status: 'active' });
    if (!user) return res.redirect('/admin/login?error=oauth_no_account');

    const rawToken = randomToken(32);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    await db.collection(COLLECTIONS.SESSIONS).insertOne({
      userId: user._id.toString(),
      tokenHash: sha256(rawToken),
      userAgent: req.headers['user-agent'] || '',
      ip: req.ip,
      createdAt: new Date().toISOString(),
      lastActiveAt: new Date().toISOString(),
      expiresAt,
    });

    res.cookie(SESSION_COOKIE, rawToken, {
      httpOnly: true,
      sameSite: 'lax',
      secure: cfg.nodeEnv === 'production' && cfg.appUrl.startsWith('https://'),
      path: '/',
      expires: expiresAt,
    });
    res.redirect('/admin');
  } catch (err) {
    next(err);
  }
});

export default router;
