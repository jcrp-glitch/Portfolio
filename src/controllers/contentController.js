'use strict';
/** Admin dashboard: generic CRUD for projects/skills/experience, profile, messages. */
const asyncHandler = require('../utils/asyncHandler');
const content = require('../models/content');
const { profileFields } = require('../config/resources');
const { validatorsFor, runAll, extractValues, errorMap } = require('../utils/validators');
const { sniffImage } = require('../utils/image');
const { saveImage } = require('../utils/uploads');
const cloudinary = require('../services/cloudinary');

const flash = (req, type, msg) => { req.session.flash = { type, msg }; };

exports.dashboard = asyncHandler(async (req, res) => {
  const [counts, sections, iconWheelEnabled] = await Promise.all([
    content.counts(), content.getSectionAdminData(), content.getIconWheelVisibility(),
  ]);
  res.render('admin/dashboard', { title: 'Dashboard', active: 'dashboard', counts, sections, iconWheelEnabled });
});

exports.saveSectionVisibility = asyncHandler(async (req, res) => {
  const sections = await content.getSectionAdminData();
  const settings = Object.fromEntries(sections.map(({ key }) => [key, req.body[`section_${key}`] === 'on']));
  await content.saveSectionVisibility(settings);
  flash(req, 'success', 'Portfolio section visibility saved. Sections with no content remain hidden.');
  res.redirect('/admin');
});

exports.saveIconWheelVisibility = asyncHandler(async (req, res) => {
  await content.saveIconWheelVisibility(req.body.iconWheelEnabled === 'on');
  flash(req, 'success', 'Icon wheel navigation visibility saved.');
  res.redirect('/admin');
});

// ---- profile ---------------------------------------------------------------
exports.profileValidate = asyncHandler(async (req, res, next) => {
  await runAll(req, validatorsFor(profileFields));
  next();
});

exports.getProfile = asyncHandler(async (req, res) => {
  res.render('admin/profile', {
    title: 'Profile', active: 'profile', fields: profileFields, values: (await content.getProfile()) || {}, errors: {},
    photoVersion: await content.getPhotoVersion(),
  });
});

// ---- profile photo (uploaded with fetch(), so these reply with JSON) ------------
exports.uploadPhoto = asyncHandler(async (req, res) => {
  if (!req.file) return res.status(400).json({ ok: false, error: 'Please choose an image first.' });
  const mime = sniffImage(req.file.buffer); // checks the real bytes, not the file name
  if (!mime) return res.status(400).json({ ok: false, error: 'Only real JPEG, PNG or WebP images are allowed.' });
  try {
    await content.savePhoto(mime, req.file.buffer);
  } catch (err) {
    if (err.code === 'ER_NET_PACKET_TOO_LARGE') {
      return res.status(413).json({ ok: false, error: 'The database refused the image size. Use a smaller image, or raise MySQL max_allowed_packet.' });
    }
    throw err;
  }
  flash(req, 'success', 'Photo updated.');
  res.json({ ok: true });
});

exports.deletePhoto = asyncHandler(async (req, res) => {
  await content.deletePhoto();
  flash(req, 'success', 'Photo removed.');
  res.redirect('/admin/profile');
});

exports.saveProfile = asyncHandler(async (req, res) => {
  const errors = errorMap(req);
  if (Object.keys(errors).length) {
    return res.status(400).render('admin/profile', { title: 'Profile', active: 'profile', fields: profileFields, values: req.body, errors, photoVersion: await content.getPhotoVersion() });
  }
  await content.saveProfile(extractValues(req, profileFields));
  flash(req, 'success', 'Profile saved.');
  res.redirect('/admin/profile');
});

// ---- generic resources -----------------------------------------------------
exports.resourceValidate = asyncHandler(async (req, res, next) => {
  await runAll(req, validatorsFor(req.resource.fields));
  next();
});

const renderForm = (res, r, key, values, errors, id, cloudinaryError = '') =>
  res.render('admin/form', { title: `${id ? 'Edit' : 'New'} ${r.label}`, active: key, resource: r, key, fields: r.fields, values, errors, id, cloudinaryConfigured: key === 'projects' && cloudinary.isConfigured(), cloudinaryError });

exports.cloudinaryStatus = asyncHandler(async (req, res) => {
  try {
    await cloudinary.ping();
    res.json({ ok: true, message: 'Cloudinary is connected and ready for project images.' });
  } catch (err) {
    res.status(503).json({ ok: false, message: err.message || 'Could not connect to Cloudinary.' });
  }
});

exports.list = asyncHandler(async (req, res) => {
  const r = req.resource;
  res.render('admin/list', { title: r.plural, active: req.params.resource, resource: r, key: req.params.resource, items: await content.list(r) });
});

exports.newForm = (req, res) => renderForm(res, req.resource, req.params.resource, {}, {}, null);

