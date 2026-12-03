'use strict';
/**
 * Builds express-validator chains from the field definitions in config/resources.js,
 * plus shared validators for auth and contact forms.
 *
 * Input is validated and sanitised here; output is escaped by EJS (<%= %>),
 * so stored data stays raw and is safe at the point of display (XSS defence).
 */
const { body, matchedData, validationResult } = require('express-validator');

function chainFor(f) {
  const msg = (text) => `${f.label}: ${text}`;
  switch (f.type) {
    case 'checkbox':
      return body(f.name).toBoolean();
    case 'number':
    case 'rating':
      return body(f.name)
        .isInt({ min: f.min ?? 0, max: f.max ?? 100 })
        .withMessage(msg(`must be a whole number between ${f.min ?? 0} and ${f.max ?? 100}`))
        .toInt();
    case 'url':
      { let c = body(f.name);
      if (!f.required) c = c.optional({ values: 'falsy' });
      return c
        .trim()
        .isLength({ max: 500 })
        .withMessage(msg('is too long'))
        .isURL({ protocols: ['http', 'https'], require_protocol: true })
        .withMessage(msg('must be a full http(s) URL')); }
    case 'image':
      return body(f.name).optional({ values: 'falsy' }).trim().isLength({ max: 500 }).withMessage(msg('is too long')).bail().custom((value) => {
        if (!value || value.startsWith('/static/uploads/')) return true;
        try { return new URL(value).protocol === 'https:'; } catch { return false; }
      }).withMessage(msg('must be an HTTPS image URL or an uploaded image'));
    case 'email':
      { let c = body(f.name);
      if (!f.required) c = c.optional({ values: 'falsy' });
      return c.trim().isEmail().withMessage(msg('must be a valid email')).isLength({ max: f.max ?? 160 }).withMessage(msg('is too long')); }
    case 'tags':
      return body(f.name)
        .optional({ values: 'falsy' })
        .customSanitizer((v) =>
          String(v).split(',').map((s) => s.trim().slice(0, 30)).filter(Boolean).slice(0, 20)
        );
    case 'gallery':
      return body(f.name)
        .optional({ values: 'falsy' })
        .customSanitizer((v) =>
          String(v).split(',').map((s) => s.trim().slice(0, 500)).filter(Boolean).slice(0, 20)
        );
    case 'cover_template':
      return body(f.name).optional({ values: 'falsy' }).custom((v) => (f.options || []).some((option) => option.value === v))
        .withMessage(msg('must be one of the available cover layouts'));
    default: {
      // text / textarea
      let c = body(f.name);
      if (!f.required) c = c.optional({ values: 'falsy' });
      return c
        .isString()
        .withMessage(msg('is invalid'))
        .trim()
        .isLength({ min: f.required ? 1 : 0, max: f.max ?? 255 })
        .withMessage(msg(f.required ? `is required (max ${f.max ?? 255} characters)` : `must be at most ${f.max ?? 255} characters`));
    }
  }
}

const validatorsFor = (fields) => fields.map(chainFor);

/** Runs a list of chains against the request (used for dynamically built validators). */
async function runAll(req, chains) {
  await Promise.all(chains.map((c) => c.run(req)));
}

/** Turns validated request data into DB-ready values (strict whitelist of fields). */
function extractValues(req, fields) {
  const data = matchedData(req, { locations: ['body'], includeOptionals: true });
  const out = {};
  for (const f of fields) {
    const v = data[f.name];
    if (f.type === 'checkbox') out[f.name] = v === true;
    else if (f.type === 'cover_template') out[f.name] = v || f.default || (f.options && f.options[0]?.value) || '';
    else if (f.type === 'tags' || f.type === 'gallery') out[f.name] = Array.isArray(v) ? v : [];
    else if (f.type === 'number' || f.type === 'rating') out[f.name] = Number.isInteger(v) ? v : 0;
    else if (f.type === 'url') out[f.name] = v ? v : '';
    else out[f.name] = typeof v === 'string' ? v : '';
  }
  return out;
}

/** Collapse validation errors to { field: message }. */
function errorMap(req) {
  const map = {};
  for (const e of validationResult(req).array()) if (!map[e.path]) map[e.path] = e.msg;
  return map;
}

const loginRules = [
  body('username').isString().trim().matches(/^[A-Za-z0-9_.-]{3,50}$/).withMessage('Invalid credentials'),
  body('password').isString().isLength({ min: 1, max: 200 }).withMessage('Invalid credentials'),
];

const setupRules = [
  body('username').isString().trim().matches(/^[A-Za-z0-9_.-]{3,50}$/).withMessage('Username: 3-50 letters, numbers, dot, dash or underscore'),
  body('password').isString().isLength({ min: 12, max: 72 }).withMessage('Password must be 12-72 characters'),
  body('confirm').custom((v, { req }) => v === req.body.password).withMessage('Passwords do not match'),
  body('setup_token').isString().isLength({ min: 1, max: 200 }).withMessage('Setup token is required'),
];

const contactRules = [
  body('name').isString().trim().isLength({ min: 2, max: 80 }).withMessage('Please enter your name (2-80 characters)'),
  body('email').isString().trim().isEmail().isLength({ max: 160 }).withMessage('Please enter a valid email'),
  body('message').isString().trim().isLength({ min: 10, max: 3000 }).withMessage('Message must be 10-3000 characters'),
];

module.exports = { validatorsFor, runAll, extractValues, errorMap, loginRules, setupRules, contactRules };
