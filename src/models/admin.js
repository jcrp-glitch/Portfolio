'use strict';
/** Data access for admin accounts, authenticator devices, backup codes and sessions (MySQL). */
const { query, tx } = require('../config/db');
const { encrypt } = require('../utils/crypto');

// ---- accounts -----------------------------------------------------------
const findById = async (id) => (await query('SELECT id, username, password_hash FROM admins WHERE id = ?', [id])).rows[0];
const findByUsername = async (u) => (await query('SELECT id, username, password_hash FROM admins WHERE username = ?', [u])).rows[0];

/** Setup is allowed only while no admin has a verified authenticator. */
async function setupAllowed() {
  const r = await query('SELECT 1 FROM totp_devices WHERE verified = 1 AND revoked_at IS NULL LIMIT 1');
  return r.rowCount === 0;
}

/** Replaces any half-finished setup with a fresh admin + unverified device. */
function createAdminWithDevice(username, passwordHash, secretBase32) {
  return tx(async (c) => {
    await c.query('DELETE FROM admins');
    const a = await c.query('INSERT INTO admins (username, password_hash) VALUES (?, ?)', [username, passwordHash]);
    const d = await c.query('INSERT INTO totp_devices (admin_id, label, secret_enc) VALUES (?, ?, ?)', [
      a.insertId, 'Microsoft Authenticator', encrypt(secretBase32),
    ]);
    return { adminId: a.insertId, deviceId: d.insertId };
  });
}

const updatePassword = (id, hash) => query('UPDATE admins SET password_hash = ? WHERE id = ?', [hash, id]);

// ---- authenticator devices ---------------------------------------------
const listDevices = async (adminId) =>
  (await query('SELECT id, label, verified, created_at, last_used_at, revoked_at FROM totp_devices WHERE admin_id = ? ORDER BY created_at, id', [adminId])).rows;

const activeDevices = async (adminId) =>
  (await query('SELECT * FROM totp_devices WHERE admin_id = ? AND verified = 1 AND revoked_at IS NULL', [adminId])).rows;

const getDevice = async (id, adminId) =>
  (await query('SELECT * FROM totp_devices WHERE id = ? AND admin_id = ?', [id, adminId])).rows[0];

const addDevice = async (adminId, label, secretBase32) =>
  (await query('INSERT INTO totp_devices (admin_id, label, secret_enc) VALUES (?, ?, ?)', [adminId, label, encrypt(secretBase32)])).insertId;

const markDeviceVerified = (id, step) =>
  query('UPDATE totp_devices SET verified = 1, last_step = ?, last_used_at = NOW() WHERE id = ?', [step, id]);

const revokeDevice = (id, adminId) =>
  query('UPDATE totp_devices SET revoked_at = NOW() WHERE id = ? AND admin_id = ? AND revoked_at IS NULL', [id, adminId]);

const revokeOtherDevices = (keepId, adminId) =>
  query('UPDATE totp_devices SET revoked_at = NOW() WHERE admin_id = ? AND id <> ? AND revoked_at IS NULL', [adminId, keepId]);

/** Atomically accept a time-step only if it is newer than the last one used (blocks replay). */
async function claimStep(deviceId, step) {
  const r = await query(
    'UPDATE totp_devices SET last_step = ?, last_used_at = NOW() WHERE id = ? AND (last_step IS NULL OR last_step < ?)',
    [step, deviceId, step]
  );
  return r.rowCount === 1;
}

// ---- backup codes -------------------------------------------------------
function replaceBackupCodes(adminId, hashes) {
  return tx(async (c) => {
    await c.query('DELETE FROM backup_codes WHERE admin_id = ?', [adminId]);
    for (const h of hashes) await c.query('INSERT INTO backup_codes (admin_id, code_hash) VALUES (?, ?)', [adminId, h]);
  });
}

/** Marks a backup code as used. Returns true only the first time it is presented. */
async function consumeBackupCode(adminId, hash) {
  const r = await query('UPDATE backup_codes SET used_at = NOW() WHERE admin_id = ? AND code_hash = ? AND used_at IS NULL', [adminId, hash]);
  return r.rowCount === 1;
}

const countBackupCodes = async (adminId) =>
  Number((await query('SELECT COUNT(*) AS c FROM backup_codes WHERE admin_id = ? AND used_at IS NULL', [adminId])).rows[0].c);

// ---- sessions -----------------------------------------------------------
// admin_sessions holds the display info (IP, browser); the real session data is in `sessions`.
const recordSession = (sid, adminId, ip, ua) =>
  query(
    `INSERT INTO admin_sessions (sid, admin_id, ip, user_agent) VALUES (?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE last_seen_at = NOW()`,
    [sid, adminId, ip, (ua || '').slice(0, 300)]
  );

const touchSession = (sid) =>
  query('UPDATE admin_sessions SET last_seen_at = NOW() WHERE sid = ? AND last_seen_at < NOW() - INTERVAL 1 MINUTE', [sid]);

async function listSessions(adminId) {
  // Forget rows whose real session has expired or been removed.
  await query('DELETE FROM admin_sessions WHERE sid NOT IN (SELECT session_id FROM sessions WHERE expires > UNIX_TIMESTAMP())');
  return (await query('SELECT id, sid, ip, user_agent, created_at, last_seen_at FROM admin_sessions WHERE admin_id = ? ORDER BY last_seen_at DESC', [adminId])).rows;
}

const getSessionRow = async (id, adminId) =>
  (await query('SELECT id, sid FROM admin_sessions WHERE id = ? AND admin_id = ?', [id, adminId])).rows[0];

async function deleteSessionBySid(sid) {
  await query('DELETE FROM sessions WHERE session_id = ?', [sid]);
  await query('DELETE FROM admin_sessions WHERE sid = ?', [sid]);
}

module.exports = {
  findById, findByUsername, setupAllowed, createAdminWithDevice, updatePassword,
  listDevices, activeDevices, getDevice, addDevice, markDeviceVerified, revokeDevice, revokeOtherDevices, claimStep,
  replaceBackupCodes, consumeBackupCode, countBackupCodes,
  recordSession, touchSession, listSessions, getSessionRow, deleteSessionBySid,
};
