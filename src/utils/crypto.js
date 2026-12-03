'use strict';
/**
 * Cryptographic helpers:
 *  - AES-256-GCM encryption for TOTP secrets stored in the database
 *  - Generation and keyed hashing of one-time backup codes
 */
const crypto = require('crypto');
const env = require('../config/env');

const KEY = Buffer.from(env.TOTP_ENC_KEY, 'hex');

/** Encrypt text. Output format: iv.tag.ciphertext (all base64). */
function encrypt(plain) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', KEY, iv);
  const enc = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [iv, tag, enc].map((b) => b.toString('base64')).join('.');
}

function decrypt(payload) {
  const [iv, tag, enc] = payload.split('.').map((p) => Buffer.from(p, 'base64'));
  const decipher = crypto.createDecipheriv('aes-256-gcm', KEY, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(enc), decipher.final()]).toString('utf8');
}

/** Backup codes look like A1B2-C3D4-E5F6 (48 bits of randomness each). */
function generateBackupCodes(count = 10) {
  return Array.from({ length: count }, () => {
    const hex = crypto.randomBytes(6).toString('hex').toUpperCase();
    return `${hex.slice(0, 4)}-${hex.slice(4, 8)}-${hex.slice(8, 12)}`;
  });
}

/** Normalise user input (case, dashes, spaces). Returns null if it is not a valid code shape. */
function normaliseBackupCode(input) {
  const clean = String(input || '').replace(/[\s-]/g, '').toUpperCase();
  return /^[0-9A-F]{12}$/.test(clean) ? clean : null;
}

/** HMAC-SHA256 with the server key. Codes are random, so a fast keyed hash is safe. */
function hashBackupCode(code) {
  return crypto.createHmac('sha256', KEY).update(normaliseBackupCode(code) || '').digest('hex');
}

function safeEqual(a, b) {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

module.exports = { encrypt, decrypt, generateBackupCodes, normaliseBackupCode, hashBackupCode, safeEqual };
