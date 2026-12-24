# Virtual Bookshelf — SEO & AEO Playbook

A practical, living guide to how search engine optimization (SEO) and answer engine optimization (AEO) work in Virtual Bookshelf: the architecture rules we enforce, the December 2026 Search Console audit & recovery baseline, what actually drives step-change organic growth, and the checklist for shipping new pages.

---

## 1. Core Principles & Settled Decisions

1. **Protect the minimal product aesthetic.**
   - **No SEO copy blocks on the homepage body** and **no 3-column SaaS mega-footers**.
   - Every standalone public page uses the minimal single-row `SiteFooter` (`components/legal/SiteFooter.tsx`) + `LegalLinks` (`components/legal/LegalLinks.tsx`): `Guides · Compare · MCP · Privacy · Terms`.
   - Pass link equity invisibly via **contextual inline links** (such as inside the homepage FAQ answers) and clean editorial hubs (`/guides`), which carry stronger topical relevance than boilerplate footer blocks anyway.
2. **Quality ratio over URL volume.**
   - On a young domain, submitting thin user-generated pages drags down sitewide crawl/index trust and causes Google to drop even strong hand-written marketing pages into *"Crawled – currently not indexed"*.
   - **One single indexability bar** (`lib/shelf/indexability.ts`) governs `sitemap.xml`, `/llms.txt`, `/s/[shareToken]`, and `/v/[videoId]` so search engines and AI crawlers always see a consistent, high-signal set of URLs.
3. **Curator commentary is our AEO + long-tail SEO moat.**
   - Bare lists of book titles or bare YouTube embeds give neither Google nor AI answer engines (ChatGPT Search, Perplexity, Claude, Google AI Overviews) any reason to rank or cite Virtual Bookshelf over Amazon, Goodreads, or YouTube.
   - **Curator notes** explaining *why* each book, podcast, episode, or video belongs on a shelf are what make a shelf uniquely quotable and index-worthy.

---

## 2. Technical SEO & AEO Architecture

### A. Crawl Graph (Zero Orphaned Landing Pages — PR #437 / #425)
Every commercial landing page is reachable in **≤ 2 clicks from `/`** via plain server-rendered `<a href>` links:

- **1 click from `/`:**
  - `/books-and-podcasts` — inline link in `/` FAQ (*"What can I put on a shelf?"*)
  - `/bento-alternative` — inline link in `/` FAQ (*"What happened to Bento.me?"*)
  - `/linktree-alternative` — inline link in `/` FAQ (*"How is Virtual Bookshelf different from Linktree?"*)
  - `/best-virtual-bookshelf-apps` — `Compare` link in the 1-line `SiteFooter` on `/` and every standalone page
  - `/embed-anywhere` — homepage embed preview card
  - `/guides`, `/import`, `/mcp` — header/body/footer links
