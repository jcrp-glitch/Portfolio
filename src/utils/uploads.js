'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const EXTENSIONS = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };
function saveImage(file) {
  const ext = EXTENSIONS[file.mime];
  if (!ext) throw new Error('Unsupported image type');
  const dir = path.join(__dirname, '..', '..', 'public', 'uploads');
  fs.mkdirSync(dir, { recursive: true });
  const name = `${crypto.randomUUID()}${ext}`;
  fs.writeFileSync(path.join(dir, name), file.buffer, { flag: 'wx' });
  return `/static/uploads/${name}`;
}

module.exports = { saveImage };
