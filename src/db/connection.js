import { MongoClient } from 'mongodb';
import { getConfig } from '../config/env.js';
import { COLLECTIONS } from '../config/constants.js';

// Reuse connection across serverless invocations
const globalCache = globalThis;
if (!globalCache.__sakxuMongo) {
  globalCache.__sakxuMongo = { client: null, db: null, uri: null, dbName: null };
}

export async function connectToDatabase(overrideUri = null, overrideDbName = null) {
  const cfg = getConfig();
  const uri = overrideUri || cfg.mongodbUri;
  const dbName = overrideDbName || cfg.mongodbDbName || 'sakxu_portfolio';

  if (!uri) {
    throw new Error('MongoDB URI is not configured.');
  }

  const cached = globalCache.__sakxuMongo;
  if (cached.client && cached.db && cached.uri === uri && cached.dbName === dbName) {
    return { client: cached.client, db: cached.db };
  }

  if (cached.client) {
    try {
      await cached.client.close();
    } catch {
      // Ignore close error
    }
  }

  const client = new MongoClient(uri, {
    maxPoolSize: 10,
    minPoolSize: 0,
    serverSelectionTimeoutMS: 6000,
    connectTimeoutMS: 6000,
  });

  await client.connect();
  const db = client.db(dbName);
  await db.command({ ping: 1 });

  cached.client = client;
  cached.db = db;
  cached.uri = uri;
  cached.dbName = dbName;

  return { client, db };
}

export async function getDb() {
  const { db } = await connectToDatabase();
  return db;
}

export async function testDatabaseConnection(uri, dbName) {
  const testClient = new MongoClient(uri, {
    maxPoolSize: 2,
    serverSelectionTimeoutMS: 5000,
    connectTimeoutMS: 5000,
  });
  try {
    await testClient.connect();
    const db = testClient.db(dbName || 'sakxu_portfolio');
    const ping = await db.command({ ping: 1 });
    return { ok: ping.ok === 1, dbName: db.databaseName };
  } finally {
    await testClient.close().catch(() => {});
  }
}

export async function isInstalled() {
  const cfg = getConfig();
  if (!cfg.mongodbUri) return false;
  try {
    const db = await getDb();
    const settings = await db.collection(COLLECTIONS.WEBSITE_SETTINGS).findOne({ _id: 'global' });
    return Boolean(settings && settings.installed === true);
  } catch {
    return false;
  }
}
