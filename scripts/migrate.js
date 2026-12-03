'use strict';
// Creates all tables from schema.sql
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const { connectionConfig, pool } = require('../src/config/db');

(async () => {
  const sql = fs.readFileSync(path.join(__dirname, '..', 'schema.sql'), 'utf8');
  // A dedicated connection with multipleStatements runs the whole file at once.
  const conn = await mysql.createConnection(connectionConfig({ multipleStatements: true }));
  await conn.query(sql);
  await conn.query(`CREATE TABLE IF NOT EXISTS site_sections (
    section_key VARCHAR(32) NOT NULL PRIMARY KEY,
    enabled TINYINT(1) NOT NULL DEFAULT 1
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
  await conn.query(`CREATE TABLE IF NOT EXISTS reviews (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY, client_name VARCHAR(100) NOT NULL,
    company VARCHAR(120) NOT NULL DEFAULT '', position VARCHAR(120) NOT NULL DEFAULT '',
    photo_url VARCHAR(500) NULL, logo_url VARCHAR(500) NULL, rating TINYINT UNSIGNED NOT NULL DEFAULT 5,
    content TEXT NOT NULL, project_tag VARCHAR(80) NOT NULL DEFAULT '', featured TINYINT(1) NOT NULL DEFAULT 0,
    visible TINYINT(1) NOT NULL DEFAULT 1, sort_order INT NOT NULL DEFAULT 0,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT reviews_rating_range CHECK (rating BETWEEN 1 AND 5)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
  // Additive upgrades for databases created before these editable settings/fields existed.
  const upgrades = [
    ['profile', 'contact_recipient', "VARCHAR(160) NOT NULL DEFAULT 'pinesjohnclarencer@gmail.com'"],
    ['profile', 'contact_subject', "VARCHAR(180) NOT NULL DEFAULT 'New portfolio message from {{name}}'"],
    ['profile', 'contact_intro', "VARCHAR(1000) NOT NULL DEFAULT 'You received a new message through your portfolio contact form.'"],
    ['projects', 'video_url', 'VARCHAR(500) NULL'],
    ['projects', 'gallery_urls', 'JSON NULL'],
    ['projects', 'cover_template', "VARCHAR(20) NOT NULL DEFAULT 'editorial'"],
  ];
  for (const [table, column, definition] of upgrades) {
    const [found] = await conn.execute(
      'SELECT 1 FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = ? AND column_name = ?',
      [table, column]
    );
    if (!found.length) await conn.query(`ALTER TABLE \`${table}\` ADD COLUMN \`${column}\` ${definition}`);
  }
  await conn.end();
  console.log('Database schema is ready.');
  await pool.end();
})().catch((err) => {
  console.error('Migration failed:', err.message);
  process.exit(1);
});
