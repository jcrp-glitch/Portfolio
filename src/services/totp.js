'use strict';
/**
 * TOTP helpers. Defaults (SHA-1, 6 digits, 30 second step) are what
 * Microsoft Authenticator, Google Authenticator and Authy all expect.
 */
const speakeasy = require('speakeasy');
const QRCode = require('qrcode');
const env = require('../config/env');

function newSecret() {
  return speakeasy.generateSecret({ length: 20 }).base32;
}

function otpauthUrl(secretBase32, accountName) {
  const issuer = encodeURIComponent(env.TOTP_ISSUER);
  const account = encodeURIComponent(accountName);
  return `otpauth://totp/${issuer}:${account}?secret=${secretBase32}&issuer=${issuer}&algorithm=SHA1&digits=6&period=30`;
}

function qrDataUrl(secretBase32, accountName) {
  return QRCode.toDataURL(otpauthUrl(secretBase32, accountName), { margin: 1, width: 240 });
}

/**
 * Returns the matched 30s time-step number, or null when the code is wrong.
 * The caller stores the step so the same code can never be used twice.
 * window:1 allows one step of clock drift either side.
 */
function verify(secretBase32, token) {
  if (!/^\d{6}$/.test(String(token))) return null;
  const result = speakeasy.totp.verifyDelta({ secret: secretBase32, encoding: 'base32', token: String(token), window: 1 });
  if (!result) return null;
  return Math.floor(Date.now() / 30000) + result.delta;
}

module.exports = { newSecret, otpauthUrl, qrDataUrl, verify };
