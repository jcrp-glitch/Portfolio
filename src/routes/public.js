'use strict';
const router = require('express').Router();
const ctrl = require('../controllers/publicController');
const { contactRules } = require('../utils/validators');
const { contactLimiter } = require('../middleware/security');

router.get('/', ctrl.home);
router.get('/photo', ctrl.photo);
router.post('/contact', contactLimiter, contactRules, ctrl.contact);

module.exports = router;