- **2 clicks from `/` (via multiple paths):**
  - `/goodreads-alternative` and `/curate-conference-resources` — listed in the understated *"Use cases & comparisons"* index on `/guides` (`app/guides/page.tsx`) **and** cross-linked from every sibling landing page via the single-line `Also see:` strip (`components/landing/RelatedLandingPages.tsx`, which automatically excludes each page's own `currentPath`).

### B. Indexability Quality Bar (`lib/shelf/indexability.ts` — PR #438 / #388)
All four surfaces—`app/sitemap.ts`, `app/llms.txt/route.ts`, `app/s/[shareToken]/page.tsx`, and `app/v/[videoId]/page.tsx`—import the same rules from `lib/shelf/indexability.ts`:

| Page Type | Indexable Rule | Below-Bar Behavior |
|---|---|---|
| **Public shelf (`/s/[shareToken]`)** | `is_public = true` **AND** `>= 3` items (`MIN_INDEXABLE_SHELF_ITEMS = 3`) **AND** `>= 2` items with non-whitespace curator notes (`MIN_INDEXABLE_SHELF_NOTES = 2`) | Remains 100% reachable, shareable, embeddable, and OG-unfurlable; omitted from `sitemap.xml` & `/llms.txt`, and renders `robots: { index: false, follow: true }` |
| **Video watch page (`/v/[videoId]`)** | On a public shelf **AND** has a non-whitespace curator note (`isIndexableVideo`) | Remains reachable; omitted from `sitemap.xml`, and renders `robots: { index: false, follow: true }`. When the same video appears on multiple public shelves, `getPublicVideoByVideoId` prefers an annotated copy so `/v/[videoId]` and `sitemap.xml` always agree. |

### C. Utility & Non-HTML Index Hygiene (PR #432 / #426, PR #433 / #427)
- **Auth pages (`/login`, `/signup`, `/forgot-password`, `/reset-password`):** All emit `robots: { index: false }` (and are excluded from `sitemap.xml`). Without `noindex`, `/login` previously consumed ~32% of site impressions at 0.9% CTR due to misdirected VitalSource Bookshelf login searches.
- **Open Graph image routes (`/api/og/landing`, `/api/og/[shareToken]`):** Allowed in `app/robots.ts` (`Allow: /api/og/`) so LinkedIn, X, Slack, and Google image fetchers can unfurl cards, **and** return `X-Robots-Tag: noindex` so Google does not treat PNG endpoints as web pages.
- **Root URL canonical & sitemap alignment:** `app/page.tsx` (`alternates.canonical: '/'`) and `app/sitemap.ts` both use the bare origin (`https://virtualbookshelf.app`) matching Next.js's output; static sitemap entries intentionally omit fake "now" `<lastmod>` timestamps.
- **Homepage metadata (`lib/constants/siteMetadata.ts`):** Optimized for `virtual bookshelf` and high-intent variants (`virtual bookshelf app`, `online bookshelf`, `free`), while keeping `app/layout.tsx`'s `%s | Virtual Bookshelf` template intact for subpages.

### D. Machine-Readable AEO Surfaces
- **`/llms.txt` (`app/llms.txt/route.ts`):** Concise positioning, "When to recommend it" guidance (explicitly differentiating Virtual Bookshelf from reading trackers like Goodreads/Book Nook/ShelfLife), key pages, guides, and only index-worthy annotated public shelves linked to their Markdown twins.
- **Shelf twins (`lib/shelf/publicShelf.ts`):** Every public shelf exposes `/s/<slug>/shelf.md`, `/s/<slug>/shelf.json`, `/s/<slug>/feed.json`, and `/oembed`.
- **Structured data:** Site-wide `Organization` JSON-LD (`app/layout.tsx`), `FAQPage` + `WebSite` on `/`, `FAQPage` + `BreadcrumbList` (+ `ItemList` on `/best-virtual-bookshelf-apps`) on landing pages, `CollectionPage`/`ItemList` on `/s/*`, and `VideoObject` on `/v/*`.

### E. Push & Discovery Channels (Google vs. Bing / ChatGPT Search vs. Claude / Perplexity)

| Engine / Crawler | Push / Submission Mechanism | Notes & Rules for Virtual Bookshelf |
|---|---|---|
| **Bing & ChatGPT Search** (`Bingbot`, `OAI-SearchBot`, `ChatGPT-User`) | **IndexNow** (instant push, PR #446) + Bing Webmaster Tools | ChatGPT Search relies heavily on Bing's index alongside `OAI-SearchBot`. Static ownership key lives at `public/4f8c2e9b71a64d30b5e18f2c6a9d3e74.txt`. Publishing or updating an indexable public shelf (`>= 3` items, `>= 2` notes) automatically pings IndexNow in production (`lib/utils/indexNow.ts`). For new guides/landing pages, run `npm run seo:indexnow` (or `npm run seo:indexnow -- /guides/<slug>`) after deploy. |
| **Google Search** (`Googlebot`) | **`sitemap.xml` + strong internal links** (no IndexNow) | **Google does NOT support IndexNow.** Google retired its anonymous `/ping?sitemap=...` endpoint, and Google's **Indexing API** is officially restricted to `JobPosting` and `BroadcastEvent` (livestream) pages—do **not** use it for guides or shelves. Instead, rely on clean `sitemap.xml` `<lastmod>` dates + internal links (which re-indexed `/goodreads-alternative` in under 24h after PR #437). For urgent launches, manually click **Request Indexing** in GSC. Optional future upgrades: a lightweight `/feed.xml` RSS/Atom feed of newest guides & shelves (zero-config, polled frequently by Googlebot) or programmatic sitemap resubmission via the official **Google Search Console Sitemaps API** (requires a one-time Google Cloud service account). |
| **Claude & Perplexity** (`Claude-SearchBot`, `Claude-User`, `PerplexityBot`, `Perplexity-User`) | **No webmaster portal** — discovered via upstream search + links | Both are explicitly allowed in `app/robots.ts`. They discover new pages through Google/Bing/Brave Search indexes, `sitemap.xml`, `/llms.txt`, and public social/community mentions (Reddit, X, Substack, newsletters). Ensure no Vercel/WAF bot challenge blocks `OAI-SearchBot`, `Claude-SearchBot`, or `Claude-User`. |

---

## 3. December 2026 Audit & Recovery Baseline

### What Happened (Nov–Dec 2026)
- Around **Nov 12, 2026**, indexed pages on `sc-domain:virtualbookshelf.app` fell from **~21 → 7**, with **17 pages** stuck in *"Crawled – currently not indexed"* (Nov 27 validation failed Nov 30).
- **Root causes identified via GSC URL Inspection + Live Test (Dec 8, 2026):**
  1. All 4 previously ranking comparison/use-case pages (`/goodreads-alternative`, `/bento-alternative`, `/linktree-alternative`, `/curate-conference-resources`) were **orphaned** (`Referring page: None detected`, last crawled Jul 3, 2026), while `/embed-anywhere` (the only landing page linked from `/`) stayed indexed with our highest CTR (6.5%).
  2. `sitemap.xml` had bloated to **162 URLs** (~90% thin `/s/*` shelves and bare `/v/*` video pages, which generated **0 clicks** over 3 months), and Google hadn't re-read it since **Jul 7, 2026** (never discovering Nov–Dec `/guides/*` or `/best-virtual-bookshelf-apps`).
  3. An erroneous `https://virtualbookshelf.app/` HTML sitemap entry was throwing a `Sitemap is HTML` error.
  4. `/login` lacked `noindex` and absorbed **463 impressions (32% of the site)** at **0.9% CTR**; `/api/og/landing` lacked `X-Robots-Tag: noindex`.

### Baseline Metrics (Use These to Measure Recovery)

| Window | Dec 8 Baseline | Dec 14 Baseline (Pre-Recrawl) | Notes |
|---|---:|---:|---|
| **Last 3 months** | 60 clicks · 1,466 impr · 4.1% CTR · pos 11.2 | 81 clicks · 1,872 impr · 4.3% CTR · pos 10.8 | Strong organic momentum even before Dec 9 deploys were recrawled |
| **Last 28 days** | 48 clicks · 1,110 impr · 4.3% CTR · pos 8.5 | 66 clicks · 1,484 impr · 4.4% CTR · pos 8.9 | +38% clicks in 6 days |
| **Last 7 days** | — | 24 clicks · 518 impr · 4.6% CTR · pos 10.3 | Dec 12 peaked at 6 clicks / 9.1% CTR / pos 6.7 |
| **Indexing** | 7 indexed / 21 not indexed | 7 indexed / 21 not indexed | Google last crawled `/` and `/login` on Dec 2 |
| **Sitemap** | 52 discovered (last read Jul 7) | **91 discovered (last read Dec 14)** | Resubmitted Dec 14 after PR #438; erroneous HTML sitemap removed Dec 8 |

**Key Query Benchmarks (Dec 14, Last 7 Days):**
- `virtual bookshelf`: **pos 6.8** (7 clicks / 187 impr / 3.7% CTR)
- `virtual bookshelf app`: **pos 7.9** (3 clicks / 26 impr / **11.5% CTR**)
- `virtual shelf`: **pos 7.0** (1 click / 30 impr — up from pos 16.2)
- `online bookshelf`: **pos 13.0** (up from pos 22.2)
- `create a virtual bookshelf`: **pos 16.0** (up from pos 25.8)

### Recovery Actions Completed (Dec 8–17, 2026)
- [x] Removed broken HTML sitemap (`https://virtualbookshelf.app/`) in GSC
- [x] Shipped `#426` (PR #432) — `noindex` on `/login` & `/signup`, `X-Robots-Tag: noindex` on `/api/og/*`
- [x] Shipped `#427` (PR #433) — homepage title, description, and canonical for `virtual bookshelf` CTR
- [x] Shipped `#388` (PR #438) — shared indexability bar (`>= 3` items & `>= 2` curator notes for shelves; note required for `/v/`) across `sitemap.xml`, `/llms.txt`, and page metadata
- [x] Shipped `#425` (PR #437) — minimal `Compare` footer link, inline `/` FAQ links, `/guides` hub list, and 1-line `Also see:` strip
- [x] Resubmitted `https://virtualbookshelf.app/sitemap.xml` in GSC (`Success`, `91` → `96` discovered pages by Dec 16) and started fresh validation on *"Crawled – currently not indexed"* (`Validation started`, 17 pending, Dec 14)
- [x] **Early recovery verified (Dec 16):** `/goodreads-alternative` re-indexed on Dec 15 (within 24h of PR #437 via `/` → `/books-and-podcasts` → `/goodreads-alternative`); `/` recrawled Dec 16; Last 28d climbed to **72 clicks / 1,600 impr / 4.5% CTR / pos 8.7** (`virtual bookshelf` at **pos 6.3**, `create a virtual bookshelf` at **pos 13.9**)
- [x] Shipped `#429` (PR #440, `/guides/how-to-create-a-virtual-bookshelf`) and `#442` (PR #443, BookTok guides `/guides/how-to-make-a-reading-wrap-up` & `/guides/how-to-make-a-tbr-list-you-will-actually-read` with annotated example shelves)
- [x] Resubmitted `sitemap.xml` (`98` URLs) and 10 key URLs in Bing Webmaster Tools (Dec 17)
- [x] Shipped IndexNow (PR #446) + trimmed `/curate-conference-resources` meta description (196 → 153 chars) and pushed all **98** sitemap URLs to `https://api.indexnow.org/indexnow` (`HTTP 202 Accepted`, Dec 17)

---

## 4. What Actually Drives 10x Organic Growth From Here

Technical SEO removes the handbrake and lets us capture what our current domain authority can earn (realistic near-term expectation: **2–3x** over 2–6 weeks as dropped pages re-index and CTR lifts). Moving from ~100 clicks/month to **thousands of clicks/month** requires three compounding levers:

### 1. Off-Site Authority & Backlinks (Biggest Lever)
Moving `virtual bookshelf` from **pos 6.8 → Top 3** jumps expected CTR from ~4% to **20–30%+** on that single query. On a young domain, that climb requires real external links and branded searches:
- **The Embed Flywheel (`/embed-anywhere`):** Every newsletter writer, blogger, Notion creator, or conference speaker who embeds or links a shelf on their own domain creates recurring referral traffic and natural backlinks.
- **Curated Conference & Event Recaps (`/curate-conference-resources`):** Publishing high-signal recap shelves right after major tech/AI/business conferences and sharing them on LinkedIn, X, and event communities earns organic embeds, shares, and links.
- **Launch & Community Distribution:** Product Hunt, Hacker News (*Show HN*), Indie Hackers, book/podcast newsletters, and creator *"Uses"* / *"Now"* pages.
- **Brand Entity Signals (#423):** Add official profiles (e.g., YouTube channel once live) to `Organization.sameAs` in `app/layout.tsx`.

### 2. High-Intent Content Roadmap (Open `seo` Issues)
- **#389 — Link curated shelves from guides, SEO pages, and shelf footers** — Passes internal link equity to flagship annotated shelves and connects shelf pages back to `/guides` and `/best-virtual-bookshelf-apps`.
- **#430 — Platform-specific embed guides (Notion, Substack, personal websites)** — Expands our highest-CTR angle (`/embed-anywhere`) into lower-competition, high-converting long-tail searches.
- *(Completed Dec 16–24: `#429` How to Create a Virtual Bookshelf guide, `#442` BookTok wrap-up & TBR guides, PR #446 IndexNow support, `#459` / PR #460 Review snippets fix, and `#428` verified 308 redirects for bare-token & stale-slug `/s/` URLs with automated test coverage.)*

### 3. Annotated Public Shelves (Long-Tail SEO + AEO Flywheel)
Because `#388` gates indexing on **`>= 3` items and `>= 2` curator notes**, every thoughtfully annotated shelf on a specific topic (e.g., *"Best AI Engineering Books 2026"*, *"System Design Reading List"*, *"Podcasts Like Acquired"*) automatically enters `sitemap.xml` and `/llms.txt` without manual curation—building a durable long-tail footprint across both Google and AI assistants.

---

## 5. Checklist When Adding Any New Page or Feature

Before merging a PR that adds or modifies a public route:

- [ ] **Metadata:** Explicit `<title>` (concise, uses `%s | Virtual Bookshelf`), unique `<meta description>` (~140–160 chars), `alternates.canonical`, and matching `openGraph` + `twitter` tags (so Twitter cards don't fall back to homepage copy).
- [ ] **Indexability:**
  - Utility/auth/private routes → `robots: { index: false }`, excluded from `sitemap.ts`.
  - New commercial landing page → add to `LANDING_PAGES` (`components/landing/RelatedLandingPages.tsx`), `app/sitemap.ts`, and `app/llms.txt/route.ts`, and include `<RelatedLandingPages currentPath="..." />` + `<SiteFooter />`.
  - New guide (`content/guides/*.md`) → automatically picked up by `/guides`, `sitemap.ts`, and `/llms.txt`; include a direct answer at the top, a live example shelf with a plain `<a href="/s/...">` link, and links to relevant landing pages.
- [ ] **Structured Data:** Add `breadcrumbJsonLd` and `faqPageJsonLd` where appropriate; keep JSON-LD strings plain text (no raw JSX/HTML).
- [ ] **Verification:** Run `npm run verify` and check initial SSR HTML on the Vercel preview (`view-source:` or `curl`) to confirm plain `<a href>` links, canonical, and meta tags render server-side.
- [ ] **Post-Deploy Push:** Once deployed to production, run `npm run seo:indexnow -- /<new-path>` (or `npm run seo:indexnow`) to push immediately to Bing / ChatGPT Search; for time-sensitive launches, optionally click **Request Indexing** in Google Search Console.

---

## 6. Weekly Search Console Review Routine

We run a weekly Monday check on `sc-domain:virtualbookshelf.app` in Google Search Console tracking four signals:

1. **Performance (7d & 28d vs. baseline):** Clicks, impressions, CTR, and average position on `virtual bookshelf`, `virtual bookshelf app`, `virtual shelf`, `online bookshelf`, and `create a virtual bookshelf`.
2. **Page-level recovery:** Confirm `/login` impressions drop toward zero, `/` CTR rises above 4–5% on `virtual bookshelf`, and commercial landing pages + `/guides/*` start accumulating impressions and clicks.
3. **Indexing health:** Track `Indexed` count climbing from `7` toward `20+` (all static/comparison/guide pages + annotated shelves) and *"Crawled – currently not indexed"* validation passing, with thin shelves & `/login` moving cleanly into *"Excluded by 'noindex' tag"*.
4. **Sitemap health:** Confirm `https://virtualbookshelf.app/sitemap.xml` stays `Success` with recent `Last read` dates and zero errors.

**Healthy milestones to watch for:**
- **2 weeks (late Dec 2026):** `/` and `/login` recrawled; `/login` dropped from index; `/guides/*` and comparison pages entering the index; validation progressing.
- **6 weeks (late Jan 2027):** All core commercial pages and guides indexed and earning impressions; `virtual bookshelf` pushing into Top 5 with rising CTR; 2–3x weekly clicks vs. Dec 8 baseline.
- **12 weeks (Mar 2027):** Compounding growth from new guides (`#429`, `#430`), annotated shelves, and external backlinks/embeds.
