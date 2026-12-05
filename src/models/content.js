'use strict';
/**
 * Data access for portfolio content (MySQL). All values are bound parameters.
 * Table and column names are interpolated ONLY from config/resources.js.
 */
const { query, tx } = require('../config/db');
const { profileFields } = require('../config/resources');
const { siteSections } = require('../config/sections');
const cloudinary = require('../services/cloudinary');

// ---- helpers ---------------------------------------------------------------
/** `tech` is a JSON column. MySQL returns it parsed; MariaDB returns a string. Always give back an array. */
function withTech(row) {
  if (!row || row.tech === undefined) return row;
  let t = row.tech;
  if (typeof t === 'string') { try { t = JSON.parse(t); } catch { t = []; } }
  let gallery = row.gallery_urls;
  if (typeof gallery === 'string') { try { gallery = JSON.parse(gallery); } catch { gallery = []; } }
  return { ...row, tech: Array.isArray(t) ? t : [], ...(row.gallery_urls !== undefined ? { gallery_urls: Array.isArray(gallery) ? gallery : [] } : {}) };
}

/** Converts form values into DB parameters (tag arrays are stored as JSON text). */
const toParam = (f, v) => (['tags', 'gallery'].includes(f.type) ? JSON.stringify(Array.isArray(v) ? v : []) : v);

// ---- generic CRUD driven by a resource definition ----------------------
const list = async (r) => (await query(`SELECT * FROM ${r.table} ORDER BY sort_order, id`)).rows.map(withTech);
const get = async (r, id) => withTech((await query(`SELECT * FROM ${r.table} WHERE id = ?`, [id])).rows[0]);

function create(r, values) {
  const cols = r.fields.map((f) => f.name);
  const placeholders = cols.map(() => '?').join(', ');
  return tx(async (c) => {
    const next = (await c.query(`SELECT COALESCE(MAX(sort_order), 0) + 1 AS n FROM ${r.table}`)).rows[0].n;
    const res = await c.query(
      `INSERT INTO ${r.table} (${cols.join(', ')}, sort_order) VALUES (${placeholders}, ?)`,
      [...r.fields.map((f) => toParam(f, values[f.name])), Number(next)]
    );
    return res.insertId;
  });
}

async function update(r, id, values) {
  const sets = r.fields.map((f) => `${f.name} = ?`).join(', ');
  const res = await query(`UPDATE ${r.table} SET ${sets} WHERE id = ?`, [...r.fields.map((f) => toParam(f, values[f.name])), id]);
  return res.rowCount === 1;
}

const remove = (r, id) => query(`DELETE FROM ${r.table} WHERE id = ?`, [id]);

