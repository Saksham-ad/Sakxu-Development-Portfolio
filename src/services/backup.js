import { COLLECTIONS } from '../config/constants.js';
import { sha256 } from './crypto.js';

const BACKUP_COLLECTIONS_BY_TYPE = {
  full: [
    COLLECTIONS.PAGES,
    COLLECTIONS.PAGE_REVISIONS,
    COLLECTIONS.PROJECTS,
    COLLECTIONS.BLOG_POSTS,
    COLLECTIONS.CATEGORIES,
    COLLECTIONS.MEDIA,
    COLLECTIONS.THEMES,
    COLLECTIONS.TEMPLATES,
    COLLECTIONS.NAVIGATION,
    COLLECTIONS.EMAIL_TEMPLATES,
    COLLECTIONS.WEBSITE_SETTINGS,
    COLLECTIONS.TRANSLATIONS,
    COLLECTIONS.ROLES,
  ],
  config: [COLLECTIONS.WEBSITE_SETTINGS, COLLECTIONS.NAVIGATION, COLLECTIONS.EMAIL_TEMPLATES],
  themes: [COLLECTIONS.THEMES],
  templates: [COLLECTIONS.TEMPLATES],
  media: [COLLECTIONS.MEDIA],
};

export async function createBackupPayload(db, { type = 'full', createdBy = 'system' } = {}) {
  const cols = BACKUP_COLLECTIONS_BY_TYPE[type] || BACKUP_COLLECTIONS_BY_TYPE.full;
  const data = {};
  let totalDocuments = 0;

  for (const colName of cols) {
    const docs = await db.collection(colName).find({}).toArray();
    // Never export encrypted SMTP passwords or sensitive secrets in plaintext
    if (colName === COLLECTIONS.WEBSITE_SETTINGS) {
      data[colName] = docs.map((d) => {
        const clone = { ...d };
        if (clone.smtp && clone.smtp.passEncrypted) {
          clone.smtp = { ...clone.smtp, passEncrypted: '[REDACTED]' };
        }
        return clone;
      });
    } else {
      data[colName] = docs;
    }
    totalDocuments += docs.length;
  }

  const payload = {
    schemaVersion: 1,
    type,
    createdAt: new Date().toISOString(),
    createdBy,
    totalDocuments,
    collections: data,
  };
  payload.checksum = sha256(JSON.stringify(payload.collections));

  await db.collection(COLLECTIONS.BACKUPS).insertOne({
    type,
    totalDocuments,
    checksum: payload.checksum,
    createdBy,
    createdAt: payload.createdAt,
    sizeBytes: Buffer.byteLength(JSON.stringify(payload)),
  });

  return payload;
}

export function validateBackupPayload(payload) {
  if (!payload || typeof payload !== 'object') {
    return { valid: false, error: 'Backup payload must be a JSON object.' };
  }
  if (payload.schemaVersion !== 1 || !payload.collections || typeof payload.collections !== 'object') {
    return { valid: false, error: 'Unsupported backup schema or missing collections.' };
  }
  const computed = sha256(JSON.stringify(payload.collections));
  if (payload.checksum && payload.checksum !== computed) {
    return { valid: false, error: 'Backup checksum mismatch. File may be corrupted or tampered with.' };
  }
  return { valid: true };
}

export async function restoreBackupPayload(db, payload) {
  const check = validateBackupPayload(payload);
  if (!check.valid) throw new Error(check.error);

  const restoredCounts = {};
  for (const [colName, docs] of Object.entries(payload.collections)) {
    if (!Object.values(COLLECTIONS).includes(colName) || !Array.isArray(docs)) continue;
    await db.collection(colName).deleteMany({});
    if (docs.length > 0) {
      await db.collection(colName).insertMany(docs);
    }
    restoredCounts[colName] = docs.length;
  }
  return restoredCounts;
}
