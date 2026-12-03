'use strict';
/**
 * Loads and validates environment variables.
 * The app refuses to start if a security-critical value is missing or weak.
 */
const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');

// Always read the .env that sits in the project folder, whatever folder `npm` was started from.
const ENV_PATH = path.join(__dirname, '..', '..', '.env');

/**
 * Reads .env tolerantly. Windows editors and PowerShell (`echo ... > .env`) sometimes save the
 * file as UTF-16 or with a BOM, which the plain loader cannot parse.
 */
function loadEnvFile(file) {
  if (!fs.existsSync(file)) return false;
  let buf = fs.readFileSync(file);
  let text;
  if (buf[0] === 0xff && buf[1] === 0xfe) text = buf.toString('utf16le').replace(/^﻿/, '');
  else if (buf[0] === 0xfe && buf[1] === 0xff) text = buf.swap16().toString('utf16le').replace(/^﻿/, '');
  else text = buf.toString('utf8').replace(/^﻿/, '');
  const parsed = dotenv.parse(text);
  for (const [k, v] of Object.entries(parsed)) if (process.env[k] === undefined) process.env[k] = v;
  return Object.keys(parsed).length > 0;
}

const envFileLoaded = loadEnvFile(ENV_PATH);

const required = ['DATABASE_URL', 'SESSION_SECRET', 'TOTP_ENC_KEY', 'SETUP_TOKEN'];
const missing = required.filter((k) => !process.env[k]);
if (missing.length) {
  let hint;
  if (!fs.existsSync(ENV_PATH)) {
    hint = `No ".env" file was found at:\n  ${ENV_PATH}\n`;
    if (fs.existsSync(ENV_PATH + '.txt')) hint += 'But ".env.txt" exists: Notepad added ".txt". Rename it to exactly ".env" (PowerShell: Rename-Item .env.txt .env).\n';
    else hint += 'Create it by copying ".env.example" to ".env" (PowerShell: copy .env.example .env), then fill in the values.\n';
  } else if (!envFileLoaded) {
    hint = `The file ${ENV_PATH} exists but is empty or has no KEY=value lines.\n`;
  } else {
    hint = `The .env file at ${ENV_PATH} was read, but these values are empty or missing. Check for typos and that each line is KEY=value.\n`;
  }
  console.error(`Missing environment variables: ${missing.join(', ')}\n${hint}Generate secrets with "npm run gen-keys" and copy them into .env`);
  process.exit(1);
}
if (!/^[0-9a-fA-F]{64}$/.test(process.env.TOTP_ENC_KEY)) {
  console.error('TOTP_ENC_KEY must be exactly 64 hex characters (run "npm run gen-keys").');
  process.exit(1);
}
if (process.env.SESSION_SECRET.length < 32) {
  console.error('SESSION_SECRET must be at least 32 characters.');
  process.exit(1);
}
if (process.env.SETUP_TOKEN.length < 16) {
  console.error('SETUP_TOKEN must be at least 16 characters.');
  process.exit(1);
}

const isProd = process.env.NODE_ENV === 'production';

module.exports = {
  isProd,
  PORT: Number(process.env.PORT) || 3000,
  DATABASE_URL: process.env.DATABASE_URL,
  DB_SSL: process.env.DB_SSL === 'true',
  SESSION_SECRET: process.env.SESSION_SECRET,
  TOTP_ENC_KEY: process.env.TOTP_ENC_KEY,
  SETUP_TOKEN: process.env.SETUP_TOKEN,
  TRUST_PROXY: process.env.TRUST_PROXY === 'true',
  TOTP_ISSUER: process.env.TOTP_ISSUER || 'Portfolio Admin',
  SMTP_HOST: process.env.SMTP_HOST || '',
  SMTP_PORT: Number(process.env.SMTP_PORT) || 587,
  SMTP_SECURE: process.env.SMTP_SECURE === 'true',
  SMTP_USER: process.env.SMTP_USER || '',
  SMTP_PASS: process.env.SMTP_PASS || '',
  SMTP_FROM: process.env.SMTP_FROM || process.env.SMTP_USER || '',
  CLOUDINARY_URL: process.env.CLOUDINARY_URL || '',
  CLOUDINARY_CLOUD_NAME: process.env.CLOUDINARY_CLOUD_NAME || '',
  CLOUDINARY_API_KEY: process.env.CLOUDINARY_API_KEY || '',
  CLOUDINARY_API_SECRET: process.env.CLOUDINARY_API_SECRET || '',
};
