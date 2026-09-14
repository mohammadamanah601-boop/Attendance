const { Pool } = require('pg');
const config = require('../src/config');

// Railway's public Postgres proxy (used when private networking between
// services isn't reachable) is TLS-only but presents a cert that isn't
// chained to a public root CA, so the default `rejectUnauthorized: true`
// would fail the handshake. The internal `*.railway.internal` connection
// stays plaintext, so only opt into SSL for a non-internal host.
const useSsl = config.databaseUrl.includes('railway.internal') === false;

const pool = new Pool({
  connectionString: config.databaseUrl,
  ssl: useSsl ? { rejectUnauthorized: false } : false,
});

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
