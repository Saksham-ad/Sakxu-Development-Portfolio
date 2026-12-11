import { COLLECTIONS } from '../config/constants.js';

/**
 * Ensures all required MongoDB collections, validation rules, and indexes exist.
 * Safe and idempotent to run multiple times.
 */
export async function initializeCollectionsAndIndexes(db) {
  const existing = await db.listCollections({}, { nameOnly: true }).toArray();
  const existingNames = new Set(existing.map((c) => c.name));

  for (const colName of Object.values(COLLECTIONS)) {
    if (!existingNames.has(colName)) {
      await db.createCollection(colName);
    }
  }

  // Apply schema validation on critical collections (moderate level so migrations remain smooth)
  const validators = {
    [COLLECTIONS.USERS]: {
      $jsonSchema: {
        bsonType: 'object',
        required: ['email', 'username', 'passwordHash', 'role', 'createdAt'],
        properties: {
          email: { bsonType: 'string' },
          username: { bsonType: 'string' },
          passwordHash: { bsonType: 'string' },
          role: { bsonType: 'string' },
        },
      },
    },
    [COLLECTIONS.PAGES]: {
      $jsonSchema: {
        bsonType: 'object',
        required: ['slug', 'title', 'status'],
        properties: {
          slug: { bsonType: 'string' },
          title: { bsonType: 'string' },
          status: { enum: ['draft', 'published', 'scheduled'] },
        },
      },
    },
  };

  for (const [colName, validator] of Object.entries(validators)) {
    try {
      await db.command({
        collMod: colName,
        validator,
        validationLevel: 'moderate',
      });
    } catch {
      // Some Atlas/Cosmos-compatible tiers may restrict collMod; indexes still apply
    }
  }

  // Create indexes
  await Promise.all([
    db.collection(COLLECTIONS.USERS).createIndex({ email: 1 }, { unique: true }),
    db.collection(COLLECTIONS.USERS).createIndex({ username: 1 }, { unique: true }),
    db.collection(COLLECTIONS.ROLES).createIndex({ slug: 1 }, { unique: true }),
    db.collection(COLLECTIONS.SESSIONS).createIndex({ tokenHash: 1 }, { unique: true }),
    db.collection(COLLECTIONS.SESSIONS).createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    db.collection(COLLECTIONS.SESSIONS).createIndex({ userId: 1 }),

    db.collection(COLLECTIONS.PAGES).createIndex({ slug: 1 }, { unique: true }),
    db.collection(COLLECTIONS.PAGES).createIndex({ status: 1, enabled: 1 }),
    db.collection(COLLECTIONS.PAGE_REVISIONS).createIndex({ pageId: 1, createdAt: -1 }),

    db.collection(COLLECTIONS.PROJECTS).createIndex({ slug: 1 }, { unique: true }),
    db.collection(COLLECTIONS.PROJECTS).createIndex({ featured: 1, order: 1 }),
    db.collection(COLLECTIONS.PROJECTS).createIndex({ status: 1, category: 1 }),

    db.collection(COLLECTIONS.BLOG_POSTS).createIndex({ slug: 1 }, { unique: true }),
    db.collection(COLLECTIONS.BLOG_POSTS).createIndex({ status: 1, publishedAt: -1 }),
    db.collection(COLLECTIONS.BLOG_POSTS).createIndex({ category: 1, tags: 1 }),

    db.collection(COLLECTIONS.CATEGORIES).createIndex({ slug: 1, type: 1 }, { unique: true }),
    db.collection(COLLECTIONS.MEDIA).createIndex({ folder: 1, createdAt: -1 }),
    db.collection(COLLECTIONS.MEDIA).createIndex({ filename: 1 }),

    db.collection(COLLECTIONS.THEMES).createIndex({ slug: 1 }, { unique: true }),
    db.collection(COLLECTIONS.TEMPLATES).createIndex({ slug: 1 }, { unique: true }),
    db.collection(COLLECTIONS.NAVIGATION).createIndex({ location: 1, order: 1 }),

    db.collection(COLLECTIONS.CONTACT_MESSAGES).createIndex({ status: 1, createdAt: -1 }),
    db.collection(COLLECTIONS.ANALYTICS).createIndex({ date: 1, path: 1 }),
    db.collection(COLLECTIONS.ANALYTICS).createIndex({ createdAt: -1 }),
    db.collection(COLLECTIONS.EMAIL_TEMPLATES).createIndex({ key: 1 }, { unique: true }),
    db.collection(COLLECTIONS.AUDIT_LOGS).createIndex({ createdAt: -1 }),
    db.collection(COLLECTIONS.AUDIT_LOGS).createIndex({ actorId: 1, action: 1 }),
    db.collection(COLLECTIONS.TRANSLATIONS).createIndex({ locale: 1 }, { unique: true }),
    db.collection(COLLECTIONS.COMMENTS).createIndex({ postId: 1, status: 1, createdAt: -1 }),
    db.collection(COLLECTIONS.EMAIL_LOGS).createIndex({ createdAt: -1 }),
  ]);
}
