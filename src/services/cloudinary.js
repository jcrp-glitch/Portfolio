'use strict';
const crypto = require('crypto');
const fs = require('fs/promises');
const path = require('path');
const net = require('net');
const env = require('../config/env');
const { sniffImage } = require('../utils/image');

function cloudConfig() {
  let cloudName = env.CLOUDINARY_CLOUD_NAME;
  let apiKey = env.CLOUDINARY_API_KEY;
  let apiSecret = env.CLOUDINARY_API_SECRET;
  if (env.CLOUDINARY_URL) {
    try {
      const url = new URL(env.CLOUDINARY_URL);
      if (url.protocol === 'cloudinary:') {
        cloudName = cloudName || url.hostname;
        apiKey = apiKey || decodeURIComponent(url.username);
        apiSecret = apiSecret || decodeURIComponent(url.password);
      }
    } catch { /* Separate environment variables may still be valid. */ }
  }
  return { cloudName, apiKey, apiSecret };
}

function isConfigured() {
  const { cloudName, apiKey, apiSecret } = cloudConfig();
  return Boolean(cloudName && apiKey && apiSecret);
}

function publicIdFromUrl(value) {
  try {
    const { cloudName } = cloudConfig();
    const url = new URL(value);
    if (url.hostname !== 'res.cloudinary.com' && url.hostname !== `${cloudName}.res.cloudinary.com`) return null;
    const pieces = url.pathname.split('/').filter(Boolean);
    if (url.hostname === 'res.cloudinary.com' && pieces.shift() !== cloudName) return null;
    const uploadIndex = pieces.findIndex((part, i) => part === 'upload' && pieces[i - 1] === 'image');
    if (uploadIndex < 0) return null;
    const asset = pieces.slice(uploadIndex + 1);
    if (asset[0] && /^v\d+$/.test(asset[0])) asset.shift();
    if (!asset.length) return null;
    const last = asset.pop();
    const dot = last.lastIndexOf('.');
    asset.push(dot > 0 ? last.slice(0, dot) : last);
    return asset.join('/');
  } catch { return null; }
}

function deliveryUrl(publicId) {
  const { cloudName } = cloudConfig();
  return `https://res.cloudinary.com/${cloudName}/image/upload/${publicId}`;
}

async function uploadAsset(fileSource, filename, mime) {
  const { cloudName, apiKey, apiSecret } = cloudConfig();
  if (!cloudName || !apiKey || !apiSecret) throw new Error('Cloudinary is not configured.');

  const publicId = `project-${crypto.randomUUID()}`;
  const form = new FormData();
  if (typeof fileSource === 'string') form.append('file', fileSource);
  else form.append('file', new Blob([fileSource], { type: mime }), filename || `${publicId}.${mime.split('/')[1]}`);
  form.append('public_id', publicId);
  form.append('asset_folder', 'portfolio/projects');
  const auth = Buffer.from(`${apiKey}:${apiSecret}`).toString('base64');
  const response = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`, {
    method: 'POST',
    headers: { Authorization: `Basic ${auth}` },
    body: form,
    signal: AbortSignal.timeout(30000),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.secure_url || !data.public_id) {
    const error = new Error(data.error?.message || `Cloudinary upload failed (${response.status}).`);
    error.code = 'CLOUDINARY_UPLOAD_FAILED';
    throw error;
  }
  return data.secure_url;
}

/** Uploads one validated project image through Cloudinary's authenticated Upload API. */
async function uploadProjectImage(file) {
  return uploadAsset(file.buffer, `${crypto.randomUUID()}.${file.mime.split('/')[1]}`, file.mime);
}

/** Moves an already-uploaded local portfolio photo into Cloudinary when a project is resaved. */
async function importProjectImage(value) {
  if (!isConfigured() || publicIdFromUrl(value)) return value;
  const match = /^\/static\/uploads\/([a-f0-9-]+\.(?:jpg|png|webp))$/i.exec(value || '');
  if (match) {
    const filePath = path.join(__dirname, '..', '..', 'public', 'uploads', match[1]);
    const buffer = await fs.readFile(filePath);
    const mime = sniffImage(buffer);
    if (!mime) throw new Error('A saved project image is no longer a valid JPEG, PNG or WebP file.');
    return uploadProjectImage({ buffer, mime });
  }
  let url;
  try { url = new URL(value); } catch { return value; }
  const host = url.hostname.toLowerCase();
  if (url.protocol !== 'https:' || url.username || url.password || net.isIP(host) ||
      host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')) return value;
  // Keep Upload API errors visible to the admin save flow; silently returning the
  // source URL here made Cloudinary failures look like successful saves.
  return uploadAsset(value, '', '');
}

/** Read-only credential and API reachability check for the authenticated admin page. */
async function ping() {
  const { cloudName, apiKey, apiSecret } = cloudConfig();
  if (!cloudName || !apiKey || !apiSecret) throw new Error('Add the Cloudinary cloud name, API key, and API secret to .env.');
  const auth = Buffer.from(`${apiKey}:${apiSecret}`).toString('base64');
  const response = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/ping`, {
    headers: { Authorization: `Basic ${auth}` },
    signal: AbortSignal.timeout(10000),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || data.status !== 'ok') {
    if (response.status === 401) throw new Error('Cloudinary rejected the API key or secret. Check they belong to this cloud name.');
    throw new Error(data.error?.message || `Cloudinary API check failed (${response.status}).`);
  }
  return true;
}

