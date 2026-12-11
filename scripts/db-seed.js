import { connectToDatabase } from '../src/db/connection.js';
import { runMigrations } from '../src/db/migrations.js';
import { seedInitialData } from '../src/db/seed.js';

async function main() {
  const { client, db } = await connectToDatabase();
  await runMigrations(db);
  await seedInitialData(db);
  console.log('Database seeded with default themes, templates, pages, and sample content.');
  await client.close();
}

main().catch((err) => {
  console.error('db:seed failed:', err);
  process.exit(1);
});
