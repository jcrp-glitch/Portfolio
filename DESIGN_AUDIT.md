# Portfolio platform UX and architecture audit

This audit is based on the EJS templates, CSS/JavaScript, Express routes and controllers, resource definitions, and SQL files in this repository. The public experience is a single long-form portfolio page with section navigation; the admin is a separate authenticated area. No browser/device lab, assistive-technology, Lighthouse, or live-database run was performed, so this is a source review rather than a claim of measured WCAG or Lighthouse scores.

## 1. UI/UX audit

Priority meanings: **P0** blocks a core task or creates a serious trust/accessibility risk; **P1** materially affects comprehension, conversion, or admin work; **P2** polish and scale improvements.

| Area | Priority | Problem and user impact | Recommended action / status |
| --- | --- | --- | --- |
| Visual hierarchy | P1 | The hero has a strong name, role, bio, portrait, and CTAs, but the rotating “I build” text is animated copy. Visitors who scan quickly or prefer reduced motion may not see every phrase, and the moving line can compete with the bio. | Keep role and one concrete value statement visible without animation; treat the rotating phrase as optional enhancement. Confirm real profile copy explains outcomes and specialization. |
| Visual hierarchy | P1 | Availability and project-count badges help, but the project count is not itself proof of impact. Empty or low-content sections can also make the long page feel unfinished. | Lead with verified outcome metrics only; hide empty sections or provide owner-facing preview guidance before publishing. |
| Layout | P1 | A long one-page journey contains up to nine navigation destinations. On a content-rich portfolio, visitors must scroll considerably to compare work or reach contact. | Keep the current narrative page as the default. Add standalone project detail pages only when case-study depth justifies another route; retain direct section links and clear return navigation. |
| Typography | P2 | The site has a coherent Inter/Lora hierarchy and fluid display sizing. Small uppercase mono labels and long lines can still reduce readability on phones, especially when owner-entered strings are long. | Keep body copy around 60–75 characters per line, avoid using uppercase for long labels, and check zoom/reflow at 200% with real content. |
| Accessibility | P1 | Skip link, focus states, reduced-motion rules, inert closed dialogs/drawers, keyboard project modal, and certificate keyboard controls are present. The project modal is custom-built, so focus restoration/trapping and screen-reader announcement should be checked with actual AT; marquee copies and touch behavior also need verification. | Prefer native `<dialog>` or verify the custom dialog against keyboard and screen-reader flows. Add an accessible static review list for reduced-motion users and verify duplicate marquee content stays out of the accessibility tree. |
| Accessibility | P1 | Review stars communicate rating through an `aria-label` on a paragraph while also showing star glyphs; support varies in how this is announced. | Use a concise visually-hidden rating label and mark decorative stars `aria-hidden="true"`. Verify contrast for muted text and focus rings in both themes. |
| Conversion | P1 | The contact form saves submissions to the inbox and email delivery is optional. A mail outage should not make a stored submission look like a failed form action. | Fixed: once storage succeeds, the endpoint now returns success and gives a distinct confirmation when email notification is unavailable. |
| Conversion | P2 | The hero CTAs and social links exist, but no source-level evidence establishes whether they are prominent enough relative to the portrait or whether project cards lead to convincing case studies. | Review with real portfolio content and analytics; prioritize one clear work CTA and project summaries with role, challenge, outcome, and links. |
| Mobile experience | P1 | The mobile navigation is a dialog drawer with focus management. The reviews marquee becomes horizontally scrollable on touch devices, which can be hard to discover and can compete with vertical page scrolling. | Provide visible swipe/scroll affordance or a static responsive grid on touch; test menu open/close, body scroll, and focus on small screens. |
| Responsiveness | P1 | The EJS layout uses responsive grids and fluid typography. The certificate stack and long review/company strings are content-sensitive and may overflow at narrow widths or 200% zoom. | Verify at 320px, 375px, tablet, desktop, and 200% zoom using longest realistic content; ensure no horizontal page overflow. |
| Interaction | P1 | Project filters, certificate selectors, contact fetch, section nav, and review marquee are functional in source. Some CSS still suggested pointer tilt/magnetic motion while JavaScript no longer supplied pointer coordinates; that mismatch implied an interaction that did not actually work. | Removed the misleading project tilt/perpetual `will-change` treatment. Keep interactions that have a usable keyboard/touch equivalent and avoid claiming pointer tracking until implemented and tested. |
| Interaction | P2 | The page has several motion layers: loader, reveal, word typing, scroll traces, timeline, project entrances, section transitions, and marquee. Together they can make reading feel busier than the premium monochrome direction requires. | Use one motion hierarchy: brief control feedback, restrained content reveals, and at most one continuous ambient effect per viewport. Stop decorative motion when offscreen and respect reduced motion. |
| Performance | P1 | The page loads all portfolio sections in one HTML response and includes multiple local fonts and animations. Large uploads or many project images can dominate transfer and layout stability. | Keep image dimensions declared, lazy-load below-fold media, compress/resize uploads, use responsive image variants, and cap motion on low-power devices. Measure field/Lighthouse performance before setting a score target. |
| Performance | P2 | GSAP and Lenis were requested but are not installed. Current interactions use native CSS/JavaScript and IntersectionObserver; adding both libraries would increase transfer and maintenance cost without a demonstrated need. | Keep native motion for current reveal/scroll needs. Add GSAP/Lenis only for a specific measured interaction that native APIs cannot deliver, with a non-library fallback and reduced-motion path. |
| Design consistency | P1 | The specified art direction is 95% monochrome, but the source contained violet accents, a blue ambient glow, gold review stars, and green success feedback. | Updated the public accent, ambient lighting, stars, and success feedback to grayscale. Recheck image content separately; project/client artwork may retain its own colors. |
| Design consistency | P1 | The README describes magnetic buttons, parallax, and card tilt that are not currently driven by the public script. | Align documentation with shipped interactions; do not promise unused effects. |

