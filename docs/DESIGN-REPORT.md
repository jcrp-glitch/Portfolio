# Design report

No existing site, code or screenshots were supplied, so this is a build from scratch. Section 1 is therefore a pre-mortem: the ten audit areas you listed, written as the defects this kind of portfolio usually has and how this build prevents each one. It is not a review of your current site. Send the site or code and I will audit the real thing.

Nothing here has been measured with Lighthouse. Targets are stated as targets. I could not install packages in this session, so GSAP and Lenis motion and the Express and MySQL runtime were not exercised (see "What was and was not verified" at the end).

## 1. UI/UX audit (pre-mortem, ranked by impact)

| # | Area | Typical problem | Why it hurts | Done here |
|---|---|---|---|---|
| 1 | Conversion | No clear next step above the fold | Visitors leave without contacting you | Two CTAs in the hero (work, contact), contact repeated in nav, availability badge |
| 2 | Visual hierarchy | Name, role and proof compete | Fails the 3-second test | Hero order: availability, name and city, one-sentence headline, CTAs; stats strip directly below |
| 3 | Accessibility | Motion-only content, low-contrast grey on black, auto-moving marquee | Excludes users, fails WCAG 2.1 AA, 2.2.2 | `prefers-reduced-motion` shows everything static, text greys are at least `#8a8a8a` on black, marquee has a pause button and pauses on hover or focus |
| 4 | Mobile | Hover-only effects, huge type, portrait above the headline | Slow first read, broken layouts | Tilt, magnetic and cursor effects only on fine pointers; fluid type with `clamp`; text first on small screens |
| 5 | Performance | Heavy hero effects, unsized images, render-blocking fonts | Layout shift, slow LCP | Transform and opacity only, `font-display: swap` with preloaded subset fonts (about 24 KB each), explicit image sizes, lazy loading, scripts deferred |
| 6 | Interaction | Effects that fight each other | Motion sickness, jank | One easing family, small tilt angles (7 degrees cards, 3 degrees reviews), parallax capped |
| 7 | Consistency | Ad hoc greys and radii | Feels templated | One token set for dark and light, one radius scale, one glass recipe |
| 8 | Layout | Sections with no rhythm | Scroll fatigue | Fixed section spacing scale, alternating dense (grids) and sparse (headings) |
| 9 | Responsiveness | Tables and nav break under 760px | Unusable admin on a phone | Collapsing nav, slide-in admin sidebar, columns hide on small screens |
| 10 | Typography | Too many weights | Noisy | Inter at 400, 500, 600 only; tight tracking on display sizes |

## 2. Structural improvements

Single-page story in the order you specified, with a dedicated page only for project case studies (`/projects/:slug`) so each project can be linked and indexed. Section order lives in `src/config/sections.js`; each section can be hidden from the admin without deleting content.

## 3. Information architecture

Hero, stats, about, skills, experience, projects, certificates, achievements, reviews, education, contact, footer. Navigation shows only the six sections people use to decide (About, Skills, Experience, Work, Reviews, Contact). Stats are computed from real data (years, projects, certifications, average rating) so they cannot drift from the content. A stat appears only when its data exists.

## 4. Design system

Monochrome only, 13 greys for dark and 9 for light, as specified. Separation comes from elevation, blur, borders at 10 percent opacity and a radial light at the top of the page, not colour. Your brief listed success, warning and error colours; I kept them as grey tones (`--ok`, `--err`) to honour the 95 percent monochrome rule, so errors are marked with an underline and text, never colour alone. Tokens are CSS variables in `src/styles/input.css`; light mode swaps the variables, so every component supports both themes.

## 5. Animation system

GSAP plus ScrollTrigger for reveals, Lenis for smooth scroll. Word reveals use masked lines (the full text stays in `aria-label`). Blur-to-clear fade-ups are batched so siblings stagger. Counters, meters and the timeline line are scroll-triggered. Magnetic buttons, hover tilt, spotlight and cursor use `quickTo` for cheap updates. Easing is `expo.out` and `power3.out` for entrances. Curtain wipe for page transitions, counter intro once per session.

