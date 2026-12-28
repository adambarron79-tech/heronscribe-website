# HeronScribe landing page

Deploys to Cloudflare Workers (with static assets) — Cloudflare's current
recommended path for sites like this as of 2026, replacing the older
Cloudflare Pages product for new projects.

## Structure
- `public/` — everything served to visitors: `index.html`, `styles.css`,
  `robots.txt`, `sitemap.xml`, `assets/` (logo, favicons,
  OG image, hero photo)
- `src/worker.js` — minimal Worker entry; serves everything from `public/`
  via the ASSETS binding. No form handling or user input.
- `wrangler.jsonc` — Worker configuration (name, static assets directory)

## Deploy — connected via GitHub (already set up)
This repo is connected to a Cloudflare Workers project via GitHub, so
**pushing to `main` auto-deploys**. No manual deploy command needed
day-to-day.

### One-time setup still required
1. **Connect the custom domain** — in the same Worker project → Settings →
   Domains & Routes → add `heronscribe.app`. Since the domain is already
   on this Cloudflare account, this should auto-configure.
2. **Point `app.heronscribe.app` at the existing gated platform (Render)**
   — a separate DNS record in the same Cloudflare zone, independent of
   this Worker.

### Manual deploy (only needed if you want to push without Git)
```
npm install -g wrangler
wrangler login
wrangler deploy
```

## SEO / sharing already wired in
- Open Graph + Twitter Card tags (needed for WhatsApp/Facebook link
  previews — directly relevant given the launch plan leans on peer sharing)
- `schema.org` SoftwareApplication structured data with both pricing tiers
- Canonical URL tag (`https://heronscribe.app/`)
- `robots.txt` + `sitemap.xml`
- Full favicon set (browser tab, iOS home screen)

## Still needs a decision from you
- **www vs non-www**: built assuming `heronscribe.app` (no www) is canonical
  throughout (OG tags, sitemap, structured data). If you'd rather `www.` be
  the primary, say so and every reference needs updating together, not
  piecemeal.
- **Cloudflare Web Analytics**: if you used the automatic-setup prompt
  from the dashboard, nothing else is needed — don't also add a manual
  beacon script, or analytics will double-count.

## Placeholders to revisit post-launch
Marked with `<!-- PLACEHOLDER -->` comments in `public/index.html`:
- **Guide section** copy — fine to refine as trial feedback comes in.
- **Proof section** — currently a generic line; per the pre-launch
  checklist, this needs named practices (Jess Chi / Heidi Hunter / Adrian
  Vecchio) confirmed BEFORE any press link goes out.
- **Demo video** — currently an icon placeholder; swap in a real embed
  once a demo recording exists.

Footer legal links point at the live app pages:
`https://app.heronscribe.app/legal/privacy-policy-2026-10-29.html` and
`https://app.heronscribe.app/legal/terms-of-service-2026-11-02.html`.
Never link `terms-of-use.html` (older, not current). When the app publishes
a new version, update both links here and in `public/index.html`. No
analytics or cookies until the solicitor confirms the Privacy Policy covers
website visitors.

## Dev mode (current)
Site is served at the workers.dev URL only and is hidden from search engines
(`noindex` meta tag in `index.html` + `Disallow: /` in `robots.txt`).
**At launch:** delete the noindex line, restore the live robots.txt, then attach
`heronscribe.app` under Domains & Routes.

## Go-live (after solicitor approval)
`launch/` is not served (only `public/` is). Contents:
- `go-live.ps1` removes the noindex tag, installs the live `robots.txt`, commits and pushes.
  Run from the repo folder: `powershell -ExecutionPolicy Bypass -File .\launch\go-live.ps1`
- `robots.live.txt` live robots file (used by the script)
- `video-embed.html` replaces the video placeholder once Hugh's video is uploaded
Full order of steps: see the Go-Live Checklist document.


## Contact lens prescribing survey (unlisted)
- Page: `public/cl-survey.html` → https://heronscribe.app/cl-survey (noindex; not linked from the site or sitemap; shared by email with invited clinicians).
- Endpoint: `POST /api/survey` in `src/worker.js` validates the answers (lens ids L01–L99, short free text, optional name) and saves them through the insert-only database function `save_cl_survey()`, using the same `SUPABASE_URL` / `SUPABASE_KEY` Worker secrets as the Paperwork Check.
- Database: run `db/2026-12-07_cl_survey_responses.sql` once in the website Supabase project's SQL editor. Read results by pasting `db/cl_survey_results.sql` into the SQL editor (hidden until 3 or more replies).

## User feedback survey and before-and-after check
- `/feedback` (`public/feedback.html`): seven questions for HeronScribe users, linked from the home page. Saved with no name or email by `POST /api/feedback`.
- `/check`: after a result, visitors can keep a personal link such as `/check#after=10-2-16`. Opening it 30 days later shows both results side by side. The first answers live only in that link; the finished pair is saved anonymously by `POST /api/check`.
- Links to use: new users `https://heronscribe.app/check?src=new-user`; survey `https://heronscribe.app/feedback`.
- Database: run `db/2026-12-28_feedback_and_pairs.sql` once in the website Supabase project BEFORE merging. Results: `db/feedback_and_pairs_results.sql`.
