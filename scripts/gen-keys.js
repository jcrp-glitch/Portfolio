'use strict';
// Prints fresh secrets. Copy them into your .env file.
const crypto = require('crypto');
console.log(`SESSION_SECRET=${crypto.randomBytes(48).toString('base64url')}`);
console.log(`TOTP_ENC_KEY=${crypto.randomBytes(32).toString('hex')}`);
console.log(`SETUP_TOKEN=${crypto.randomBytes(18).toString('base64url')}`);
