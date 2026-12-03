'use strict';
/**
 * Multipart upload handling for the profile photo (kept in memory, then stored in MySQL).
 * Limits: one file, 2 MB. The real file type is verified later by utils/image.js.
 * Replies with JSON because the admin page uploads with fetch().
 */
const multer = require('multer');
const { safeEqual } = require('../utils/crypto');

const MAX_BYTES = 2 * 1024 * 1024;

const single = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_BYTES, files: 1, fields: 5, parts: 6 },
}).single('photo');

module.exports = function photoUpload(req, res, next) {
  single(req, res, (err) => {
    if (!err) {
      if (req.csrfDeferred && (!req.body || !safeEqual(req.body._csrf || '', req.session.csrfToken || ''))) {
        const csrfError = new Error('Invalid or missing CSRF token');
        csrfError.status = 403;
        return next(csrfError);
      }
      return next();
    }
    const message = err.code === 'LIMIT_FILE_SIZE' ? 'That image is too large (maximum 2 MB).' : 'Upload failed. Please choose a JPEG, PNG or WebP image.';
    res.status(400).json({ ok: false, error: message });
  });
};

module.exports.MAX_BYTES = MAX_BYTES;
