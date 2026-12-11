import dotenv from 'dotenv';
import fs from 'node:fs';
import path from 'node:path';

dotenv.config();

const RUNTIME_CONFIG_PATH = path.resolve(process.cwd(), '.sakxu-runtime.json');

/**
 * Reads persisted runtime configuration (written during Setup Wizard for non-serverless hosts).
 * Never exposes secrets to public routes.
 */
export function loadRuntimeConfig() {
  try {
    if (fs.existsSync(RUNTIME_CONFIG_PATH)) {
      const raw = fs.readFileSync(RUNTIME_CONFIG_PATH, 'utf8');
      return JSON.parse(raw);
    }
  } catch {
    // Ignore malformed or unreadable runtime file
  }
  return {};
}

export function saveRuntimeConfig(partial) {
  const current = loadRuntimeConfig();
  const next = { ...current, ...partial, updatedAt: new Date().toISOString() };
  fs.writeFileSync(RUNTIME_CONFIG_PATH, JSON.stringify(next, null, 2), { mode: 0o600 });
  return next;
}

export function isServerlessEnvironment() {
  return Boolean(
    process.env.VERCEL ||
      process.env.AWS_LAMBDA_FUNCTION_NAME ||
      process.env.CF_PAGES ||
      process.env.CLOUDFLARE_WORKERS
  );
}

export function getConfig() {
  const runtime = loadRuntimeConfig();
  return {
    nodeEnv: process.env.NODE_ENV || 'development',
    port: Number(process.env.PORT || 3000),
    appUrl: (process.env.APP_URL || runtime.appUrl || 'http://localhost:3000').replace(/\/+$/, ''),
    sessionSecret: process.env.SESSION_SECRET || runtime.sessionSecret || 'dev-session-secret-change-in-production',
    csrfSecret: process.env.CSRF_SECRET || runtime.csrfSecret || 'dev-csrf-secret-change-in-production',
    setupSecret: process.env.SETUP_SECRET || runtime.setupSecret || '',
    mongodbUri: process.env.MONGODB_URI || runtime.mongodbUri || '',
    mongodbDbName: process.env.MONGODB_DB_NAME || runtime.mongodbDbName || 'sakxu_portfolio',
    redisUrl: process.env.REDIS_URL || '',
    storageProvider: process.env.STORAGE_PROVIDER || runtime.storageProvider || 'local',
    localUploadDir: path.resolve(process.cwd(), process.env.LOCAL_UPLOAD_DIR || './uploads'),
    cloudinary: {
      cloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
      apiKey: process.env.CLOUDINARY_API_KEY || '',
      apiSecret: process.env.CLOUDINARY_API_SECRET || '',
    },
    s3: {
      endpoint: process.env.S3_ENDPOINT || '',
      region: process.env.S3_REGION || 'auto',
      bucket: process.env.S3_BUCKET || '',
      accessKeyId: process.env.S3_ACCESS_KEY_ID || '',
      secretAccessKey: process.env.S3_SECRET_ACCESS_KEY || '',
      publicUrl: process.env.S3_PUBLIC_URL || '',
    },
    oauth: {
      googleClientId: process.env.GOOGLE_CLIENT_ID || '',
      googleClientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
      discordClientId: process.env.DISCORD_CLIENT_ID || '',
      discordClientSecret: process.env.DISCORD_CLIENT_SECRET || '',
    },
    smtp: {
      host: process.env.SMTP_HOST || '',
      port: Number(process.env.SMTP_PORT || 587),
      secure: process.env.SMTP_SECURE === 'true',
      user: process.env.SMTP_USER || '',
      pass: process.env.SMTP_PASS || '',
      from: process.env.SMTP_FROM || 'Sakxu Portfolio <noreply@example.com>',
    },
  };
}
