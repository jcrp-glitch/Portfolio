'use strict';
const asyncHandler = require('../utils/asyncHandler');
const content = require('../models/content');
const { errorMap } = require('../utils/validators');
const mailer = require('../services/mailer');

exports.home = asyncHandler(async (req, res) => {
  const data = await content.getPublicData();
  res.render('index', { ...data, title: `${data.profile.name} | ${data.profile.headline}` });
});

exports.contact = asyncHandler(async (req, res) => {
  const wantsJson = req.accepts(['json', 'html']) === 'json';
  const errors = errorMap(req);

  // Honeypot: real people never fill the hidden "website" field. Pretend success to bots.
  if (req.body.website) return wantsJson ? res.json({ ok: true }) : res.redirect('/#contact');

  if (Object.keys(errors).length) {
    return wantsJson ? res.status(400).json({ ok: false, errors }) : res.redirect('/#contact');
  }
  const { name, email, message } = req.body;
  await content.addMessage(name.trim(), email.trim(), message.trim(), req.ip);
  const profile = await content.getProfile();
  let emailSent = true;
  try {
    await mailer.sendContact({
      name: name.trim(), email: email.trim(), message: message.trim(),
      recipient: profile && profile.contact_recipient,
      subjectTemplate: profile && profile.contact_subject,
      bodyTemplate: profile && profile.contact_intro,
    });
  } catch (err) {
    emailSent = false;
    console.error('Contact email delivery failed:', err.message);
  }
  const confirmation = emailSent
    ? 'Thanks! Your message has been received.'
    : 'Your message was received and saved. Email notification is temporarily unavailable.';
  wantsJson ? res.json({ ok: true, emailSent, message: confirmation }) : res.redirect('/#contact');
});

/** Serves the owner's portrait from the database. The URL carries ?v=<timestamp>, so it can be cached for a long time. */
exports.photo = asyncHandler(async (req, res) => {
  const photo = await content.getPhoto();
  if (!photo) return res.status(404).type('text').send('No photo');
  res.set({
    'Content-Type': photo.mime,
    'Cache-Control': req.query.v ? 'public, max-age=31536000, immutable' : 'public, max-age=300',
    'Content-Security-Policy': "default-src 'none'; sandbox",
    'Content-Disposition': 'inline',
  });
  res.send(photo.data); // Express adds an ETag and answers 304 when unchanged
});
