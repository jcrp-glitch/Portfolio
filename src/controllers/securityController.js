'use strict';
/**
 * Security panel: authenticator devices, backup codes, active sessions, password.
 * Every sensitive action asks for the current password again (re-authentication).
 */
const bcrypt = require('bcrypt');
const asyncHandler = require('../utils/asyncHandler');
const admin = require('../models/admin');
const totp = require('../services/totp');
const { decrypt, generateBackupCodes, hashBackupCode } = require('../utils/crypto');

const flash = (req, type, msg) => { req.session.flash = { type, msg }; };
const back = (res) => res.redirect('/admin/security');

async function reauth(req) {
  const pw = String(req.body.password || '');
  if (!pw || pw.length > 200) return false;
  return bcrypt.compare(pw, req.admin.password_hash);
}

exports.index = asyncHandler(async (req, res) => {
  const [devices, sessions, backupLeft] = await Promise.all([
    admin.listDevices(req.admin.id),
    admin.listSessions(req.admin.id),
    admin.countBackupCodes(req.admin.id),
  ]);
  res.render('admin/security', {
    title: 'Security', active: 'security', devices: devices.filter((d) => d.verified), sessions, backupLeft, currentSid: req.sessionID,
  });
});

// ---- add / reset authenticator ------------------------------------------
exports.newDevice = asyncHandler(async (req, res) => {
  if (!(await reauth(req))) { flash(req, 'error', 'Wrong password.'); return back(res); }
  const label = String(req.body.label || 'Authenticator').trim().slice(0, 80) || 'Authenticator';
  const id = await admin.addDevice(req.admin.id, label, totp.newSecret());
  req.session.pendingDevice = { id, replaceOthers: req.body.replace === 'on' };
  res.redirect(`/admin/security/devices/${id}/confirm`);
});

async function pendingDevice(req) {
  const pd = req.session.pendingDevice;
  if (!pd || pd.id !== Number(req.params.id)) return null;
  const d = await admin.getDevice(pd.id, req.admin.id);
  return d && !d.verified ? { d, pd } : null;
}

exports.getConfirm = asyncHandler(async (req, res) => {
  const p = await pendingDevice(req);
  if (!p) return back(res);
  const secret = decrypt(p.d.secret_enc);
  res.render('admin/authenticator', {
    title: 'Add authenticator', heading: p.pd.replaceOthers ? 'Reset authenticator' : 'Add authenticator',
    action: `/admin/security/devices/${p.d.id}/confirm`, qr: await totp.qrDataUrl(secret, req.admin.username), secret, error: null,
    extra: p.pd.replaceOthers ? 'After you confirm, all other authenticators will be revoked.' : null,
  });
});

exports.postConfirm = asyncHandler(async (req, res) => {
  const p = await pendingDevice(req);
  if (!p) return back(res);
  const secret = decrypt(p.d.secret_enc);
  const step = totp.verify(secret, String(req.body.code || '').trim());
  if (step === null) {
    return res.status(400).render('admin/authenticator', {
      title: 'Add authenticator', heading: 'Add authenticator', action: `/admin/security/devices/${p.d.id}/confirm`,
      qr: await totp.qrDataUrl(secret, req.admin.username), secret, error: 'That code is not correct. Try again.', extra: null,
    });
  }
  await admin.markDeviceVerified(p.d.id, step);
  if (p.pd.replaceOthers) await admin.revokeOtherDevices(p.d.id, req.admin.id);
  delete req.session.pendingDevice;
  flash(req, 'success', p.pd.replaceOthers ? 'Authenticator reset. Older devices were revoked.' : 'New authenticator connected.');
  back(res);
});

exports.revokeDevice = asyncHandler(async (req, res) => {
  if (!(await reauth(req))) { flash(req, 'error', 'Wrong password.'); return back(res); }
  const active = await admin.activeDevices(req.admin.id);
  if (active.length <= 1) {
    flash(req, 'error', 'You cannot revoke your only authenticator. Add a new one first.');
    return back(res);
  }
  await admin.revokeDevice(Number(req.params.id), req.admin.id);
  flash(req, 'success', 'Authenticator revoked.');
  back(res);
});

// ---- backup codes --------------------------------------------------------
exports.regenerateCodes = asyncHandler(async (req, res) => {
  if (!(await reauth(req))) { flash(req, 'error', 'Wrong password.'); return back(res); }
  const codes = generateBackupCodes(10);
  await admin.replaceBackupCodes(req.admin.id, codes.map(hashBackupCode)); // old codes stop working
  res.render('admin/backup-codes', { title: 'New backup codes', codes, next: '/admin/security', nextLabel: 'Back to security' });
});

// ---- sessions -------------------------------------------------------------
exports.revokeSession = asyncHandler(async (req, res) => {
  const row = await admin.getSessionRow(Number(req.params.id), req.admin.id);
  if (row) {
    await admin.deleteSessionBySid(row.sid);
    if (row.sid === req.sessionID) return res.redirect('/admin/login');
    flash(req, 'success', 'Session signed out.');
  }
  back(res);
});

// ---- password ---------------------------------------------------------------
exports.changePassword = asyncHandler(async (req, res) => {
  if (!(await reauth(req))) { flash(req, 'error', 'Current password is wrong.'); return back(res); }
  const { new_password = '', confirm = '' } = req.body;
  if (new_password.length < 12 || new_password.length > 72) { flash(req, 'error', 'New password must be 12-72 characters.'); return back(res); }
  if (new_password !== confirm) { flash(req, 'error', 'New passwords do not match.'); return back(res); }
  await admin.updatePassword(req.admin.id, await bcrypt.hash(new_password, 12));
  flash(req, 'success', 'Password updated.');
  back(res);
});