## 2. Structural improvements

- The project already follows a practical MVC split: Express entry point, config, routes, controllers, models, middleware, services, utilities, EJS views, and public assets.
- `src/config/resources.js` is the whitelist for dynamic content CRUD, which avoids accepting arbitrary table/column names in admin URLs.
- Keep the public portfolio as a content-driven EJS page. Add route-level project case studies when their content needs distinct metadata, shareable URLs, or substantially more detail.
- Add an admin preview/draft workflow before expanding the generic CRUD framework; publishing confidence is more valuable than adding more generic controls.
- Corrected the README table count to match the 17 tables declared in the SQL schema.

## 3. Information architecture

Current journey: Hero → skills/technology strip → about and proof points → projects → skills → experience → education → certificates → achievements → reviews → contact → footer. This broadly matches the requested story. Keep the first viewport focused on identity, specialty, value, and a work/contact action. Put trust signals near the work they support. Keep contact available from the top navigation and footer.

The current single-page architecture is appropriate for a concise portfolio. If the project list grows, create index/detail routes for projects and keep the home page to a curated selection. Avoid adding separate skills/experience pages until content volume needs them; otherwise they fragment a simple scan path.

## 4. Design system

- **Direction:** black, charcoal, white, and grayscale surfaces; use light as edge lighting and hierarchy rather than colored gradients.
- **Type:** self-hosted variable Inter for interface and body, Lora for selective editorial emphasis, and a clear fluid heading scale.
- **Spacing:** the shared scale follows 4/8/12/16/24/32/48/64px. Use consistent container widths and card padding.
- **Surfaces:** reserve glass blur for navigation and a few elevated panels. Use solid surfaces for dense admin forms and content so text remains clear.
- **States:** preserve visible focus, disabled, loading, success, warning, and error states. The public success treatment now uses grayscale; semantic text still carries the status.
- **Theme:** dark is the default and local preference is stored. Confirm every admin/public component and uploaded-media frame in both themes.

The public stylesheet now uses grayscale accents, ambient backgrounds, review stars, and success feedback. Imported project/client images can remain colorful as content.

## 5. Animation system

The current app uses IntersectionObserver, CSS transitions/keyframes, scroll-linked progress/timeline updates, and native View Transitions when available. It does not use GSAP or Lenis. This is enough for the existing effects and avoids a second animation runtime. Prefer opacity/transform, short reveal distances, one-shot reveals, and no forced smooth scrolling. Keep reduced-motion behavior for loader, marquees, reveals, and transitions. Any future cursor or tilt effect should be fine-pointer-only, throttled with `requestAnimationFrame`, and omitted on touch/reduced-motion devices.

## 6. MotionSite-inspired interactions

Keep the current atmospheric hero, restrained reveal, image gallery/lightbox, project filtering, certificate deck, and hover feedback. The requested persistent pointer-following parallax and magnetic button behavior are not implemented; CSS-only variables were misleading because no pointer values were written. They should remain out until a specific usability benefit is established. Avoid scroll hijacking and cursor replacement. Give the review marquee pause-on-hover/focus, a static reduced-motion path, and a discoverable mobile fallback.

## 7. Page-by-page design recommendations

| Page/section | Current foundation | Highest-value next improvement |
| --- | --- | --- |
| Home / hero | Role-first hero, portrait, availability, project/contact CTAs, animated phrases | Ensure a complete static value proposition is visible immediately; validate with real copy and a small phone viewport. |
| About | Biography and proof-point sections | Add concrete outcomes and keep personal narrative concise. |
| Projects | Filters, gallery, project details, featured state | Make case-study outcomes and the owner's contribution scannable before opening details. |
| Skills | Category grouping and proficiency visuals | Do not imply precise proficiency from arbitrary percentages; prioritize evidence in projects. |
| Experience | Timeline and responsibilities | Keep dates and role/company hierarchy clear, with concise impact bullets. |
| Education | Responsive cards | Keep optional imagery from dominating the credential text. |
| Certificates | Keyboard-operable deck and detail panel | Verify with screen readers and long credential titles; retain visible links for verification. |
| Achievements | Milestone cards | Lead with award/recognition and date; use imagery only when it adds evidence. |
| Reviews | Featured cards and a dynamic marquee | Make static reviews easy to browse on touch/reduced motion; keep author/company context and rating understandable. |
| Contact | Validated async form, inbox storage, optional mail | Separate durable receipt confirmation from email delivery status and prevent duplicate retries. |
| Admin | Responsive dashboard, CRUD, inbox, sections, TOTP/security | Add drag sorting only if arrow-based reorder becomes a demonstrated bottleneck; keep keyboard reorder controls. |