## 6. MotionSite-style enhancements

Layered depth: ambient shapes at three depths drift with the mouse and the scroll; the hero portrait turns toward the cursor while the copy counter-moves; cards have a cursor-following light. All values are small by design.

## 7. Page by page

Home: cinematic hero, animated stats, scroll storytelling. About: facts list and bio. Skills: category filter, animated meters. Experience: timeline with a scroll-drawn line. Projects: category filter, 3D cards, image zoom on hover, case-study pages with gallery lightbox. Certificates: credential cards with verification links. Achievements: numbered milestone list. Reviews: featured quote plus marquee. Contact: validated form, inline errors, success animation, social links.

## 8. Database and CMS validation

All 17 tables are in `schema.sql`: profile, profile_photo, projects, skills, experience, education, certificates, achievements, socials, reviews, site_sections, messages, admins, totp_devices, backup_codes, sessions, admin_sessions. `sessions` backs express-session; `admin_sessions` records each sign-in and security event and drives device revocation. Eight content tables share one declarative definition (`resources.js`), which also whitelists every column and table used in SQL.

Choices to know about: dates are stored as `YYYY-MM` strings because the UI only asks for month precision; project images are a JSON list in one column; the profile photo is stored in the database as requested (served with a 5-minute cache).

## 9. Admin improvements

Generated list pages with search, filters, one-click on/off pills, drag-and-drop reorder (with keyboard Arrow Up/Down on the grip), confirmation on delete, dashboard with counts, unread messages, recent security events and a warning when two-factor is off.

## 10. Review system

Cards show circular photo (initials fallback), name, position, company, stars, text, logo and category. Admin supports add, edit, delete, show or hide, reorder, photo and logo upload, featured flag, marquee toggle, star rating, tags, search, five filters and a live preview that updates as you type. The marquee reads from the database, duplicates its content for a seamless loop (copies are `aria-hidden` and `inert`), splits into two opposite-direction rows from eight reviews up, pauses on hover and focus, and has a visible pause button.

## 11. Accessibility

Skip link, landmarks, one h1 per page, focus rings, labelled controls and errors tied by `aria-describedby`, `aria-pressed` filters, live regions for form and reorder status, lightbox with focus trap and Escape, reduced-motion mode. Not yet done: a screen reader pass and an automated axe run.

## 12. Performance

Static assets cached 7 days in production, gzip if `compression` is installed, no render-blocking scripts apart from a 1 KB theme script that prevents a theme flash, images lazy-loaded and re-encoded to WebP when `sharp` is installed, Cloudinary `f_auto,q_auto` when enabled. Code splitting is not applicable to a server-rendered site with four small scripts. Run Lighthouse before claiming the targets.

## 13. Sample implementation ideas

Add case-study metrics as a structured field, a `/uses` page, per-project Open Graph images, and a shared rate-limit store if you scale past one process.

## 14. Highest-impact changes, ranked

1. Real content: photo, two or three case studies with outcomes, real reviews. The design cannot compensate for placeholders.
2. Hero copy that states what you do and for whom in one sentence.
3. Enable two-factor immediately after first sign-in.
4. Run Lighthouse and fix anything under target.
5. Test the motion on a mid-range phone and lower the effects if it drops frames.
6. Add Open Graph images.

## What was and was not verified

Verified: all 8 sampled views render; layouts checked by screenshot in dark, light, mobile and admin; every JS file passes a syntax check; TOTP matches the RFC 6238 test vectors, and helper functions pass unit checks.

Not verified: running the Express server, MySQL queries, login and two-factor flow end to end, file uploads, email, Cloudinary, and the GSAP and Lenis animations. Package installs were blocked here, so I rendered the templates with a small stand-in renderer and checked the no-motion fallback. Please run `npm install`, migrate, seed and click through the admin before relying on it. The Lenis file path (`node_modules/lenis/dist/lenis.min.js`) and the multer upload options are the two places I would check first.
