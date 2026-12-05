'use strict';
/**
 * All /admin routes. Everything below `router.use(requireAuth)` needs a session
 * that passed BOTH the password step and the TOTP/backup-code step.
 */
const router = require('express').Router();
const { resources } = require('../config/resources');
const { requireAuth } = require('../middleware/auth');
const { loginLimiter, totpLimiter, sensitiveLimiter } = require('../middleware/security');
const { loginRules, setupRules } = require('../utils/validators');
const auth = require('../controllers/authController');
const sec = require('../controllers/securityController');
const photoUpload = require('../middleware/upload');
const contentUpload = require('../middleware/contentUpload');
const content = require('../controllers/contentController');

// Defaults so templates never hit undefined variables; the admin area is never cached.
router.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  res.locals.nav = false;
  res.locals.active = '';
  res.locals.errors = {};
  res.locals.values = {};
  res.locals.cloudinaryConfigured = false;
  res.locals.cloudinaryError = '';
  next();
});

// ---- public auth pages ----
router.get('/setup', auth.getSetup);
router.post('/setup', loginLimiter, setupRules, auth.postSetup);
router.get('/setup/authenticator', auth.getSetupAuthenticator);
router.post('/setup/authenticator', totpLimiter, auth.postSetupAuthenticator);
router.get('/login', auth.getLogin);
router.post('/login', loginLimiter, loginRules, auth.postLogin);
router.get('/verify', auth.getVerify);
router.post('/verify', totpLimiter, auth.postVerify);

// ---- everything below requires a fully authenticated session ----
router.use(requireAuth);
router.post('/logout', auth.logout);
router.get('/', content.dashboard);
router.post('/sections', content.saveSectionVisibility);
router.post('/icon-wheel', content.saveIconWheelVisibility);

router.get('/profile', content.getProfile);
router.post('/profile', content.profileValidate, content.saveProfile);

// The photo is sent as multipart by fetch(); the CSRF token travels in the X-CSRF-Token header.
router.post('/profile/photo', sensitiveLimiter, photoUpload, content.uploadPhoto);
router.post('/profile/photo/delete', content.deletePhoto);

router.get('/messages', content.messages);
router.get('/cloudinary/status', content.cloudinaryStatus);
router.post('/messages/:id(\\d+)/read', content.messageRead);
router.post('/messages/:id(\\d+)/delete', content.messageDelete);

router.get('/security', sec.index);
router.post('/security/devices', sensitiveLimiter, sec.newDevice);
router.get('/security/devices/:id(\\d+)/confirm', sec.getConfirm);
router.post('/security/devices/:id(\\d+)/confirm', totpLimiter, sec.postConfirm);
router.post('/security/devices/:id(\\d+)/revoke', sensitiveLimiter, sec.revokeDevice);
router.post('/security/backup-codes', sensitiveLimiter, sec.regenerateCodes);
router.post('/security/sessions/:id(\\d+)/revoke', sensitiveLimiter, sec.revokeSession);
router.post('/security/password', sensitiveLimiter, sec.changePassword);

// Resource names are looked up in a fixed whitelist; anything else is a 404.
router.param('resource', (req, res, next, name) => {
  if (!Object.prototype.hasOwnProperty.call(resources, name)) return next(Object.assign(new Error('Not found'), { status: 404 }));
  req.resource = resources[name];
  next();
});

router.get('/:resource', content.list);
router.get('/:resource/new', content.newForm);
router.post('/:resource', contentUpload, content.resourceValidate, content.create);
router.get('/:resource/:id(\\d+)/edit', content.editForm);
router.post('/:resource/:id(\\d+)', contentUpload, content.resourceValidate, content.update);
router.post('/:resource/:id(\\d+)/delete', content.remove);
router.post('/:resource/:id(\\d+)/move', content.move);

module.exports = router;
