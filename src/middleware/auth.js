'use strict';
const adminModel = require('../models/admin');

/** Protects every dashboard route. Requires a fully verified (password + TOTP) session. */
async function requireAuth(req, res, next) {
  try {
    if (!req.session.adminId) return res.redirect('/admin/login');
    const admin = await adminModel.findById(req.session.adminId);
    if (!admin) {
      return req.session.destroy(() => res.redirect('/admin/login'));
    }
    adminModel.touchSession(req.sessionID).catch(() => {});
    res.locals.nav = true;
    res.locals.adminName = admin.username;
    req.admin = admin;
    next();
  } catch (err) {
    next(err);
  }
}

module.exports = { requireAuth };
