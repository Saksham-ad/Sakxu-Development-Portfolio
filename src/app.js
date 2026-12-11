import express from 'express';
import path from 'node:path';
import { getConfig } from './config/env.js';
import { securityHeaders, parseCookies } from './middleware/security.js';
import { ensureCsrfToken, verifyCsrf } from './middleware/csrf.js';
import { attachUser } from './middleware/auth.js';
import { redirectIfNotInstalled } from './middleware/setupGuard.js';
import { errorHandler } from './middleware/errorHandler.js';
import setupRouter from './routes/setup.js';
import authRouter from './routes/auth.js';
import adminRouter from './routes/admin.js';
import publicApiRouter from './routes/publicApi.js';
import pagesRouter from './routes/pages.js';
import { renderAdminHtml, renderAdminLoginHtml } from './templates/adminShell.js';

export function createApp() {
  const app = express();
  const cfg = getConfig();

  app.set('trust proxy', 1);
  app.use(securityHeaders);
  app.use(parseCookies);
  app.use(express.json({ limit: '15mb' }));
  app.use(express.urlencoded({ extended: true, limit: '15mb' }));
  app.use(ensureCsrfToken);

  // Static public assets
  app.use('/css', express.static(path.resolve(process.cwd(), 'public/css'), { maxAge: '1d' }));
  app.use('/js', express.static(path.resolve(process.cwd(), 'public/js'), { maxAge: '1d' }));
  app.use('/assets', express.static(path.resolve(process.cwd(), 'public/assets'), { maxAge: '1d' }));
  app.use('/uploads', express.static(cfg.localUploadDir, { maxAge: '7d' }));

  // Health endpoint for Render, Railway, Docker, Load Balancers
  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  // Redirect to /setup if not installed yet
  app.use(redirectIfNotInstalled);
  app.use(attachUser);

  // CSRF protection on all state-changing /api routes
  app.use('/api', verifyCsrf);

  // API routes
  app.use('/api/setup', setupRouter);
  app.use('/api/auth', authRouter);
  app.use('/api/admin', adminRouter);
  app.use('/api/public', publicApiRouter);

  // Admin Login & Dashboard SPA
  app.get('/admin/login', (req, res) => {
    if (req.user) return res.redirect('/admin');
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(renderAdminLoginHtml());
  });

  app.get('/admin', (req, res) => {
    if (!req.user) return res.redirect('/admin/login');
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(renderAdminHtml(req.user));
  });

  // SSR Public Pages
  app.use('/', pagesRouter);

  app.use(errorHandler);
  return app;
}
