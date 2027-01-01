# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run setup        # Fresh checkout or worktree: npm ci, Playwright Chromium, link .env.local, check env
npm run test:all     # Unit tests, lint, then public Playwright tests
npm run dev          # Start development server
npm run build        # Production build
npm run lint         # ESLint
npm run typecheck    # tsc --noEmit
npm run verify       # Typecheck, lint and unit tests. The definition of done
npm run test         # Vitest in watch mode
npm run test:run     # Single run (CI)
npm run test:ci      # With coverage report

# Run a single test file
npm run test -- --run path/to/Component.test.tsx

# Run tests matching a pattern
npm run test:run -- --grep "ItemCard"
```

## Definition of done

A change is done when `npm run verify` is green and its output is pasted in the PR (see `.github/pull_request_template.md`). CI runs the same command. For UI or route changes, also check the Vercel preview and say what you looked at. One branch and one PR per issue; the PR body says `Closes #N`.

Branch from `main`. The old `next` integration branch is retired (`docs/decisions/0004-retire-integration-branch.md`). Previews share the Neon `dev` database; if your PR adds a migration or changes the schema, tick **Database change** in the PR description so its preview gets its own branch (`docs/process/PREVIEW_DATABASES.md`).

Safety rules and what enforces each one are in `docs/AGENT_SAFETY.md`. If a rule blocks you, stop and ask; don't work around it.

## Agent testing

Run `npm run setup` first in any new checkout or worktree. Worktrees often have stale `node_modules`, and gitignored `.env.local` isn't copied into them; setup fixes both (it links the main checkout's `.env.local`). The first run may download Playwright's Chromium.

- **Unit tests** (`npm run test:run`) need no database or env vars; `test/setup.ts` mocks them.
- **Database-backed tests** (`*.integration.test.ts`) run the real queries and migrations on PGlite, a real Postgres engine inside the test process. No network or credentials. When you add or change SQL in `lib/db/queries.ts` or a migration, add a case to `lib/db/queries.integration.test.ts` (`test/utils/pgliteClient.ts` explains how). They are part of `npm run verify`.
- **Outside APIs:** set `EXTERNAL_APIS=mock` and Google Books, Spotify, YouTube and Microlink return fixed results with no network request (`lib/api/mockMode.ts`, fixtures in `lib/api/mockFixtures.ts`). A query containing "nothing" returns no results. It cannot turn on in production.
- **Public e2e** (`npm run e2e:public`) starts `npm run dev` (or reuses one on port 3000) and checks the signed-out pages. Point it at a deployment with `PLAYWRIGHT_BASE_URL`.
- **Signed-in e2e** (`npm run e2e`) creates a test user and shelf in whatever database the dev server uses.
- **Database:** `.env.local` points `DATABASE_URL` at a schema-only Neon `dev` branch, never production. Migrations, seeds and e2e seeding refuse the production database unless `MIGRATE_ALLOW_PROD=1`, `SEED_ALLOW_PROD=1` or `E2E_ALLOW_PROD=1` is set (`lib/db/prodGuard.ts`). Don't set these unless the user asks for a production change.
- **Previews:** Vercel previews use the Neon `dev` branch, or their own branch for PRs marked as database changes (`BOOKSHELF_DATABASE_URL`, see `lib/db/client.ts` and `docs/process/PREVIEW_DATABASES.md`). Vercel's Development environment points at `dev`, so `vercel env pull` is safe.

## Architecture Overview

**Virtual Bookshelf** is a Next.js 16 (App Router) full-stack app for curating and sharing collections of books, podcasts, music, videos, and links in styled "shelves."

**Tech stack:** React 19, TypeScript (strict), Tailwind CSS 4, PostgreSQL via Neon Serverless, Better Auth (bcrypt password hashes), @dnd-kit for drag-and-drop, Vitest + Testing Library.

### Key Directories

