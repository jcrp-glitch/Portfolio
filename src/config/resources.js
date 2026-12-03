'use strict';
/**
 * Describes every editable content type once. The admin CRUD engine, the
 * validators and the generic forms are all generated from this file, and it is
 * also the ONLY source of table/column names used in dynamic SQL.
 *
 * Field types: text | textarea | url | number | checkbox | tags | image
 */
const resources = {
  projects: {
    table: 'projects',
    label: 'Project',
    plural: 'Projects',
    titleField: 'title',
    subtitleField: 'summary',
    fields: [
      { name: 'title', label: 'Title', type: 'text', required: true, max: 120 },
      { name: 'summary', label: 'Short summary', type: 'text', required: true, max: 300 },
      { name: 'description', label: 'Full description', type: 'textarea', max: 5000, rows: 7 },
      { name: 'tech', label: 'Tech stack (comma separated)', type: 'tags' },
      { name: 'live_url', label: 'Live URL', type: 'url' },
      { name: 'repo_url', label: 'GitHub URL (optional)', type: 'url' },
      { name: 'video_url', label: 'Video demo URL (optional)', type: 'url' },
      { name: 'image_url', label: 'Project image (upload or image URL)', type: 'image' },
      { name: 'gallery_urls', label: 'Project gallery images', type: 'gallery' },
      { name: 'cover_template', label: 'Cover collage layout', type: 'cover_template', default: 'editorial', options: [
        { value: 'editorial', label: 'Editorial', hint: 'Lead image left; up to two previews stacked right' },
        { value: 'grid', label: 'Grid', hint: 'Two side by side, three columns, or a 2 × 2 grid' },
        { value: 'spotlight', label: 'Spotlight', hint: 'Centered lead image with up to two corner previews' },
      ] },
      { name: 'featured', label: 'Featured project', type: 'checkbox' },
    ],
  },
  skills: {
    table: 'skills',
    label: 'Skill',
    plural: 'Skills',
    titleField: 'name',
    subtitleField: 'category',
    fields: [
      { name: 'name', label: 'Name', type: 'text', required: true, max: 60 },
      { name: 'category', label: 'Category (e.g. Frontend)', type: 'text', required: true, max: 60 },
      { name: 'level', label: 'Level (0-100)', type: 'number', min: 0, max: 100, required: true },
    ],
  },
  experience: {
    table: 'experience',
    label: 'Experience',
    plural: 'Experience',
    titleField: 'role',
    subtitleField: 'company',
    fields: [
      { name: 'role', label: 'Role', type: 'text', required: true, max: 120 },
      { name: 'company', label: 'Company', type: 'text', required: true, max: 120 },
      { name: 'location', label: 'Location', type: 'text', max: 100 },
      { name: 'start_date', label: 'Start (e.g. Jan 2022)', type: 'text', max: 40 },
      { name: 'end_date', label: 'End (leave empty for Present)', type: 'text', max: 40 },
      { name: 'description', label: 'Description', type: 'textarea', max: 3000, rows: 6 },
    ],
  },
  education: {
    table: 'education', label: 'Education', plural: 'Education', titleField: 'institution', subtitleField: 'degree',
    fields: [
      { name: 'institution', label: 'School / institution', type: 'text', required: true, max: 160 },
      { name: 'degree', label: 'Degree / qualification', type: 'text', required: true, max: 160 },
      { name: 'field', label: 'Field of study', type: 'text', max: 160 },
      { name: 'start_date', label: 'Start date', type: 'text', max: 40 },
      { name: 'end_date', label: 'End date', type: 'text', max: 40 },
      { name: 'description', label: 'Details', type: 'textarea', max: 3000, rows: 5 },
      { name: 'image_url', label: 'Image (upload or image URL)', type: 'image' },
    ],
  },
  certificates: {
    table: 'certificates', label: 'Certificate', plural: 'Certificates', titleField: 'title', subtitleField: 'issuer',
    fields: [
      { name: 'title', label: 'Certificate title', type: 'text', required: true, max: 180 },
      { name: 'issuer', label: 'Issuing organization', type: 'text', max: 160 },
      { name: 'issue_date', label: 'Date', type: 'text', max: 40 },
      { name: 'credential_url', label: 'Credential URL', type: 'url' },
      { name: 'description', label: 'Details', type: 'textarea', max: 3000, rows: 5 },
      { name: 'image_url', label: 'Image (upload or image URL)', type: 'image' },
    ],
  },
  achievements: {
    table: 'achievements', label: 'Achievement', plural: 'Achievements', titleField: 'title', subtitleField: 'organization',
    fields: [
      { name: 'title', label: 'Achievement', type: 'text', required: true, max: 180 },
      { name: 'organization', label: 'Organization', type: 'text', max: 160 },
      { name: 'date', label: 'Date', type: 'text', max: 40 },
      { name: 'description', label: 'Details', type: 'textarea', max: 3000, rows: 5 },
      { name: 'image_url', label: 'Image (upload or image URL)', type: 'image' },
    ],
  },
  socials: {
    table: 'socials', label: 'Social link', plural: 'Social links', titleField: 'name', subtitleField: 'url',
    fields: [
      { name: 'name', label: 'Name (e.g. GitHub)', type: 'text', required: true, max: 60 },
      { name: 'url', label: 'Profile URL', type: 'url', required: true },
      { name: 'icon', label: 'Icon name (optional)', type: 'text', max: 40 },
    ],
  },
  reviews: {
    table: 'reviews', label: 'Review', plural: 'Client reviews', titleField: 'client_name', subtitleField: 'company',
    fields: [
      { name: 'client_name', label: 'Client name', type: 'text', required: true, max: 100 },
      { name: 'company', label: 'Company', type: 'text', max: 120 },
      { name: 'position', label: 'Position', type: 'text', max: 120 },
      { name: 'photo_url', label: 'Client photo', type: 'image' },
      { name: 'logo_url', label: 'Company logo', type: 'image' },
      { name: 'rating', label: 'Star rating (1-5)', type: 'number', min: 1, max: 5, required: true },
      { name: 'content', label: 'Review', type: 'textarea', required: true, max: 2000, rows: 5 },
      { name: 'project_tag', label: 'Project category', type: 'text', max: 80 },
      { name: 'featured', label: 'Featured review', type: 'checkbox' },
      { name: 'visible', label: 'Show publicly', type: 'checkbox' },
    ],
  },
};

