# HGPA Classes website + admin dashboard

SEO-ready website for HGPA Classes (www.hgpaclasses.com), with a Books & Notes store and a password-protected admin dashboard that shows visitors, admission interest, enquiry forms and book orders.

## Run it
Needs **Node.js 22.13 or newer**. No npm packages to install.

```
node build.mjs        # rebuild the website pages into public/
node server.mjs       # website at http://localhost:4173, dashboard at http://localhost:4173/admin/
```

Admin password: set the `ADMIN_PASSWORD` environment variable on the server. If it is not set, one is generated on first run and saved in `data/admin-password.txt`.

## Folders
- `build.mjs` – all page content (courses, faculty, branches, reviews, FAQs, Books & Notes page). Edit, then run `node build.mjs`.
- `public/` – the website pages, styles and scripts.
- `public/assets/js/config.js` – settings: form email key, WhatsApp number, popup timing, live Google reviews widget.
- `public/assets/js/track.js` – the website's own analytics (page views, engaged time, scroll depth, WhatsApp/call/social clicks, form starts). Shows a notice with a Decline button.
- `public/assets/js/store.js` – Books & Notes page: lists products and sends orders.
- `admin/` – the admin dashboard (served at `/admin/`, never indexed by Google).
- `server.mjs` – serves the website, the dashboard and the API, and stores everything in `data/hgpa.db` (SQLite).
- `data/` – database, uploaded book covers and the admin password. **Back this folder up. Never upload it publicly.**

## Admin dashboard
- **Overview** – visitors, returning visitors, average engaged time, bounce rate, enquiries, conversion, hot prospects, book orders; daily visitors chart, enquiries & orders per day, admission funnel, interest tiers, course interest, traffic sources, devices, busiest hours.
- **Visitors & interest** – every visitor with an admission-interest score (0–100%) and tier (Hot 70%+, Warm 40–69%, Cold below 40%), time on site, pages, visits, courses viewed. Click a row for the full journey and why they got that score.
- **Enquiry forms** – every form submission with interest score, status (new → contacted → demo booked → admitted / not interested), call and WhatsApp buttons, CSV export.
- **Book orders** – views, order attempts, orders and value per product; who viewed which book and who abandoned an order; order list with status (new → confirmed → paid → dispatched → delivered / cancelled), CSV export.
- **Books & notes** – add, edit, hide or delete products, with cover image upload.
- **Pages & traffic** – page views, average time and scroll depth per page, landing pages, sources, UTM campaigns, contact/social clicks, browsers.

A visitor's name, email and phone are known only after they fill an enquiry form or place an order. Their earlier anonymous visits on the same device are then linked to them. Visitors who never submit anything stay anonymous.

To track Instagram/WhatsApp/YouTube posts separately, add UTM tags to the links you share, e.g. `https://www.hgpaclasses.com/?utm_source=instagram&utm_campaign=ca-batch`.

## Demo on the client's current live site

`node server.mjs` also opens **http://localhost:4174**, a local copy of https://www.hgpaclasses.com
fetched live through this server, with the tracking added. Use it to show the client the dashboard working
on their own website (open it beside http://localhost:4173/admin/).

- Their pages, images, popup and Chaty buttons load from the live site; visits, time, scroll, course pages,
  popup opens and WhatsApp/call clicks are recorded in the dashboard.
- Their enquiry forms (Cognito Forms) are replaced in the demo by the same fields, so a submission becomes a
  lead in the dashboard and is **never sent to the institute**. Any other form post is blocked too.
- A "Demo preview" badge shows in the corner. It is for local demos only: do not put it on a public address.
- Change the port with `MIRROR_PORT`.

## Before going live
1. **Hosting**: the site now needs a server that runs Node.js (a VPS, Render, Railway, or a Hostinger/cPanel plan with Node.js support). Plain static hosting can no longer run the store, the enquiry storage or the dashboard. Run `node server.mjs` behind HTTPS and set `ADMIN_PASSWORD`. Keep `data/` on persistent storage.
2. **Products**: add the real books and notes in the dashboard's **Books & notes** tab. The website's Books & Notes page shows only what is added there.
3. **Enquiry emails**: get a free access key at https://web3forms.com (using the client's email) and paste it into `WEB3FORMS_KEY` in `public/assets/js/config.js`. Enquiries are always saved in the dashboard; the key also emails them. Until it is set, enquiries also open WhatsApp with the details filled in.
4. **Live Google reviews (optional)**: paste the Trustindex widget ID into `TRUSTINDEX_WIDGET_ID`.
5. **Logo & images**: the logo is loaded from the old WordPress site. Download it into `public/assets/img/` and update `SITE.logo` in `build.mjs` before WordPress is switched off.
6. After launch: submit `https://www.hgpaclasses.com/sitemap.xml` in Google Search Console (the existing verification tag is kept).

## SEO included
Unique titles and descriptions, canonical URLs, Open Graph/Twitter tags, JSON-LD (EducationalOrganization + LocalBusiness for 3 branches, Course, FAQPage, BreadcrumbList, VideoObject), sitemap.xml, robots.txt, 404 page, and 301 redirects from the old WordPress URLs (built into `server.mjs`; `.htaccess` and `_redirects` are also generated). Old URLs /about-us/, /contact-us/, /ca/, /cs/, /cma/, /12th/ are kept as-is.
