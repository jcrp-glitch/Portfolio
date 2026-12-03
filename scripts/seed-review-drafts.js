'use strict';
// Adds editable starter reviews only when the reviews table has no rows.
const { pool, query } = require('../src/config/db');

(async () => {
  const count = Number((await query('SELECT COUNT(*) AS c FROM reviews')).rows[0].c);
  if (count === 0) {
    const drafts = [
      ['Sample review 1 — replace me', 'Add client company', 'Add client position', 5, 'DRAFT ONLY: Replace with the client’s exact feedback and get permission before publishing.', 'Web development', 1],
      ['Sample review 2 — replace me', 'Add client company', 'Add client position', 5, 'DRAFT ONLY: Add a real client comment about the project, then confirm you may share it publicly.', 'UI / UX', 2],
      ['Sample review 3 — replace me', 'Add client company', 'Add client position', 5, 'DRAFT ONLY: Replace this starter text with approved feedback before making the review visible.', 'Consulting', 3],
    ];
    for (const [client, company, position, rating, content, tag, order] of drafts) {
      await query(
        'INSERT INTO reviews (client_name, company, position, rating, content, project_tag, featured, visible, sort_order) VALUES (?, ?, ?, ?, ?, ?, 0, 0, ?)',
        [client, company, position, rating, content, tag, order]
      );
    }
    console.log('Added three hidden review drafts.');
  } else {
    console.log('Reviews already exist; left them unchanged.');
  }
  await pool.end();
})().catch(async (err) => {
  console.error('Could not add review drafts:', err.message);
  await pool.end();
  process.exitCode = 1;
});
