'use strict';
// One-time migration for existing project media. Run with `npm run cloudinary:migrate-project-images`.
const { resources } = require('../src/config/resources');
const content = require('../src/models/content');
const cloudinary = require('../src/services/cloudinary');

async function main() {
  if (!cloudinary.isConfigured()) throw new Error('Cloudinary is not configured. Set the cloud name, API key, and API secret in .env.');
  await cloudinary.ping();
  const projects = await content.list(resources.projects);
  const imported = new Map();
  let changed = 0;
  for (const project of projects) {
    const original = [project.image_url, ...(project.gallery_urls || [])].filter(Boolean);
    if (!original.length) continue;
    const media = await Promise.all(original.map(async (url) => {
      if (!imported.has(url)) imported.set(url, await cloudinary.importProjectImage(url));
      return imported.get(url);
    }));
    if (media.every(cloudinary.publicIdFromUrl)) {
      await content.update(resources.projects, project.id, {
        ...project,
        image_url: project.image_url ? imported.get(project.image_url) : '',
        gallery_urls: (project.gallery_urls || []).map((url) => imported.get(url) || url),
      });
      changed += 1;
      console.log(`Migrated project ${project.id}: ${media.length} Cloudinary image(s).`);
    } else {
      console.log(`Skipped project ${project.id}: one or more images could not be imported.`);
    }
  }
  console.log(`Finished. ${changed} project(s) now have Cloudinary media. Projects with at least two images get generated collage covers.`);
}

main().catch((err) => {
  console.error(`Cloudinary media migration failed: ${err.message}`);
  process.exitCode = 1;
}).finally(async () => {
  try { await require('../src/config/db').pool.end(); } catch { /* initialization may have failed */ }
});
