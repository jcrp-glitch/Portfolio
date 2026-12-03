'use strict';
/**
 * Entry point: security headers, sessions, CSRF, routes and error handling.
 */
const path = require('path');
const express = require('express');
const helmet = require('helmet');
const compression = require('compression');
const session = require('express-session');
const MySQLStore = require('express-mysql-session')(session);

const env = require('./src/config/env');
const { pool } = require('./src/config/db');
const { csrf, globalLimiter } = require('./src/middleware/security');

const app = express();

if (env.TRUST_PROXY) app.set('trust proxy', 1); // needed for secure cookies + correct client IPs behind a proxy
app.disable('x-powered-by');
app.set('view engine', 'ejs');
app.locals.icon = require('./src/utils/icons'); // <%- icon('menu', 'h-5 w-5') %> in templates
app.set('views', path.join(__dirname, 'views'));

// ---- HTTP header hardening (Helmet) ----------------------------------------
// Scripts and styles are served only from this origin. No inline JS/CSS is used,
// which means an injected <script> or style attribute cannot run.
app.use(
  helmet({
    contentSecurityPolicy: {
      useDefaults: false,
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'"],
        imgSrc: ["'self'", 'data:', 'https:'],
        fontSrc: ["'self'"],
        connectSrc: ["'self'"],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
        frameAncestors: ["'none'"],
        ...(env.isProd ? { upgradeInsecureRequests: [] } : {}),
      },
    },
    crossOriginEmbedderPolicy: false,
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  })
);
app.use(compression());

// ---- body parsing with small limits (blocks oversized payloads) -------------
app.use(express.urlencoded({ extended: false, limit: '20kb' })); // extended:false => no nested objects (NoSQL-style payloads)
app.use(express.json({ limit: '20kb' }));

// ---- static files (served before sessions so assets never create cookies) ---
app.use('/static', express.static(path.join(__dirname, 'public'), { maxAge: env.isProd ? '7d' : 0 }));

app.use(globalLimiter);

// ---- sessions: stored in MySQL, HttpOnly + SameSite + Secure cookies ---
app.use(
  session({
    name: env.isProd ? '__Host-sid' : 'sid',
    secret: env.SESSION_SECRET,
    store: new MySQLStore(
      {
        createDatabaseTable: false, // the table is created by schema.sql (npm run migrate)
        schema: { tableName: 'sessions' },
        expiration: 2 * 60 * 60 * 1000, // keep in step with the cookie maxAge below
        clearExpired: true,
        checkExpirationInterval: 15 * 60 * 1000,
      },
      pool
    ),
    resave: false,
    saveUninitialized: false,
    rolling: true,
    cookie: {
      httpOnly: true,
      secure: env.isProd,
      sameSite: 'strict',
      maxAge: 2 * 60 * 60 * 1000, // 2 hours of inactivity
      path: '/',
    },
  })
);

// One-time flash messages
app.use((req, res, next) => {
  res.locals.flash = req.session.flash || null;
  if (req.session.flash) delete req.session.flash;
  next();
});

app.use(csrf);

// ---- routes -------------------------------------------------------------------
app.use('/admin', require('./src/routes/admin'));
app.use('/', require('./src/routes/public'));

// ---- errors ---------------------------------------------------------------------
app.use((req, res) => {
  res.status(404).render('error', { title: 'Not found', code: 404, message: 'This page could not be found.' });
});

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  const message = status === 403 ? 'Your session expired or the request was not allowed. Please go back and try again.' : status === 404 ? 'This page could not be found.' : 'Something went wrong.';
  if (req.accepts(['html', 'json']) === 'json') return res.status(status).json({ ok: false, error: message });
  res.status(status).render('error', { title: 'Error', code: status, message });
});

const server = app.listen(env.PORT, () => console.log(`Portfolio running on http://localhost:${env.PORT}`));

for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => server.close(() => pool.end().then(() => process.exit(0))));
}
