import { connectToDatabase } from '../src/db/connection.js';
import { runMigrations } from '../src/db/migrations.js';

async function main() {
  const { client, db } = await connectToDatabase();
  await runMigrations(db);
  console.log('Database collections and indexes initialized successfully.');
  await client.close();
}

main().catch((err) => {
  console.error('db:init failed:', err);
  process.exit(1);
});
