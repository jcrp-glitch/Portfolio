'use strict';
const multer = require('multer');
const { sniffImage } = require('../utils/image');
const { safeEqual } = require('../utils/crypto');

const parser = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 8, fields: 30, parts: 40 },
}).any();

module.exports = function contentUpload(req, res, next) {
  parser(req, res, (err) => {
    if (err) {
      const message = err.code === 'LIMIT_FILE_SIZE' ? 'Each image must be 5 MB or smaller.' : 'Upload failed. Choose JPEG, PNG or WebP images.';
      return res.status(400).render('error', { title: 'Upload failed', code: 400, message });
    }
    const sent = req.body && req.body._csrf;
    if (!sent || !safeEqual(sent, req.session.csrfToken || '')) {
      const csrfError = new Error('Invalid or missing CSRF token');
      csrfError.status = 403;
      return next(csrfError);
    }
    for (const file of req.files || []) {
      file.mime = sniffImage(file.buffer);
      if (!file.mime) return res.status(400).render('error', { title: 'Invalid image', code: 400, message: 'Only real JPEG, PNG or WebP images are allowed.' });
    }
    next();
  });
};
