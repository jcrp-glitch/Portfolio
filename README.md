# Dynamic Developer Portfolio + Secure Admin Dashboard

Node.js · Express · MySQL (`mysql2`) · EJS · Tailwind CSS · vanilla JS.
Monochrome (black and white) design with a light/dark toggle, a clear type scale, per-section scroll animations, parallax and page transitions. The public site and the admin share one design system.
Admin login uses **password + TOTP (Microsoft Authenticator)** with backup codes and device management.

```
portfolio/
├── server.js                 # app entry: Helmet/CSP, sessions, CSRF, routes, errors
├── schema.sql                # MySQL tables
├── .env.example
├── scripts/                  # gen-keys.js · migrate.js · seed.js
├── src/
│   ├── config/               # env.js (validated), db.js (mysql2 pool), resources.js (field definitions)
│   ├── middleware/           # auth.js (route guard) · security.js (CSRF + rate limiters)
│   ├── models/               # admin.js (accounts/devices/codes/sessions) · content.js (portfolio data)
│   ├── controllers/          # auth · security · content · public
│   ├── routes/               # public.js · admin.js
│   ├── services/totp.js      # speakeasy + qrcode
│   └── utils/                # crypto.js (AES-GCM, backup codes) · validators.js · asyncHandler.js
├── tailwind.config.js        # design tokens, type scale, keyframes
├── views/                    # index.ejs, error.ejs, admin/*, partials/*
├── src/styles/input.css      # Tailwind source (tokens + components)
└── public/                   # css/app.css (built) · fonts/ (Inter) · js/theme.js · site.js · admin.js
```

## 1. Setup

Requirements: Node 18+ and MySQL 8+ (MariaDB 10.5+ also works).

```bash
npm install
# create the database and a dedicated user (run in the mysql shell as root):
#   CREATE DATABASE portfolio CHARACTER SET utf8mb4;
#   CREATE USER 'portfolio'@'localhost' IDENTIFIED BY 'a-strong-password';
#   GRANT ALL PRIVILEGES ON portfolio.* TO 'portfolio'@'localhost';
cp .env.example .env
npm run gen-keys                   # prints SESSION_SECRET, TOTP_ENC_KEY, SETUP_TOKEN
# paste the three values into .env and set DATABASE_URL
npm run migrate                    # creates all tables (including the sessions table)
#   (alternative to migrate + seed: import database.sql, see section 7)
npm run seed                       # optional sample content
npm start                          # http://localhost:3000
```

### `.env`

| Variable | Meaning |
|---|---|
| `DATABASE_URL` | `mysql://user:password@host:3306/portfolio` (URL-encode special characters in the password, e.g. `@` → `%40`) |
| `DB_SSL` | `true` for managed databases that require TLS |
| `SESSION_SECRET` | 32+ random characters (from `gen-keys`) |
| `TOTP_ENC_KEY` | 64 hex chars. Encrypts authenticator secrets in the database. **Back it up**: if lost, every enrolled authenticator stops working. |
| `SETUP_TOKEN` | One-time token needed on the first-run setup page |
| `TOTP_ISSUER` | Name shown inside Microsoft Authenticator |
| `NODE_ENV` | `production` turns on `Secure` cookies and `__Host-` cookie prefix (needs HTTPS) |
| `TRUST_PROXY` | `true` when behind Nginx, Render, Railway, Fly, etc. |

## 2. Microsoft Authenticator setup

1. Open `/admin`. On a fresh database it redirects to **/admin/setup**.
2. Enter your `SETUP_TOKEN`, choose a username and a password (12+ characters).
3. On your phone open **Microsoft Authenticator** → **+** → **Other account (Google, Facebook, etc.)** → scan the QR code. (Same phone? Use *Enter code manually* and type the key shown.)
4. Type the 6-digit code to confirm.
5. **Save the 10 backup codes**. They are shown only once. Each works one time.

Login is then: password → 6-digit code (or a backup code).

Any standard TOTP app works too (Google Authenticator, Authy, 1Password...). Settings: SHA-1, 6 digits, 30 seconds.

## 3. Admin features

* **Profile & bio**, **Projects**, **Skills**, **Experience**: add, edit, delete, reorder (up/down). Public site updates instantly.
* **Messages**: contact-form inbox.
* **Security** (`/admin/security`)
  * Authenticator devices: add another, revoke one, or **reset** (add a new one and revoke all the others, for a lost phone).
  * Backup codes: regenerate a new set (old codes stop working).
  * Active sessions: see IP / browser, sign out any session.
  * Change password.
  * All of these ask for your password again.

**Locked out?** Use a backup code. If those are gone too, delete the admin row (`DELETE FROM admins;`) and visit `/admin/setup` again; setup reopens when no verified authenticator exists.

## 4. Security design

