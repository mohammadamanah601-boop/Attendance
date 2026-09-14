// Applies db/schema.sql to the database at DATABASE_URL.
// Usage: npm run db:migrate
const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');
require('dotenv').config();

if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL is not set. Copy .env.example to .env and fill it in.');
  process.exit(1);
}

// See db/pool.js for why this is conditional: Railway's public Postgres
// proxy requires SSL with an unverifiable cert, while the internal
// hostname and a local/Docker Postgres both stay plaintext.
const dbHost = new URL(process.env.DATABASE_URL).hostname;
const useSsl = !dbHost.endsWith('railway.internal') && dbHost !== 'localhost' && dbHost !== '127.0.0.1';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: useSsl ? { rejectUnauthorized: false } : false,
});

(async () => {
  const schemaPath = path.join(__dirname, '..', 'db', 'schema.sql');
  const sql = fs.readFileSync(schemaPath, 'utf8');

  try {
    await pool.query(sql);
    console.log('Database schema applied successfully.');
  } catch (err) {
    console.error('Migration failed:', err.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
})();