/** Move one item up or down: swap places in the list, then renumber 1..n. */
function move(r, id, dir) {
  return tx(async (c) => {
    const ids = (await c.query(`SELECT id FROM ${r.table} ORDER BY sort_order, id`)).rows.map((x) => x.id);
    const i = ids.indexOf(id);
    const j = dir === 'up' ? i - 1 : i + 1;
    if (i === -1 || j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    for (let pos = 0; pos < ids.length; pos++) {
      await c.query(`UPDATE ${r.table} SET sort_order = ? WHERE id = ?`, [pos + 1, ids[pos]]);
    }
  });
}

// ---- profile (single row) ------------------------------------------------
const getProfile = async () => (await query('SELECT * FROM profile WHERE id = 1')).rows[0];

async function saveProfile(values) {
  const cols = profileFields.map((f) => f.name);
  const placeholders = cols.map(() => '?').join(', ');
  const updates = cols.map((c) => `${c} = VALUES(${c})`).join(', ');
  await query(
    `INSERT INTO profile (id, ${cols.join(', ')}) VALUES (1, ${placeholders})
     ON DUPLICATE KEY UPDATE ${updates}`,
    cols.map((c) => values[c])
  );
}

// ---- profile photo ----------------------------------------------------------
// Stored in `profile_photo` (separate table so page queries never read the image bytes).
// If the table does not exist yet (migration not re-run), the site keeps working without a photo.
let warned = false;
function missingTable(err) {
  if (err && err.code === 'ER_NO_SUCH_TABLE') {
    if (!warned) { warned = true; console.warn('profile_photo table not found: re-import database.sql or run "npm run migrate" to enable the photo.'); }
    return true;
  }
  return false;
}

/** Version number for cache-busting the image URL, or null when there is no photo. */
async function getPhotoVersion() {
  try {
    const r = (await query('SELECT updated_at FROM profile_photo WHERE id = 1')).rows[0];
    return r ? new Date(r.updated_at).getTime() : null;
  } catch (err) {
    if (missingTable(err)) return null;
    throw err;
  }
}

async function getPhoto() {
  try {
    return (await query('SELECT mime, data, updated_at FROM profile_photo WHERE id = 1')).rows[0] || null;
  } catch (err) {
    if (missingTable(err)) return null;
    throw err;
  }
}

const savePhoto = (mime, data) =>
  query(
    `INSERT INTO profile_photo (id, mime, data, updated_at) VALUES (1, ?, ?, NOW())
     ON DUPLICATE KEY UPDATE mime = VALUES(mime), data = VALUES(data), updated_at = NOW()`,
    [mime, data]
  );

const deletePhoto = () => query('DELETE FROM profile_photo WHERE id = 1');

async function getSectionVisibility() {
  const rows = (await query('SELECT section_key, enabled FROM site_sections')).rows;
  const values = new Map(rows.map((row) => [row.section_key, Boolean(row.enabled)]));
  return Object.fromEntries(siteSections.map(({ key }) => [key, values.has(key) ? values.get(key) : true]));
}

async function saveSectionVisibility(values) {
  await tx(async (c) => {
    for (const { key } of siteSections) {
      await c.query(
        'INSERT INTO site_sections (section_key, enabled) VALUES (?, ?) ON DUPLICATE KEY UPDATE enabled = VALUES(enabled)',
        [key, values[key] ? 1 : 0]
      );
    }
  });
}

async function getIconWheelVisibility() {
  const rows = (await query('SELECT enabled FROM site_sections WHERE section_key = ?', ['icon-wheel'])).rows;
  return rows.length ? Boolean(rows[0].enabled) : true;
}

const saveIconWheelVisibility = (enabled) =>
  query(
    'INSERT INTO site_sections (section_key, enabled) VALUES (?, ?) ON DUPLICATE KEY UPDATE enabled = VALUES(enabled)',
    ['icon-wheel', enabled ? 1 : 0]
  );

// ---- public site ---------------------------------------------------------
async function getPublicData() {
  const [profile, projects, skills, experience, education, certificates, achievements, socials, reviews, photoVersion, sectionSettings, iconWheelEnabled] = await Promise.all([
    getProfile(),
    query('SELECT * FROM projects ORDER BY sort_order, id'),
    query('SELECT * FROM skills ORDER BY sort_order, id'),
    query('SELECT * FROM experience ORDER BY sort_order, id'),
    query('SELECT * FROM education ORDER BY sort_order, id'),
    query('SELECT * FROM certificates ORDER BY sort_order, id'),
    query('SELECT * FROM achievements ORDER BY sort_order, id'),
    query('SELECT * FROM socials ORDER BY sort_order, id'),
    query('SELECT * FROM reviews WHERE visible = 1 ORDER BY featured DESC, sort_order, id'),
    getPhotoVersion(),
    getSectionVisibility(),
    getIconWheelVisibility(),
  ]);
  const projectRows = projects.rows.map((row) => {
    const project = withTech(row);
    const images = [project.image_url, ...(project.gallery_urls || [])].filter(Boolean);
    return { ...project, cover_url: cloudinary.createProjectCover(images, project.cover_template) };
  });
  const groups = {};
  for (const s of skills.rows) (groups[s.category] ||= []).push(s);
  const techSet = new Set();
  projectRows.forEach((p) => p.tech.forEach((t) => techSet.add(t)));
  const p = profile || { name: 'Your Name', headline: 'Developer', hero_words: '', bio: '', about: '', available: 0 };
  const hasContent = {
    hero: Boolean(p.name && p.headline),
    about: Boolean((p.about || '').trim() || p.location || p.email || p.github || p.linkedin || p.twitter || socials.rows.length),
    projects: projectRows.length > 0,
    skills: skills.rows.length > 0,
    experience: experience.rows.length > 0,
    education: education.rows.length > 0,
    certificates: certificates.rows.length > 0,
    achievements: achievements.rows.length > 0,
    // Keep the enabled reviews section discoverable even before the owner has
    // approved any public testimonials. The view shows an empty-state message.
    reviews: true,
    contact: true,
  };
  const visibleSections = Object.fromEntries(siteSections.map(({ key }) => [key, Boolean(sectionSettings[key] && hasContent[key])]));
  return {
    profile: p,
    projects: projectRows,
    skillGroups: groups,
    experience: experience.rows,
    education: education.rows,
    certificates: certificates.rows,
    achievements: achievements.rows,
    socials: socials.rows,
    reviews: reviews.rows,
    photoVersion,
    techFilters: [...techSet].sort((a, b) => a.localeCompare(b)),
    visibleSections,
    iconWheelEnabled,
  };
}

async function getSectionAdminData() {
  const [settings, profile, projects, skills, experience, education, certificates, achievements, socials, reviews] = await Promise.all([
    getSectionVisibility(), getProfile(),
    query('SELECT COUNT(*) AS total FROM projects'), query('SELECT COUNT(*) AS total FROM skills'),
    query('SELECT COUNT(*) AS total FROM experience'), query('SELECT COUNT(*) AS total FROM education'),
    query('SELECT COUNT(*) AS total FROM certificates'), query('SELECT COUNT(*) AS total FROM achievements'),
    query('SELECT COUNT(*) AS total FROM socials'),
    query('SELECT COUNT(*) AS total FROM reviews'),
  ]);
  const p = profile || {};
  const counts = { projects, skills, experience, education, certificates, achievements, socials, reviews };
  const hasContent = {
    hero: Boolean(p.name && p.headline),
    about: Boolean((p.about || '').trim() || p.location || p.email || p.github || p.linkedin || p.twitter || Number(socials.rows[0].total)),
    contact: true,
  };
  for (const key of ['projects', 'skills', 'experience', 'education', 'certificates', 'achievements', 'reviews']) hasContent[key] = Number(counts[key].rows[0].total) > 0;
  return siteSections.map((section) => ({
    ...section,
    enabled: settings[section.key],
    hasContent: hasContent[section.key],
    count: counts[section.key] ? Number(counts[section.key].rows[0].total) : null,
  }));
}

// ---- messages / dashboard -----------------------------------------------
const addMessage = (name, email, message, ip) =>
  query('INSERT INTO messages (name, email, message, ip) VALUES (?, ?, ?, ?)', [name, email, message, ip]);
const listMessages = async () => (await query('SELECT * FROM messages ORDER BY created_at DESC, id DESC LIMIT 200')).rows;
const markMessageRead = (id) => query('UPDATE messages SET `read` = 1 WHERE id = ?', [id]);
const deleteMessage = (id) => query('DELETE FROM messages WHERE id = ?', [id]);

async function counts() {
  const r = await query(
    `SELECT (SELECT COUNT(*) FROM projects) AS projects,
            (SELECT COUNT(*) FROM skills) AS skills,
            (SELECT COUNT(*) FROM experience) AS experience,
            (SELECT COUNT(*) FROM messages WHERE \`read\` = 0) AS unread`
  );
  return r.rows[0];
}

module.exports = {
  list, get, create, update, remove, move,
  getSectionVisibility, saveSectionVisibility, getSectionAdminData, getIconWheelVisibility, saveIconWheelVisibility,
  getProfile, saveProfile, getPublicData, getPhotoVersion, getPhoto, savePhoto, deletePhoto,
  addMessage, listMessages, markMessageRead, deleteMessage, counts,
};
