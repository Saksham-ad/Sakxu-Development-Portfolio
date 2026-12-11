import nodemailer from 'nodemailer';
import { getConfig } from '../config/env.js';
import { COLLECTIONS } from '../config/constants.js';
import { decryptSecret } from './crypto.js';
import { escapeHtml } from './markdown.js';

export async function getSmtpConfig(db) {
  const envCfg = getConfig();
  let dbSmtp = null;
  if (db) {
    const settings = await db.collection(COLLECTIONS.WEBSITE_SETTINGS).findOne({ _id: 'global' });
    dbSmtp = settings?.smtp || null;
  }

  const host = dbSmtp?.host || envCfg.smtp.host;
  const port = Number(dbSmtp?.port || envCfg.smtp.port || 587);
  const secure = dbSmtp?.secure !== undefined ? Boolean(dbSmtp.secure) : envCfg.smtp.secure;
  const user = dbSmtp?.user || envCfg.smtp.user;
  const pass = dbSmtp?.passEncrypted
    ? decryptSecret(dbSmtp.passEncrypted, envCfg.sessionSecret)
    : envCfg.smtp.pass;
  const from = dbSmtp?.from || envCfg.smtp.from;

  return { host, port, secure, user, pass, from };
}

export function interpolateTemplate(str, variables = {}) {
  return String(str || '').replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, key) => {
    return variables[key] !== undefined ? escapeHtml(String(variables[key])) : '';
  });
}

export async function sendTestEmail(smtpConfig, to) {
  if (!smtpConfig.host || !smtpConfig.user) {
    throw new Error('SMTP host and user are required.');
  }
  const transporter = nodemailer.createTransport({
    host: smtpConfig.host,
    port: Number(smtpConfig.port || 587),
    secure: Boolean(smtpConfig.secure),
    auth: { user: smtpConfig.user, pass: smtpConfig.pass },
  });
  await transporter.verify();
  const info = await transporter.sendMail({
    from: smtpConfig.from || smtpConfig.user,
    to,
    subject: 'Sakxu Portfolio CMS — SMTP Test Email',
    html: '<h2>SMTP Configuration Verified</h2><p>Your email delivery settings are working properly.</p>',
  });
  return { messageId: info.messageId };
}

export async function sendTemplateEmail(db, { templateKey, to, variables = {} }) {
  const smtp = await getSmtpConfig(db);
  const template = await db.collection(COLLECTIONS.EMAIL_TEMPLATES).findOne({ key: templateKey });
  const settings = await db.collection(COLLECTIONS.WEBSITE_SETTINGS).findOne({ _id: 'global' });

  const mergedVars = {
    siteName: settings?.siteName || 'Sakxu Portfolio',
    siteUrl: settings?.siteUrl || getConfig().appUrl,
    ...variables,
  };

  const subject = template ? interpolateTemplate(template.subject, mergedVars) : `Notification from ${mergedVars.siteName}`;
  const html = template ? interpolateTemplate(template.html, mergedVars) : `<p>${escapeHtml(JSON.stringify(variables))}</p>`;

  const logEntry = {
    templateKey,
    to,
    subject,
    status: 'skipped',
    error: '',
    createdAt: new Date().toISOString(),
  };

  if (!smtp.host || !smtp.user || !smtp.pass) {
    logEntry.status = 'skipped';
    logEntry.error = 'SMTP not configured';
    await db.collection(COLLECTIONS.EMAIL_LOGS).insertOne(logEntry);
    return { sent: false, reason: 'SMTP not configured' };
  }

  try {
    const transporter = nodemailer.createTransport({
      host: smtp.host,
      port: smtp.port,
      secure: smtp.secure,
      auth: { user: smtp.user, pass: smtp.pass },
    });
    const info = await transporter.sendMail({
      from: smtp.from || smtp.user,
      to,
      subject,
      html,
    });
    logEntry.status = 'sent';
    logEntry.messageId = info.messageId;
    await db.collection(COLLECTIONS.EMAIL_LOGS).insertOne(logEntry);
    return { sent: true, messageId: info.messageId };
  } catch (err) {
    logEntry.status = 'failed';
    logEntry.error = err.message;
    await db.collection(COLLECTIONS.EMAIL_LOGS).insertOne(logEntry);
    return { sent: false, error: err.message };
  }
}
