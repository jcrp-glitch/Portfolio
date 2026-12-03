'use strict';
// Inserts starter content so the public site is not empty. Only fills empty tables.
const { pool, query } = require('../src/config/db');

const count = async (t) => Number((await query(`SELECT COUNT(*) AS c FROM ${t}`)).rows[0].c);

(async () => {
  await query(
    `INSERT IGNORE INTO profile (id, name, headline, hero_words, bio, about, location, email, github, available)
     VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
    [
      'Alex Rivera',
      'Full-Stack Developer',
      'clean interfaces,secure backends,fast products',
      'I design and build fast, secure and beautiful web applications.',
      'I am a full-stack developer who cares about the small details.\n\nI enjoy turning complex problems into simple, reliable products, from the database all the way to the pixels on screen.',
      'Cebu City, PH',
      'hello@example.com',
      'https://github.com',
    ]
  );

  if ((await count('projects')) === 0) {
    const projects = [
      ['Realtime Dashboard', 'Live analytics with WebSockets and charts.', 'A live metrics dashboard that streams events and updates charts in real time.\n\nBuilt for speed and clarity.', ['Node.js', 'MySQL', 'WebSockets'], 'https://example.com', 'https://github.com', 1, 1],
      ['Secure Notes', 'End-to-end encrypted note taking app.', 'Notes are encrypted in the browser before they ever reach the server.', ['TypeScript', 'Express', 'Crypto'], null, 'https://github.com', 0, 2],
      ['Design System', 'Accessible component library with tokens.', 'A small, themeable component library with dark and light modes.', ['CSS', 'JavaScript', 'Accessibility'], 'https://example.com', null, 0, 3],
    ];
    for (const [title, summary, description, tech, live, repo, featured, order] of projects) {
      await query(
        'INSERT INTO projects (title, summary, description, tech, live_url, repo_url, featured, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        [title, summary, description, JSON.stringify(tech), live, repo, featured, order]
      );
    }
  }

  if ((await count('skills')) === 0) {
    const skills = [
      ['JavaScript', 'Frontend', 92], ['CSS & Animation', 'Frontend', 90], ['Accessibility', 'Frontend', 80],
      ['Node.js', 'Backend', 90], ['MySQL', 'Backend', 85], ['REST & Auth', 'Backend', 88],
      ['Docker', 'Tools', 75], ['Git', 'Tools', 92],
    ];
    for (const [i, [name, cat, level]] of skills.entries()) {
      await query('INSERT INTO skills (name, category, level, sort_order) VALUES (?, ?, ?, ?)', [name, cat, level, i + 1]);
    }
  }

  if ((await count('experience')) === 0) {
    const jobs = [
      ['Senior Full-Stack Developer', 'Northwind Labs', 'Remote', 'Jan 2023', '', 'Led the rebuild of the customer platform.\nImproved page speed by 60% and added two-factor login.', 1],
      ['Full-Stack Developer', 'Brightside Studio', 'Cebu City', 'Jun 2020', 'Dec 2022', 'Shipped 15+ client websites and internal tools.', 2],
    ];
    for (const j of jobs) {
      await query('INSERT INTO experience (role, company, location, start_date, end_date, description, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?)', j);
    }
  }

  if ((await count('reviews')) === 0) {
    const drafts = [
      ['Sample review 1 — replace me', 'Add client company', 'Add client position', 5, 'DRAFT ONLY: Replace with the client’s exact feedback and get permission before publishing.', 'Web development', 1],
      ['Sample review 2 — replace me', 'Add client company', 'Add client position', 5, 'DRAFT ONLY: Add a real client comment about the project, then confirm you may share it publicly.', 'UI / UX', 2],
      ['Sample review 3 — replace me', 'Add client company', 'Add client position', 5, 'DRAFT ONLY: Replace this starter text with approved feedback before making the review visible.', 'Consulting', 3],
    ];
    for (const [client, company, position, rating, body, tag, order] of drafts) {
      await query(
        'INSERT INTO reviews (client_name, company, position, rating, content, project_tag, featured, visible, sort_order) VALUES (?, ?, ?, ?, ?, ?, 0, 0, ?)',
        [client, company, position, rating, body, tag, order]
      );
    }
  }

  console.log('Seed complete.');
  await pool.end();
})().catch((err) => {
  console.error('Seed failed:', err.message);
  process.exit(1);
});