| Threat | Defence |
|---|---|
| SQL injection | Only prepared statements with `?` placeholders (mysql2 `execute`). Table/column names in dynamic SQL come from a fixed whitelist (`config/resources.js`); unknown resource names return 404. |
| NoSQL-style operator injection | `urlencoded({ extended: false })` (no nested objects) + `express-validator` type checks on every field. |
| XSS | EJS escapes all output; strict CSP (`script-src 'self'`, `style-src 'self'`, no inline code anywhere); only `http(s)` URLs accepted. |
| CSRF | Per-session synchronizer token on every POST (hidden field or `X-CSRF-Token`), plus `SameSite=Strict` cookies. (`csurf` is deprecated, so this is a small in-house equivalent.) |
| Header attacks | Helmet (CSP, HSTS, nosniff, frame-ancestors none, referrer policy); `x-powered-by` removed. |
| Brute force | `express-rate-limit` on login, setup, TOTP, sensitive actions and the contact form; max 5 wrong codes per login attempt; 5-minute window between password and code steps. |
| TOTP replay | Last accepted 30-second step is stored per device; a code can never be reused. |
| Secrets at rest | TOTP secrets: AES-256-GCM. Backup codes: HMAC-SHA256 hashes, single use. Passwords: bcrypt (cost 12). |
| Session theft / fixation | MySQL session store, `HttpOnly` + `SameSite=Strict` + `Secure` (production), session id regenerated after login, 2 h idle timeout, server-side revoke. |
| User enumeration | Same error and same bcrypt timing for unknown user and wrong password. |

### Production checklist
* Serve over **HTTPS** and set `NODE_ENV=production` (and `TRUST_PROXY=true` behind a proxy).
* Keep `.env` out of git (already in `.gitignore`), and back up `TOTP_ENC_KEY`.
* Set `DB_SSL=true` for hosted databases; for stricter TLS replace `rejectUnauthorized: false` in `src/config/db.js` with your provider's CA.
* The rate limiter is in-memory (per process). If you run several instances, use a shared store such as `rate-limit-redis`.

## 5. Styling

The design uses **Tailwind CSS 3** with **shadcn/ui-style design tokens**. (shadcn/ui itself is a React library, so its token approach and component look were rebuilt with Tailwind and EJS.) The colors use grayscale CSS variables (`--background`, `--foreground`, `--muted`, `--border` and so on) defined for light and dark mode. Project images and profile photos retain their original color.

* **Build the CSS** after you change a view or `src/styles/input.css`: `npm run build:css` (or `npm run watch:css` while you work). The built `public/css/app.css` is included, so you only need this when you edit styles.
* **Type scale** (Inter Variable, self-hosted): a responsive Major Third scale maps display, section, subhead, title, lead, body and overline roles. There is one `h1` per page, and headings follow the order h1 > h2 > h3.
* **Spacing and hierarchy**: shared spacing tokens follow an 8-point rhythm; cards, panels, forms and navigation use consistent grouping, contrast and touch targets. The landing page leads with a Z-pattern hero, while content and admin lists use clear left-aligned scan paths.
* **Responsive**: mobile-first. The public site has a menu button below 768px; the admin sidebar becomes an off-canvas drawer below 1024px.
* **Animations**: add `data-anim="up|down|left|right|zoom|blur|fade"` to any element and it animates in when the section scrolls into view (`data-delay`, `data-stagger` are optional). Skill bars, counters, the timeline line, the hero headline, the marquee, parallax, magnetic buttons and card tilt are included. Everything respects `prefers-reduced-motion`.
* **Theme**: the sun/moon button switches light and dark. The choice is saved in the browser (default: dark).
* The strict no-inline-code CSP is kept: there are no inline scripts or styles.

## Profile photo

Admin > **Profile & bio** > Profile photo. JPEG, PNG or WebP, up to 2 MB (large photos are resized in the browser first). The file type is checked by its real bytes on the server (SVG is refused), the image is stored in the `profile_photo` table, and it is served from `/photo` with caching and a locked-down CSP. If your MySQL `max_allowed_packet` is below 4 MB, raise it. With no photo, the hero shows your initials.

Project images and images for education, certificates, and achievements can be uploaded or supplied as image URLs. Upload fields accept drag-and-drop JPEG, PNG, and WebP files up to 5 MB each; uploaded files are stored under `public/uploads`. Projects also support a multi-image gallery, optional GitHub and live links, and an optional video or Google Drive demo link. The admin sidebar contains a manager for each content type and for social links.

### Contact email delivery

Contact submissions are stored in the admin **Messages** inbox and emailed to `pinesjohnclarencer@gmail.com` plus the notification address configured in **Profile & bio**. Configure SMTP in `.env` (`SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, and `SMTP_FROM`) using credentials from your email provider. In **Profile & bio**, you can set the additional recipient, subject, and message introduction/template. Templates support `{{name}}`, `{{email}}`, and `{{message}}`.

After updating an existing database, run `npm run migrate` to create the education, certificate, achievement, and social tables and add project/contact fields. Restart the app after setting SMTP values.

## 6. Notes on the MySQL version

* Timestamps are stored and read as UTC (each connection runs `SET time_zone = '+00:00'`).
* Project tech tags are stored in a `JSON` column; booleans are `TINYINT(1)`.
* `read` (messages) is a reserved word in MySQL, so it is always written with backticks.
* Sessions live in the `sessions` table (created by `schema.sql`); expired rows are cleaned automatically.
* Tested on MySQL 8.0. The SQL avoids MySQL-only syntax where it can, so MariaDB 10.5+ should work as well.

## 7. `database.sql` (one-file database setup)

`database.sql` is a complete, ready-to-import MySQL script: it creates the `portfolio` database, all 17 tables and the optional starter content. It is safe to run more than once.

```bash
mysql -u root -p < database.sql        # or phpMyAdmin: Import -> choose database.sql
```

**Upgrading from an older copy?** Run `npm run migrate` once to add the photo, project demo/gallery fields, contact settings, and managed education/certificate/achievement/social tables.

It does not create the admin account. Open `/admin` afterwards and the setup page does that (and pairs Microsoft Authenticator). If you use this file you can skip `npm run migrate` and `npm run seed`.
#   P o r t f o l i o  
 