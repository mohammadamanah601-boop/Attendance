const { Pool } = require('pg');
const config = require('../src/config');

const pool = new Pool({ connectionString: config.databaseUrl });

// A dead connection is worse than a crashed process — fail loudly so the
// process manager (pm2/systemd/docker) can restart into a clean state.
pool.on('error', (err) => {
  console.error('Unexpected PostgreSQL client error', err);
  process.exit(1);
});

module.exports = {
  query: (text, params) => pool.query(text, params),
  pool,
};
