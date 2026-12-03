'use strict';
/**
 * Authentication flow
 *   First run : /admin/setup  -> create account -> scan QR in Microsoft Authenticator
 *               -> confirm 6-digit code -> receive one-time backup codes
 *   Login     : /admin/login (password) -> /admin/verify (TOTP or backup code)
 */
const bcrypt = require('bcrypt');
const asyncHandler = require('../utils/asyncHandler');
const env = require('../config/env');
const admin = require('../models/admin');
const totp = require('../services/totp');
const { decrypt, encrypt, generateBackupCodes, normaliseBackupCode, hashBackupCode, safeEqual } = require('../utils/crypto');
const { errorMap } = require('../utils/validators');

const BCRYPT_COST = 12;
// Used so a wrong username takes as long as a wrong password (prevents user enumeration by timing).
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', BCRYPT_COST);
const PENDING_MS = 5 * 60 * 1000;
const MAX_CODE_FAILS = 5;

const flash = (req, type, msg) => { req.session.flash = { type, msg }; };

// ---------------------------------------------------------------- setup
exports.getSetup = asyncHandler(async (req, res) => {
  if (!(await admin.setupAllowed())) return res.redirect('/admin/login');
  res.render('admin/setup', { title: 'First-time setup', errors: {}, values: {} });
});

exports.postSetup = asyncHandler(async (req, res) => {
  if (!(await admin.setupAllowed())) return res.redirect('/admin/login');
  const errors = errorMap(req);
  const { username = '', password = '', setup_token = '' } = req.body;
  if (!Object.keys(errors).length && !safeEqual(setup_token, env.SETUP_TOKEN)) errors.setup_token = 'Setup token is incorrect';
  if (Object.keys(errors).length) {
    return res.status(400).render('admin/setup', { title: 'First-time setup', errors, values: { username } });
  }
  const secret = totp.newSecret();
  const hash = await bcrypt.hash(password, BCRYPT_COST);
  const { adminId, deviceId } = await admin.createAdminWithDevice(username, hash, secret);
  req.session.setup = { adminId, deviceId, at: Date.now() };
  res.redirect('/admin/setup/authenticator');
});

async function setupContext(req) {
  const s = req.session.setup;
  if (!s || Date.now() - s.at > 30 * 60 * 1000) return null;
  const device = await admin.getDevice(s.deviceId, s.adminId);
  const owner = await admin.findById(s.adminId);
  if (!device || device.verified || !owner) return null;
  return { device, owner };
}

exports.getSetupAuthenticator = asyncHandler(async (req, res) => {
  const ctx = await setupContext(req);
  if (!ctx) return res.redirect('/admin/setup');
  const secret = decrypt(ctx.device.secret_enc);
  res.render('admin/authenticator', {
    title: 'Connect Microsoft Authenticator',
    heading: 'Connect Microsoft Authenticator',
    action: '/admin/setup/authenticator',
    qr: await totp.qrDataUrl(secret, ctx.owner.username),
    secret, error: null, extra: null,
  });
});

exports.postSetupAuthenticator = asyncHandler(async (req, res) => {
  const ctx = await setupContext(req);
  if (!ctx) return res.redirect('/admin/setup');
  const secret = decrypt(ctx.device.secret_enc);
  const step = totp.verify(secret, String(req.body.code || '').trim());
  if (step === null) {
    return res.status(400).render('admin/authenticator', {
      title: 'Connect Microsoft Authenticator', heading: 'Connect Microsoft Authenticator',
      action: '/admin/setup/authenticator', qr: await totp.qrDataUrl(secret, ctx.owner.username),
      secret, error: 'That code is not correct. Check your phone clock and try again.', extra: null,
    });
  }
  await admin.markDeviceVerified(ctx.device.id, step);
  const codes = generateBackupCodes(10);
  await admin.replaceBackupCodes(ctx.owner.id, codes.map(hashBackupCode));
  delete req.session.setup;
  // Shown once, directly in this response. Never stored in plain text.
  res.render('admin/backup-codes', { title: 'Save your backup codes', codes, next: '/admin/login', nextLabel: 'Continue to login' });
});

// ---------------------------------------------------------------- login step 1
exports.getLogin = asyncHandler(async (req, res) => {
  if (req.session.adminId) return res.redirect('/admin');
  if (await admin.setupAllowed()) return res.redirect('/admin/setup');
  res.render('admin/login', { title: 'Sign in', error: null });
});

exports.postLogin = asyncHandler(async (req, res) => {
  const user = Object.keys(errorMap(req)).length ? null : await admin.findByUsername(req.body.username);
  const ok = await bcrypt.compare(String(req.body.password || ''), user ? user.password_hash : DUMMY_HASH);
  if (!user || !ok) {
    return res.status(401).render('admin/login', { title: 'Sign in', error: 'Invalid credentials' });
  }
  req.session.pending = { adminId: user.id, at: Date.now(), fails: 0 };
  res.redirect('/admin/verify');
});

// ---------------------------------------------------------------- login step 2
exports.getVerify = (req, res) => {
  const p = req.session.pending;
  if (!p || Date.now() - p.at > PENDING_MS) return res.redirect('/admin/login');
  res.render('admin/verify', { title: 'Two-step verification', error: null });
};

exports.postVerify = asyncHandler(async (req, res) => {
  const p = req.session.pending;
  if (!p || Date.now() - p.at > PENDING_MS) {
    delete req.session.pending;
    return res.redirect('/admin/login');
  }
  const input = String(req.body.code || '').trim();
  let ok = false;

  if (/^\d{6}$/.test(input)) {
    for (const d of await admin.activeDevices(p.adminId)) {
      const step = totp.verify(decrypt(d.secret_enc), input);
      if (step !== null && (await admin.claimStep(d.id, step))) { ok = true; break; }
    }
    // Both authenticator and recovery codes are six digits. Try the one-time
    // recovery code only when no enrolled authenticator accepted this code.
    if (!ok) ok = await admin.consumeBackupCode(p.adminId, hashBackupCode(input));
  } else if (normaliseBackupCode(input)) {
    ok = await admin.consumeBackupCode(p.adminId, hashBackupCode(input));
  }

  if (!ok) {
    p.fails += 1;
    if (p.fails >= MAX_CODE_FAILS) {
      delete req.session.pending;
      flash(req, 'error', 'Too many wrong codes. Please sign in again.');
      return res.redirect('/admin/login');
    }
    return res.status(401).render('admin/verify', { title: 'Two-step verification', error: 'Invalid code' });
  }

  // Success: new session id (prevents session fixation) and a fresh CSRF token.
  const adminId = p.adminId;
  req.session.regenerate((err) => {
    if (err) throw err;
    req.session.adminId = adminId;
    req.session.save(async (saveErr) => {
      if (saveErr) return res.redirect('/admin/login');
      await admin.recordSession(req.sessionID, adminId, req.ip, req.get('user-agent'));
      res.redirect('/admin');
    });
  });
});

exports.logout = asyncHandler(async (req, res) => {
  const sid = req.sessionID;
  await admin.deleteSessionBySid(sid);
  req.session.destroy(() => {
    res.clearCookie(env.isProd ? '__Host-sid' : 'sid');
    res.redirect('/admin/login');
  });
});

exports._internals = { BCRYPT_COST, encrypt };
