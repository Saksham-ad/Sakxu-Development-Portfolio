import { isInstalled } from '../db/connection.js';

export async function requireNotInstalled(req, res, next) {
  const installed = await isInstalled();
  if (installed) {
    if (req.path.startsWith('/api/')) {
      return res.status(403).json({ error: 'Setup wizard is permanently locked after installation.' });
    }
    return res.redirect('/admin');
  }
  next();
}

export async function redirectIfNotInstalled(req, res, next) {
  if (
    req.path.startsWith('/setup') ||
    req.path.startsWith('/api/setup') ||
    req.path.startsWith('/api/health') ||
    req.path.startsWith('/css/') ||
    req.path.startsWith('/js/') ||
    req.path.startsWith('/assets/')
  ) {
    return next();
  }
  const installed = await isInstalled();
  if (!installed) {
    if (req.path.startsWith('/api/')) {
      return res.status(503).json({ error: 'Application is not installed yet. Complete setup at /setup.' });
    }
    return res.redirect('/setup');
  }
  next();
}
