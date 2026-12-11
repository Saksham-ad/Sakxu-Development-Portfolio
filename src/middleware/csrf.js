import { getConfig } from '../config/env.js';
import { hmacSign, hmacVerify, randomToken } from '../services/crypto.js';

const CSRF_COOKIE = 'sakxu_csrf';

export function ensureCsrfToken(req, res, next) {
  const cfg = getConfig();
  let token = req.cookies?.[CSRF_COOKIE];
  if (!token || !isValidSignedCsrf(token, cfg.csrfSecret)) {
    const raw = randomToken(24);
    const sig = hmacSign(raw, cfg.csrfSecret);
    token = `${raw}.${sig}`;
    res.cookie(CSRF_COOKIE, token, {
      httpOnly: false, // Readable by admin/public JS to send in x-csrf-token header
      sameSite: 'lax',
      secure: cfg.nodeEnv === 'production' && cfg.appUrl.startsWith('https://'),
      path: '/',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
  }
  req.csrfToken = token;
  next();
}

function isValidSignedCsrf(token, secret) {
  const parts = String(token).split('.');
  if (parts.length !== 2) return false;
  return hmacVerify(parts[0], parts[1], secret);
}

export function verifyCsrf(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const cfg = getConfig();
  const cookieToken = req.cookies?.[CSRF_COOKIE];
  const headerToken = req.headers['x-csrf-token'] || req.body?._csrf;

  if (!cookieToken || !headerToken || cookieToken !== headerToken || !isValidSignedCsrf(cookieToken, cfg.csrfSecret)) {
    return res.status(403).json({ error: 'Invalid or missing CSRF token.' });
  }
  next();
}
