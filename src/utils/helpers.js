'use strict';
const crypto = require('node:crypto');

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const slugify = (text) => String(text).toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 170) || 'item';

const list = (text, sep = ',') => String(text || '').split(sep).map((s) => s.trim()).filter(Boolean);

function monthLabel(value) {
  const m = /^(\d{4})-(\d{2})$/.exec(value || '');
  return m ? `${MONTHS[Number(m[2]) - 1]} ${m[1]}` : '';
}

function parseImages(value) {
  try {
    const parsed = JSON.parse(value || '[]');
    return Array.isArray(parsed) ? parsed.filter((u) => typeof u === 'string') : [];
  } catch {
    return [];
  }
}

/** Only http(s), mailto and tel links are ever stored or rendered. */
function safeUrl(value) {
  const text = String(value || '').trim();
  return /^(https?:\/\/|mailto:|tel:)[^\s<>"']+$/i.test(text) ? text : '';
}

function dateTime(ms) {
  const d = new Date(Number(ms));
  return Number.isNaN(d.getTime()) ? '' : d.toISOString().slice(0, 16).replace('T', ' ') + ' UTC';
}

const sha256 = (value) => crypto.createHash('sha256').update(value).digest('hex');
const hmac = (value, key) => crypto.createHmac('sha256', key).update(value).digest('hex');
const randomToken = (bytes = 32) => crypto.randomBytes(bytes).toString('hex');

function safeEqual(a, b) {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

function describeAgent(ua = '') {
  const browser = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox'
    : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Unknown browser';
  const device = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android'
    : /Windows/.test(ua) ? 'Windows' : /Mac OS X/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : 'Unknown device';
  return { browser, device };
}

/** Wraps async handlers so rejected promises reach the error handler. */
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

module.exports = { dateTime, slugify, list, monthLabel, parseImages, safeUrl, sha256, hmac, randomToken, safeEqual, describeAgent, wrap };
