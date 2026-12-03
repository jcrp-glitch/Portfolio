'use strict';
/**
 * CSRF protection (synchronizer token kept in the server-side session)
 * and rate limiters for sensitive routes.
 *
 * `csurf` is deprecated, so this small implementation is used instead:
 * every state-changing request must send the session's token either in a
 * hidden `_csrf` form field or in the `X-CSRF-Token` header.
 */
const crypto = require('crypto');
const rateLimit = require('express-rate-limit');
const { safeEqual } = require('../utils/crypto');

function csrf(req, res, next) {
  if (!req.session.csrfToken) req.session.csrfToken = crypto.randomBytes(32).toString('hex');
  res.locals.csrfToken = req.session.csrfToken;

  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();

  // Multipart form fields are parsed by the route's multer middleware later.
  // The content-upload middleware validates this deferred token after parsing.
  if (req.is('multipart/form-data')) {
    const headerToken = req.get('x-csrf-token') || '';
    if (headerToken && safeEqual(headerToken, req.session.csrfToken)) return next();
    req.csrfDeferred = true;
    return next();
  }

  const sent = (req.body && req.body._csrf) || req.get('x-csrf-token') || '';
  if (!sent || !safeEqual(sent, req.session.csrfToken)) {
    // Setup is the first write a new admin makes. If the browser has an old
    // session cookie or stale setup tab, renew the token and return a fresh
    // form instead of trapping the user on the generic 403 page.
    if (req.method === 'POST' && req.path === '/admin/setup') {
      req.session.csrfToken = crypto.randomBytes(32).toString('hex');
      req.session.flash = { type: 'error', msg: 'Your setup form expired. Please review the form and submit it again.' };
      return req.session.save((saveErr) => {
        if (saveErr) return next(saveErr);
        res.redirect(303, '/admin/setup');
      });
    }
    const err = new Error('Invalid or missing CSRF token');
    err.status = 403;
    return next(err);
  }
  next();
}

const limiter = (opts) =>
  rateLimit({
    standardHeaders: true,
    legacyHeaders: false,
    message: 'Too many requests. Please try again later.',
    ...opts,
  });

module.exports = {
  csrf,
  globalLimiter: limiter({ windowMs: 15 * 60 * 1000, limit: 400 }),
  loginLimiter: limiter({ windowMs: 15 * 60 * 1000, limit: 10 }),
  // Only failed attempts count towards the TOTP limit
  totpLimiter: limiter({ windowMs: 15 * 60 * 1000, limit: 8, skipSuccessfulRequests: true }),
  sensitiveLimiter: limiter({ windowMs: 15 * 60 * 1000, limit: 30 }),
  contactLimiter: limiter({ windowMs: 60 * 60 * 1000, limit: 5, message: { ok: false, error: 'Too many messages. Try again later.' } }),
};