/** Builds an editorial cover: one large preview and two supporting images. */
function createProjectCover(imageUrls, template = 'editorial') {
  const ids = [...new Set((imageUrls || []).map(publicIdFromUrl).filter(Boolean))];
  if (ids.length < 2) return null;

  const baseId = ids[0];
  const baseAsset = imageUrls.find((url) => publicIdFromUrl(url) === baseId);
  const baseUrl = new URL(baseAsset);
  const pathParts = baseUrl.pathname.split('/').filter(Boolean);
  const uploadIndex = pathParts.findIndex((part, i) => part === 'upload' && pathParts[i - 1] === 'image');
  const original = pathParts.slice(uploadIndex + 1);
  const version = original[0] && /^v\d+$/.test(original[0]) ? `${original.shift()}/` : '';
  const source = original.join('/');
  const canvas = ['e_blur:1000', 'e_saturation:-60', 'e_brightness:-68', 'c_fill,w_960,h_600'];
  const layouts = {
    editorial: [
      { gravity: 'west', x: 48, y: 68, width: 570, height: 464 },
      ...(ids.length === 2
        ? [{ gravity: 'east', x: 54, width: 248, height: 218 }]
        : [
            { gravity: 'north_east', x: 54, y: 48, width: 248, height: 218 },
            { gravity: 'south_east', x: 54, y: 48, width: 248, height: 218 },
          ]),
    ],
    grid: ids.length === 2
      ? [
          { gravity: 'west', x: 48, width: 410, height: 488 },
          { gravity: 'east', x: 48, width: 410, height: 488 },
        ]
      : ids.length === 3
        ? [
            { gravity: 'west', x: 48, width: 274, height: 488 },
            { gravity: 'center', width: 274, height: 488 },
            { gravity: 'east', x: 48, width: 274, height: 488 },
          ]
      : [
          { gravity: 'north_west', x: 48, y: 46, width: 410, height: 238 },
          { gravity: 'north_east', x: 48, y: 46, width: 410, height: 238 },
          { gravity: 'south_west', x: 48, y: 46, width: 410, height: 238 },
          { gravity: 'south_east', x: 48, y: 46, width: 410, height: 238 },
        ],
    spotlight: [
      { gravity: 'center', width: 500, height: 390 },
      { gravity: 'north_west', x: 48, y: 48, width: 230, height: 180 },
      { gravity: 'south_east', x: 48, y: 48, width: 230, height: 180 },
    ],
  };
  const placements = layouts[template] || layouts.editorial;
  const layers = ids.slice(0, placements.length).map((id, index) => {
    const place = placements[index];
    const offsets = [place.x ? `x_${place.x}` : '', place.y ? `y_${place.y}` : ''].filter(Boolean).join(',');
    return [
      `l_${id.replace(/\//g, ':')}`,
      `c_pad,w_${place.width},h_${place.height},b_rgb:ffffff`,
      'r_10',
      'bo_2px_solid_rgb:ffffff',
      `fl_layer_apply,g_${place.gravity}${offsets ? `,${offsets}` : ''}`,
    ].join('/');
  });
  return deliveryUrl(`${[...canvas, ...layers, version + source].join('/')}`);
}

module.exports = { isConfigured, publicIdFromUrl, uploadProjectImage, importProjectImage, createProjectCover, ping };
