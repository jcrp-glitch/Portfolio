'use strict';

// Sections shown in the one-page public portfolio and controlled from Admin.
const siteSections = [
  { key: 'hero', label: 'Home / hero', description: 'Your introduction, portrait and main calls to action.' },
  { key: 'about', label: 'About', description: 'Your biography, location and social links.' },
  { key: 'projects', label: 'Projects', description: 'Project cards and their image galleries.' },
  { key: 'skills', label: 'Skills', description: 'Your skill groups and technology marquee.' },
  { key: 'experience', label: 'Experience', description: 'Your work history.' },
  { key: 'education', label: 'Education', description: 'Your schools and qualifications.' },
  { key: 'certificates', label: 'Certificates', description: 'Your credentials and certificates.' },
  { key: 'achievements', label: 'Achievements', description: 'Your milestones and awards.' },
  { key: 'reviews', label: 'Client reviews', description: 'Public client testimonials and their marquee.' },
  { key: 'contact', label: 'Contact', description: 'The public contact form and contact details.' },
];

module.exports = { siteSections };