## 8. Database and CMS validation

`schema.sql` declares all requested 17 tables: `profile`, `profile_photo`, `projects`, `skills`, `experience`, `education`, `certificates`, `achievements`, `socials`, `reviews`, `site_sections`, `messages`, `admins`, `totp_devices`, `backup_codes`, `sessions`, and `admin_sessions`. The project includes migration and seed scripts, optional Cloudinary migration, project galleries, review visibility/featured/order fields, contact storage, and admin security tables.

The schema has the fields needed for the listed content. For later scale, consider indexes on frequently filtered/sorted columns, explicit upload cleanup when records are deleted/replaced, and retention rules for contact messages and session metadata. Run migrations against a disposable database before production upgrades and keep tested backups.

## 9. Admin dashboard

Implemented modules include profile/photo, projects, skills, experience, education, certificates, achievements, social links, reviews, contact messages, section visibility, TOTP devices, backup codes, password changes, and active sessions. Generic content ordering is currently up/down controls, which are keyboard-accessible and predictable. Drag-and-drop reordering, broad list filtering, and cross-resource search are not established in the inspected views; add them only when content volume warrants them. Keep destructive actions explicit and require re-authentication for security-sensitive settings.

## 10. Review system

The `reviews` table and admin resource support client, company, position, photos/logos, 1–5 rating, content, project tag, featured/visible flags, and sort order. The public view renders featured reviews separately and loops remaining visible reviews in a duplicated marquee track. CSS pauses on hover/focus; touch devices can scroll the strip; reduced motion disables the loop. Keep accessible text for the rating, hide decorative glyphs, and make mobile browsing work without continuous animation.

## 11. Accessibility recommendations

- Verify the public page and admin at 200% zoom and 320px width with no horizontal page scroll.
- Test all workflows using keyboard only: drawer, filters, gallery, project dialog, certificate deck, contact form, admin reorder, and security actions.
- Check contrast in both themes, especially muted body copy, placeholders, disabled controls, and focus rings.
- Confirm errors are associated with fields and announced; confirm contact success/failure uses a live region.
- Test with at least one screen reader/browser pairing. Source inspection alone cannot establish WCAG 2.1 AA conformance.
- Keep visible labels, semantic headings, descriptive image alternatives where images convey meaning, and empty alternatives for decorative images.

## 12. Performance recommendations

- Use responsive image sizes and modern formats for uploaded/project media; set width/height and lazy-load below-fold assets.
- Keep critical CSS/fonts small and preload only the font actually used above the fold.
- Avoid continuous layout/blur animation and unnecessary `will-change`; the misleading project-card hint was removed.
- Measure mobile LCP, CLS, and INP on representative content before claiming Lighthouse targets. No score was measured in this audit.
- Reassess dependency size before adding GSAP or Lenis; native APIs currently cover the implemented motion.

## 13. Sample implementation ideas

- Contact confirmation: after `addMessage` succeeds, return success even if SMTP fails; log the delivery issue and surface it to the owner in admin. The inbox is the durable source of truth.
- Review accessibility: `<span class="sr-only">4 out of 5 stars</span><span aria-hidden="true">★★★★</span>`.
- Static marquee fallback: render a responsive review grid when `prefers-reduced-motion: reduce` or on coarse pointers, with no duplicated content.
- Project case study: problem → role → approach → outcome → gallery → live/repository links, with the outcome visible on the card when possible.

## 14. Highest-impact priorities

1. **P1 — Accessibility verification:** manually test keyboard, focus, screen-reader announcements, contrast, zoom, and mobile navigation; fix anything found.
2. **P1 — Content clarity:** make the hero's identity/value proposition static and ensure project cards expose outcomes and role.
3. **P1 — Reviews on mobile:** ensure testimonials remain discoverable and readable without relying on an animated horizontal strip.
4. **P1 — Performance measurement:** run Lighthouse and field checks with realistic images/content; optimize based on actual LCP/CLS/INP data.
5. **P2 — Admin scale:** add search/filter and drag sorting if real content volume makes current lists/order controls slow.
6. **P2 — Advanced motion:** add GSAP/Lenis only for interactions that need them and can justify the added code and motion complexity.

## Changes made in this pass

- Replaced colored accent and blue ambient treatments with grayscale values on the public site.
- Changed review stars and success feedback from gold/green to grayscale.
- Removed the project's unused continuous `will-change` hint and misleading 3D tilt styling.
- Changed contact handling so stored messages receive a success confirmation even when optional email delivery fails.
- Replaced the prior short audit with this impact-ranked review of the existing implementation and gaps.
- Corrected the README schema count to 17 tables.
