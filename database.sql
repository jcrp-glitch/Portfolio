-- Complete database setup for a fresh portfolio installation.
-- Run with: mysql -u root -p < database.sql (or import with phpMyAdmin).
-- Creates the portfolio database, tables, and safe starter content.
-- Starter records are added only to empty tables and are never dropped.

CREATE DATABASE IF NOT EXISTS portfolio CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE portfolio;
-- MySQL 8 schema (also works on MariaDB 10.5+). Safe to run more than once.
-- All tables use utf8mb4 so emoji and any language are stored correctly.

CREATE TABLE IF NOT EXISTS admins (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  username      VARCHAR(50)  NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- One row per enrolled authenticator app (Microsoft Authenticator etc.).
-- The TOTP secret is stored AES-256-GCM encrypted, never in plain text.
CREATE TABLE IF NOT EXISTS totp_devices (
  id           INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  admin_id     INT UNSIGNED NOT NULL,
  label        VARCHAR(80)  NOT NULL,
  secret_enc   TEXT NOT NULL,
  verified     TINYINT(1) NOT NULL DEFAULT 0,
  last_step    BIGINT NULL,                 -- last accepted 30s time-step (replay protection)
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_used_at DATETIME NULL,
  revoked_at   DATETIME NULL,
  CONSTRAINT fk_totp_admin FOREIGN KEY (admin_id) REFERENCES admins(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Backup codes are stored as keyed hashes; the plain code is shown only once.
CREATE TABLE IF NOT EXISTS backup_codes (
  id         INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  admin_id   INT UNSIGNED NOT NULL,
  code_hash  CHAR(64) NOT NULL,
  used_at    DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX backup_codes_lookup (admin_id, code_hash),
  CONSTRAINT fk_codes_admin FOREIGN KEY (admin_id) REFERENCES admins(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Express session store (table layout used by express-mysql-session).
CREATE TABLE IF NOT EXISTS sessions (
  session_id VARCHAR(128) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  expires    INT UNSIGNED NOT NULL,
  data       MEDIUMTEXT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin,
  PRIMARY KEY (session_id)
) ENGINE=InnoDB;

-- Metadata for the "active sessions" panel (the session data itself lives in "sessions").
CREATE TABLE IF NOT EXISTS admin_sessions (
  id           INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  sid          VARCHAR(128) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL UNIQUE,
  admin_id     INT UNSIGNED NOT NULL,
  ip           VARCHAR(64) NULL,
  user_agent   VARCHAR(300) NULL,
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_seen_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_sess_admin FOREIGN KEY (admin_id) REFERENCES admins(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Portfolio content -----------------------------------------------------
-- (TEXT columns cannot have defaults in MySQL; the app always supplies a value.)

CREATE TABLE IF NOT EXISTS profile (
  id         TINYINT UNSIGNED NOT NULL PRIMARY KEY,
  name       VARCHAR(100) NOT NULL DEFAULT 'Your Name',
  headline   VARCHAR(160) NOT NULL DEFAULT 'Full-Stack Developer',
  hero_words VARCHAR(300) NOT NULL DEFAULT 'clean interfaces,secure backends,fast products',
  bio        VARCHAR(300) NOT NULL DEFAULT '',
  about      TEXT NOT NULL,
  location   VARCHAR(100) NOT NULL DEFAULT '',
  email      VARCHAR(160) NOT NULL DEFAULT '',
  github     VARCHAR(300) NOT NULL DEFAULT '',
  linkedin   VARCHAR(300) NOT NULL DEFAULT '',
  twitter    VARCHAR(300) NOT NULL DEFAULT '',
  resume_url VARCHAR(500) NOT NULL DEFAULT '',
  contact_recipient VARCHAR(160) NOT NULL DEFAULT 'pinesjohnclarencer@gmail.com',
  contact_subject VARCHAR(180) NOT NULL DEFAULT 'New portfolio message from {{name}}',
  contact_intro VARCHAR(1000) NOT NULL DEFAULT 'You received a new message through your portfolio contact form.',
  available  TINYINT(1) NOT NULL DEFAULT 1,
  CONSTRAINT profile_single_row CHECK (id = 1)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- The owner's portrait. Kept in its own table so normal page queries never load the image bytes.
CREATE TABLE IF NOT EXISTS profile_photo (
  id         TINYINT UNSIGNED NOT NULL PRIMARY KEY,
  mime       VARCHAR(30) NOT NULL,
  data       MEDIUMBLOB NOT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT photo_single_row CHECK (id = 1)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS projects (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  title       VARCHAR(120) NOT NULL,
  summary     VARCHAR(300) NOT NULL DEFAULT '',
  description TEXT NOT NULL,
  tech        JSON NOT NULL,                -- array of strings, e.g. ["Node.js","MySQL"]
  live_url    VARCHAR(500) NULL,
  repo_url    VARCHAR(500) NULL,
  video_url   VARCHAR(500) NULL,
  image_url   VARCHAR(500) NULL,
  gallery_urls JSON NULL,
  cover_template VARCHAR(20) NOT NULL DEFAULT 'editorial',
  featured    TINYINT(1) NOT NULL DEFAULT 0,
  sort_order  INT NOT NULL DEFAULT 0,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS education (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  institution VARCHAR(160) NOT NULL,
  degree VARCHAR(160) NOT NULL,
  field VARCHAR(160) NOT NULL DEFAULT '',
  start_date VARCHAR(40) NOT NULL DEFAULT '',
  end_date VARCHAR(40) NOT NULL DEFAULT '',
  description TEXT NOT NULL,
  image_url VARCHAR(500) NULL,
  sort_order INT NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS certificates (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(180) NOT NULL,
  issuer VARCHAR(160) NOT NULL DEFAULT '',
  issue_date VARCHAR(40) NOT NULL DEFAULT '',
  credential_url VARCHAR(500) NULL,
  description TEXT NOT NULL,
  image_url VARCHAR(500) NULL,
  sort_order INT NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS achievements (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(180) NOT NULL,
  organization VARCHAR(160) NOT NULL DEFAULT '',
  date VARCHAR(40) NOT NULL DEFAULT '',
  description TEXT NOT NULL,
  image_url VARCHAR(500) NULL,
  sort_order INT NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS socials (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(60) NOT NULL,
  url VARCHAR(500) NOT NULL,
  icon VARCHAR(40) NOT NULL DEFAULT '',
  sort_order INT NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS site_sections (
  section_key VARCHAR(32) NOT NULL PRIMARY KEY,
  enabled TINYINT(1) NOT NULL DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS reviews (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  client_name VARCHAR(100) NOT NULL,
  company VARCHAR(120) NOT NULL DEFAULT '',
  position VARCHAR(120) NOT NULL DEFAULT '',
  photo_url VARCHAR(500) NULL,
  logo_url VARCHAR(500) NULL,
  rating TINYINT UNSIGNED NOT NULL DEFAULT 5,
  content TEXT NOT NULL,
  project_tag VARCHAR(80) NOT NULL DEFAULT '',
  featured TINYINT(1) NOT NULL DEFAULT 0,
  visible TINYINT(1) NOT NULL DEFAULT 1,
  sort_order INT NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT reviews_rating_range CHECK (rating BETWEEN 1 AND 5)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS skills (
  id         INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  name       VARCHAR(60) NOT NULL,
  category   VARCHAR(60) NOT NULL DEFAULT 'General',
  level      INT NOT NULL DEFAULT 80,
  sort_order INT NOT NULL DEFAULT 0,
  CONSTRAINT skills_level_range CHECK (level BETWEEN 0 AND 100)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS experience (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  role        VARCHAR(120) NOT NULL,
  company     VARCHAR(120) NOT NULL,
  location    VARCHAR(100) NOT NULL DEFAULT '',
  start_date  VARCHAR(40)  NOT NULL DEFAULT '',
  end_date    VARCHAR(40)  NOT NULL DEFAULT '',
  description TEXT NOT NULL,
  sort_order  INT NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- `read` is a reserved word in MySQL, so it is always written with backticks.
CREATE TABLE IF NOT EXISTS messages (
  id         INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  name       VARCHAR(80)  NOT NULL,
  email      VARCHAR(160) NOT NULL,
  message    TEXT NOT NULL,
  ip         VARCHAR(64) NULL,
  `read`     TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Starter portfolio content ------------------------------------------------
-- Safe to import more than once: each content group is inserted only when its
-- table is empty. Replace these example details with your own in the admin.
INSERT IGNORE INTO profile (id, name, headline, hero_words, bio, about, location, email, github, available)
VALUES (1, 'Alex Rivera', 'Full-Stack Developer', 'clean interfaces,secure backends,fast products',
  'I design and build fast, secure and thoughtful web applications.',
  'I am a full-stack developer who cares about the small details.\n\nI enjoy turning complex problems into simple, reliable products, from the database all the way to the pixels on screen.',
  'Cebu City, PH', 'hello@example.com', 'https://github.com', 1);

SET @seed_projects := (SELECT COUNT(*) = 0 FROM projects);
INSERT INTO projects (title, summary, description, tech, live_url, repo_url, featured, sort_order)
SELECT 'Realtime Dashboard', 'Live analytics with WebSockets and charts.', 'A live metrics dashboard that streams events and updates charts in real time.\n\nBuilt for speed and clarity.', JSON_ARRAY('Node.js','MySQL','WebSockets'), 'https://example.com', 'https://github.com', 1, 1 FROM DUAL WHERE @seed_projects;
INSERT INTO projects (title, summary, description, tech, live_url, repo_url, featured, sort_order)
SELECT 'Secure Notes', 'End-to-end encrypted note taking app.', 'Notes are encrypted in the browser before they ever reach the server.', JSON_ARRAY('TypeScript','Express','Crypto'), NULL, 'https://github.com', 0, 2 FROM DUAL WHERE @seed_projects;
INSERT INTO projects (title, summary, description, tech, live_url, repo_url, featured, sort_order)
SELECT 'Design System', 'Accessible component library with reusable design tokens.', 'A small, themeable component library with dark and light modes.', JSON_ARRAY('CSS','JavaScript','Accessibility'), 'https://example.com', NULL, 0, 3 FROM DUAL WHERE @seed_projects;

SET @seed_skills := (SELECT COUNT(*) = 0 FROM skills);
INSERT INTO skills (name, category, level, sort_order) SELECT 'JavaScript','Frontend',92,1 FROM DUAL WHERE @seed_skills;
INSERT INTO skills (name, category, level, sort_order) SELECT 'CSS & Animation','Frontend',90,2 FROM DUAL WHERE @seed_skills;
INSERT INTO skills (name, category, level, sort_order) SELECT 'Accessibility','Frontend',80,3 FROM DUAL WHERE @seed_skills;
INSERT INTO skills (name, category, level, sort_order) SELECT 'Node.js','Backend',90,4 FROM DUAL WHERE @seed_skills;
INSERT INTO skills (name, category, level, sort_order) SELECT 'MySQL','Backend',85,5 FROM DUAL WHERE @seed_skills;
INSERT INTO skills (name, category, level, sort_order) SELECT 'Git','Tools',92,6 FROM DUAL WHERE @seed_skills;

SET @seed_experience := (SELECT COUNT(*) = 0 FROM experience);
INSERT INTO experience (role, company, location, start_date, end_date, description, sort_order)
SELECT 'Full-Stack Developer', 'Northstar Studio', 'Remote', 'Jan 2023', '', 'Built customer-facing web experiences and internal tools.\nImproved performance, accessibility, and reliability across projects.', 1 FROM DUAL WHERE @seed_experience;
INSERT INTO experience (role, company, location, start_date, end_date, description, sort_order)
SELECT 'Web Developer', 'Brightside Digital', 'Cebu City', 'Jun 2020', 'Dec 2022', 'Designed and shipped websites and practical tools for growing teams.', 2 FROM DUAL WHERE @seed_experience;

SET @seed_education := (SELECT COUNT(*) = 0 FROM education);
INSERT INTO education (institution, degree, field, start_date, end_date, description, sort_order)
SELECT 'Your School or University', 'Your qualification', 'Computer Science / Web Development', '2020', '2024', 'Add a short note about your studies and areas of focus.', 1 FROM DUAL WHERE @seed_education;

SET @seed_certificates := (SELECT COUNT(*) = 0 FROM certificates);
INSERT INTO certificates (title, issuer, issue_date, credential_url, description, sort_order)
SELECT 'Web Development Foundations', 'Example Learning', '2024', NULL, 'Replace this example with a credential you have earned.', 1 FROM DUAL WHERE @seed_certificates;

SET @seed_achievements := (SELECT COUNT(*) = 0 FROM achievements);
INSERT INTO achievements (title, organization, date, description, sort_order)
SELECT 'Add an achievement', 'Your organization', '2024', 'Share a competition, award, milestone, or community contribution.', 1 FROM DUAL WHERE @seed_achievements;

SET @seed_socials := (SELECT COUNT(*) = 0 FROM socials);
INSERT INTO socials (name, url, icon, sort_order) SELECT 'GitHub','https://github.com','github',1 FROM DUAL WHERE @seed_socials;
INSERT INTO socials (name, url, icon, sort_order) SELECT 'LinkedIn','https://www.linkedin.com','linkedin',2 FROM DUAL WHERE @seed_socials;

-- Editable review starters are saved as hidden drafts until replaced with real client feedback.
SET @seed_reviews := (SELECT COUNT(*) = 0 FROM reviews);
INSERT INTO reviews (client_name, company, position, rating, content, project_tag, featured, visible, sort_order)
SELECT 'Sample review 1 — replace me', 'Add client company', 'Add client position', 5, 'DRAFT ONLY: Replace with the client’s exact feedback and get permission before publishing.', 'Web development', 0, 0, 1 FROM DUAL WHERE @seed_reviews;
INSERT INTO reviews (client_name, company, position, rating, content, project_tag, featured, visible, sort_order)
SELECT 'Sample review 2 — replace me', 'Add client company', 'Add client position', 5, 'DRAFT ONLY: Add a real client comment about the project, then confirm you may share it publicly.', 'UI / UX', 0, 0, 2 FROM DUAL WHERE @seed_reviews;
INSERT INTO reviews (client_name, company, position, rating, content, project_tag, featured, visible, sort_order)
SELECT 'Sample review 3 — replace me', 'Add client company', 'Add client position', 5, 'DRAFT ONLY: Replace this starter text with approved feedback before making the review visible.', 'Consulting', 0, 0, 3 FROM DUAL WHERE @seed_reviews;
