import { COLLECTIONS } from '../config/constants.js';
import { initializeCollectionsAndIndexes } from './collections.js';

const MIGRATIONS = [
  {
    version: 1,
    name: 'initial_collections_and_indexes',
    up: async (db) => {
      await initializeCollectionsAndIndexes(db);
    },
  },
];

export async function runMigrations(db) {
  const settingsCol = db.collection(COLLECTIONS.WEBSITE_SETTINGS);
  const meta = (await settingsCol.findOne({ _id: 'migrations' })) || { _id: 'migrations', applied: [] };
  const appliedSet = new Set(meta.applied || []);

  for (const m of MIGRATIONS) {
    if (!appliedSet.has(m.version)) {
      await m.up(db);
      appliedSet.add(m.version);
      await settingsCol.updateOne(
        { _id: 'migrations' },
        {
          $set: {
            applied: Array.from(appliedSet),
            lastMigratedAt: new Date().toISOString(),
          },
        },
        { upsert: true }
      );
    }
  }
}
