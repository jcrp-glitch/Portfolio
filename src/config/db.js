'use strict';
/**
 * MySQL connection pool (mysql2).
 *
 * Every query in this project uses prepared statements with `?` placeholders,
 * so user input is never concatenated into SQL. (Identifiers such as table and
 * column names come only from config/resources.js, never from request data.)
 *
 * To keep the models simple, query() returns the same shape for every
 * statement: { rows, rowCount, insertId }.
 */
const mysql = require('mysql2/promise');
const env = require('./env');

/** Turns DATABASE_URL (mysql://user:pass@host:3306/dbname) into mysql2 options. */
function connectionConfig(extra = {}) {
  const u = new URL(env.DATABASE_URL);
  if (!/^mysql/.test(u.protocol)) {
    console.error('DATABASE_URL must start with mysql://  (example: mysql://user:password@localhost:3306/portfolio)');
    process.exit(1);
  }
  return {
    host: u.hostname,
    port: Number(u.port) || 3306,
    user: decodeURIComponent(u.username),
    password: decodeURIComponent(u.password),
    database: decodeURIComponent(u.pathname.slice(1)),
    charset: 'utf8mb4',
    timezone: 'Z', // Dates are read and written as UTC
    // Many hosts need TLS. Tighten this to your provider's CA in production.
    ssl: env.DB_SSL ? { rejectUnauthorized: false } : undefined,
    ...extra,
  };
}

const pool = mysql.createPool(connectionConfig({ waitForConnections: true, connectionLimit: 10 }));

// Make NOW() / CURRENT_TIMESTAMP return UTC on every connection.
pool.pool.on('connection', (conn) => conn.query("SET time_zone = '+00:00'"));

/** Booleans become 1/0 and undefined becomes NULL (prepared statements need plain values). */
const clean = (params = []) => params.map((p) => (p === undefined ? null : typeof p === 'boolean' ? (p ? 1 : 0) : p));

async function run(conn, sql, params) {
  const [res] = await conn.execute(sql, clean(params));
  if (Array.isArray(res)) return { rows: res, rowCount: res.length, insertId: 0 };
  return { rows: [], rowCount: res.affectedRows, insertId: res.insertId };
}

const query = (sql, params) => run(pool, sql, params);

/** Run several statements atomically. `fn` receives an object with the same query() helper. */
async function tx(fn) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const result = await fn({ query: (sql, params) => run(conn, sql, params) });
    await conn.commit();
    return result;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

module.exports = { pool, query, tx, connectionConfig };