exports.create = asyncHandler(async (req, res) => {
  const errors = errorMap(req);
  if (Object.keys(errors).length) return res.status(400).render('admin/form', {
    title: `New ${req.resource.label}`, active: req.params.resource, resource: req.resource, key: req.params.resource,
    fields: req.resource.fields, values: req.body, errors, id: null, cloudinaryConfigured: req.params.resource === 'projects' && cloudinary.isConfigured(), cloudinaryError: '',
  });
  const values = extractValues(req, req.resource.fields);
  try {
    if (req.params.resource === 'projects' && cloudinary.isConfigured()) {
      if (values.image_url) values.image_url = await cloudinary.importProjectImage(values.image_url);
      values.gallery_urls = await Promise.all(values.gallery_urls.map(cloudinary.importProjectImage));
    }
    for (const file of req.files || []) {
      const imageUrl = req.params.resource === 'projects' && cloudinary.isConfigured()
        ? await cloudinary.uploadProjectImage(file)
        : saveImage(file);
      const imageField = file.fieldname.replace(/_upload$/, '');
      if (req.resource.fields.some((field) => field.name === imageField && field.type === 'image')) values[imageField] = imageUrl;
      if (file.fieldname === 'gallery_upload') values.gallery_urls.push(imageUrl);
    }
  } catch (err) {
    if (req.params.resource !== 'projects') throw err;
    return res.status(502).render('admin/form', { title: `New ${req.resource.label}`, active: req.params.resource, resource: req.resource, key: req.params.resource, fields: req.resource.fields, values: req.body, errors: {}, id: null, cloudinaryConfigured: cloudinary.isConfigured(), cloudinaryError: err.message || 'Cloudinary could not process these images.' });
  }
  await content.create(req.resource, values);
  flash(req, 'success', `${req.resource.label} created.`);
  res.redirect(`/admin/${req.params.resource}`);
});

exports.editForm = asyncHandler(async (req, res, next) => {
  const item = await content.get(req.resource, Number(req.params.id));
  if (!item) return next();
  renderForm(res, req.resource, req.params.resource, item, {}, item.id);
});

exports.update = asyncHandler(async (req, res, next) => {
  const id = Number(req.params.id);
  const errors = errorMap(req);
  if (Object.keys(errors).length) return res.status(400).render('admin/form', {
    title: `Edit ${req.resource.label}`, active: req.params.resource, resource: req.resource, key: req.params.resource,
    fields: req.resource.fields, values: req.body, errors, id, cloudinaryConfigured: req.params.resource === 'projects' && cloudinary.isConfigured(), cloudinaryError: '',
  });
  const values = extractValues(req, req.resource.fields);
  try {
    if (req.params.resource === 'projects' && cloudinary.isConfigured()) {
      if (values.image_url) values.image_url = await cloudinary.importProjectImage(values.image_url);
      values.gallery_urls = await Promise.all(values.gallery_urls.map(cloudinary.importProjectImage));
    }
    for (const file of req.files || []) {
      const imageUrl = req.params.resource === 'projects' && cloudinary.isConfigured()
        ? await cloudinary.uploadProjectImage(file)
        : saveImage(file);
      const imageField = file.fieldname.replace(/_upload$/, '');
      if (req.resource.fields.some((field) => field.name === imageField && field.type === 'image')) values[imageField] = imageUrl;
      if (file.fieldname === 'gallery_upload') values.gallery_urls.push(imageUrl);
    }
  } catch (err) {
    if (req.params.resource !== 'projects') throw err;
    const item = await content.get(req.resource, id);
    return res.status(502).render('admin/form', { title: `Edit ${req.resource.label}`, active: req.params.resource, resource: req.resource, key: req.params.resource, fields: req.resource.fields, values: { ...item, ...req.body, gallery_urls: req.body.gallery_urls ? String(req.body.gallery_urls).split(',').map((x) => x.trim()).filter(Boolean) : item.gallery_urls }, errors: {}, id, cloudinaryConfigured: cloudinary.isConfigured(), cloudinaryError: err.message || 'Cloudinary could not process these images.' });
  }
  const ok = await content.update(req.resource, id, values);
  if (!ok) return next();
  flash(req, 'success', `${req.resource.label} updated.`);
  res.redirect(`/admin/${req.params.resource}`);
});

exports.remove = asyncHandler(async (req, res) => {
  await content.remove(req.resource, Number(req.params.id));
  flash(req, 'success', `${req.resource.label} deleted.`);
  res.redirect(`/admin/${req.params.resource}`);
});

exports.move = asyncHandler(async (req, res) => {
  const dir = req.body.dir === 'up' ? 'up' : 'down';
  await content.move(req.resource, Number(req.params.id), dir);
  res.redirect(`/admin/${req.params.resource}`);
});

// ---- messages -----------------------------------------------------------------
exports.messages = asyncHandler(async (req, res) => {
  res.render('admin/messages', { title: 'Messages', active: 'messages', messages: await content.listMessages() });
});
exports.messageRead = asyncHandler(async (req, res) => { await content.markMessageRead(Number(req.params.id)); res.redirect('/admin/messages'); });
exports.messageDelete = asyncHandler(async (req, res) => { await content.deleteMessage(Number(req.params.id)); res.redirect('/admin/messages'); });