- `app/api/` — Route handlers (auth, shelf, items, search, import, og)
- `app/dashboard/`, `app/shelf/[shelfId]/` — Authenticated pages
- `app/s/[shareToken]/`, `app/embed/[shareToken]/` — Public/embeddable shelf views
- `components/shelf/` — Core shelf UI (ItemCard, ShelfGrid, AddItemForm, ItemModal, ShareModal)
- `lib/types/shelf.ts` — **All** shared TypeScript types (single source of truth)
- `lib/db/queries.ts` — All database queries, organized by entity
- `lib/db/client.ts` — Neon client with lazy initialization (avoids build-time errors)
- `lib/auth/config.ts` — Better Auth configuration, mounted at `/api/auth/[...all]`; `lib/auth/session.ts` has `getCurrentUser()` for server code; `lib/auth/client.ts` is the browser client
- `lib/contexts/ShelfContext.tsx` — React context to reduce prop drilling in shelf components
- `lib/email/send.ts` — `sendEmail` / `sendEmailInBackground`, the only way to send email (Resend)
- `lib/utils/` — validation, password (bcrypt), logger, rateLimit, env
- `lib/constants/errors.ts` — Centralized error message strings
- `lib/shelf/publicShelf.ts` — The public shelf document. **Every** public, machine-readable view of a shelf is built from it through a field allowlist (`docs/spec/SHELF_FORMAT.md`)
- `lib/utils/itemIdentity.ts` — Canonical identifiers for items (`source`, `source_id`), derived from URLs
- `docs/architecture/` — Architecture home: `OVERVIEW.md` (system as it is today, update it with your change), `proposals/` (ideas being worked out); see its `README.md`
- `docs/architecture/PATTERNS.md` — Detailed code patterns reference
- `docs/architecture/ANTI_PATTERNS.md` — Patterns to avoid

### State Management

The primary global state mechanism is **`ShelfContext`** (`lib/contexts/ShelfContext.tsx`), which distributes `editMode`, `onDeleteItem`, `onEditNote`, and `onItemClick` to avoid prop drilling through `ShelfGrid → ItemCard` layers.

- `useShelf()` — returns context or null (safe, backwards-compatible)
- `useShelfRequired()` — throws if used outside `ShelfProvider` (strict)

Sessions are Better Auth sessions in the `auth_sessions` table, read through an HTTP-only cookie (7-day expiry). Sign-in is by username (Better Auth username plugin) or Google. All other state is local `useState`.

### API Route Pattern

Every route handler follows: authenticate → parse body → validate → authorize → business logic → respond `{ success: true, data }` or `{ success: false, error }`. Use `createLogger('ContextName')` from `lib/utils/logger.ts` and error constants from `lib/constants/errors.ts`.

### Database Pattern

All queries are in `lib/db/queries.ts`. Always use `sql\`...\`` tagged template literals (Neon auto-parameterizes — never interpolate strings directly). Return types: `Promise<Entity | null>` for single records, `Promise<Entity[]>` for lists.

### Item Types

`type ItemType = 'book' | 'podcast' | 'music' | 'podcast_episode' | 'video' | 'link'`

### Testing Patterns

Tests colocate with source: `ComponentName.test.tsx`. Each test file uses:
1. `vi.mock(...)` section at the top
2. `createMockItem/createMockShelf/createMockUser` helper functions with `overrides` spread
3. A `renderComponent(props?)` wrapper function
4. `describe` blocks for Rendering / Interactions / Edge Cases

The `test/setup.ts` polyfills `TextEncoder/TextDecoder` for jose and mocks `next/headers` cookies.

### Environment Variables

Required: `DATABASE_URL`, `BETTER_AUTH_SECRET`, `RESEND_API_KEY` (production; elsewhere optional, and email only goes to `EMAIL_ALLOWLIST`), `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `YOUTUBE_API_KEY`, `NEXT_PUBLIC_BASE_URL`. `SESSION_SECRET` and `GOOGLE_REDIRECT_URI` are no longer read by sign-in since #267 and go in #269. The Google callback is `<base URL>/api/auth/callback/google`.

Coming with the Better Auth cutover (#267): `BETTER_AUTH_SECRET` (32+ random characters). Better Auth's Google callback is `<NEXT_PUBLIC_BASE_URL>/api/auth/callback/google`.

Optional: `ADMIN_EMAILS` — comma-separated emails allowed to view `/admin` (signup/attribution dashboard). Unset means nobody can.

Optional: `SIGNUP_NOTIFY_EMAIL` — one address that gets a short email for every new signup (email or Google), sent from the user-create hook in `lib/auth/config.ts`. Unset means no notification. Outside production it is only delivered if the address is also in `EMAIL_ALLOWLIST`.

The build requires mock env vars to be set (see `.github/workflows/test.yml`).