const profileFields = [
  { name: 'name', label: 'Full name', type: 'text', required: true, max: 100 },
  { name: 'headline', label: 'Headline / role', type: 'text', required: true, max: 160 },
  { name: 'hero_words', label: 'Hero rotating words (comma separated)', type: 'text', max: 300 },
  { name: 'bio', label: 'Short bio (hero)', type: 'text', max: 300 },
  { name: 'about', label: 'About me (long)', type: 'textarea', max: 5000, rows: 8 },
  { name: 'location', label: 'Location', type: 'text', max: 100 },
  { name: 'email', label: 'Public email', type: 'email', max: 160 },
  { name: 'github', label: 'GitHub URL', type: 'url' },
  { name: 'linkedin', label: 'LinkedIn URL', type: 'url' },
  { name: 'twitter', label: 'X / Twitter URL', type: 'url' },
  { name: 'resume_url', label: 'Resume URL', type: 'url' },
  { name: 'contact_recipient', label: 'Contact notification email', type: 'email', max: 160 },
  { name: 'contact_subject', label: 'Contact email subject', type: 'text', max: 180 },
  { name: 'contact_intro', label: 'Contact email introduction (supports {{name}}, {{email}}, {{message}})', type: 'textarea', max: 1000, rows: 4 },
  { name: 'available', label: 'Open to work (shows green badge)', type: 'checkbox' },
];

module.exports = { resources, profileFields };
