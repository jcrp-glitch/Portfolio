'use strict';
const session = require('express-session');
const db = require('../config/db');

/** Minimal express-session store backed by the `sessions` table. */
class MySqlSessionStore extends session.Store {
  constructor() {
    super();
    this.timer = setInterval(() => {
      db.query('DELETE FROM sessions WHERE expires_at < ?', [Date.now()]).catch(() => {});
    }, 15 * 60 * 1000);
    this.timer.unref();
  }

  get(sid, done) {
    db.one('SELECT data FROM sessions WHERE sid = ? AND expires_at > ?', [sid, Date.now()])
      .then((row) => done(null, row ? JSON.parse(row.data) : null))
      .catch(done);
  }

  set(sid, data, done) {
    const expires = data.cookie?.expires ? new Date(data.cookie.expires).getTime() : Date.now() + 3600000;
    db.query('REPLACE INTO sessions (sid, expires_at, data) VALUES (?, ?, ?)', [sid, expires, JSON.stringify(data)])
      .then(() => done && done())
      .catch((err) => done && done(err));
  }

  touch(sid, data, done) {
    this.set(sid, data, done);
  }

  destroy(sid, done) {
    db.query('DELETE FROM sessions WHERE sid = ?', [sid])
      .then(() => done && done())
      .catch((err) => done && done(err));
  }
}

module.exports = MySqlSessionStore;
