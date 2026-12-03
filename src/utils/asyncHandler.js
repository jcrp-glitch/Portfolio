'use strict';
/** Lets async route handlers throw; Express 4 then routes the error to the error handler. */
module.exports = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
