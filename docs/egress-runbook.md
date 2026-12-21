# Supabase Egress Runbook — BIS (finalBIS)

_Last updated: 2026-12-21. Project: `project BIS Project`
(ref `uoxtbrioyjrmbeeabncw`, eu-west-1). Free-tier egress budget: 5 GB/month.
Measured blowout before the fix: **7.88 GB**.

## Root cause (found 2026-12-21)

`GET /api/sync/version` — the live-sync fingerprint polled by every open
tab/PWA/TMA (`frontend/src/utils/liveSync.js`, every 20s while visible) —
downloaded **every row of 8 tables** from Supabase on every poll and hashed
them in Node:

| Table | Rows (2026-12-21) |
|---|---|
| students | 360 |
| student_requests | 43 |
| classes | 14 |
| class_staff | 22 |
| class_subjects | 154 |
| assessments | 196 |
| assessment_marks | 3,909 |
| marksheets | 2,148 |

≈ **1.4 MB per poll** (assessment_marks + marksheets dominate and grow every
term) × 180 polls/hour ≈ **250 MB/hour per visible tab**. Neither caching
layer helped this endpoint: the frontend sent `Cache-Control: no-cache`
(bypassing the backend cache) and responses are `no-store` by design.

## Fix (this branch — grace period over, proceeded)

1. **Migration `036_sync_version_rpc.sql`** — new Postgres function
   `public.sync_version(p_school_id)` computing the *same* per-table
   fingerprints (same fields, 16-char digests) inside the database.
   Response ≈ **300 bytes**. Applied live to production; verified:
   stable across calls, and a marks change inside a rolled-back
   transaction flipped `assessment_marks_version` as expected.
2. **`backend/controllers/sync.controller.js`** — RPC-first with the old
   full-scan implementation kept as fallback (un-migrated environments +
   offline tests). Results cached per school for 15s single-flight, so a
   burst of tab polls coalesces into one DB hit per instance.
3. **`backend/middleware/apiCache.js`** — `/api/sync/` excluded from the
   generic 10-min backend cache (its own 15s cache applies instead;
   10-min staleness would break live sync). All other `/api/*` GETs keep
   the PR #217 caching.
4. **`frontend/src/utils/liveSync.js`** — dropped the
   `Cache-Control: no-cache` request header (now `cache: 'no-store'`,
   which stops browser caching without bypassing the server cache).

Combined with PRs #216 (frontend cacheKey/cacheTtl) and #217 (backend
response cache), expected poll egress drops by ~4,000×. Worst-case
cross-device sync latency becomes ~15s (server cache) + 20s (poll) ≈ 35s.

## Monitoring (do this after merge deploys)

1. Supabase Dashboard → project BIS → **Reports/Usage → API egress**.
   Check daily for 3 days, then weekly. The daily slope should flatten
   dramatically compared with the 7.88 GB month.
2. Quick sanity check: open the app, wait 1 minute, then
   Dashboard → Logs → API. Sync calls should be the tiny
   `POST /rest/v1/rpc/sync_version` responses, not 8 large `GET`s.
3. If egress still trends over 5 GB/month after two weekly checks, the
   next-largest sources in order are:
   - `PublicStudents.js` / `data/classes.js` — 30s polls that still send
     `Cache-Control: no-cache`, bypassing the backend cache (public
     kiosk pages). Candidate: drop `no-cache`, accept ≤10-min staleness.
   - Dashboard `useLiveApi` polls (30–60s) — already backend-cached.
   - `Messages.js` 30s reload, `NotificationBell` 60s — user-specific,
     backend-cached (10-min TTL tradeoff already accepted in PR #217).

## Decisions NOT taken (and why)

- **Cloudflare in front of the API:** rejected for `/api/*`. Responses are
  authenticated and partly per-user (dashboard/me, my timetable, threads);
  a shared CDN cache keyed by URL can leak one user's payload to another.
  Static assets already sit on Vercel's CDN. Revisit only for static-only
  caching if a custom domain is ever bought.
- **AletCloud migration:** still deferred. Would require replacing Supabase
  Auth, the PostgREST client, and Storage, and losing realtime — weeks of
  rework + ongoing DevOps for a charity project, to save egress that the
  RPC fix removes at the source for free.
- **Supabase Pro ($25/mo, 250 GB egress):** the fallback if monitoring
  still breaches. Cheaper and safer than migrating; decide only on
  measured data after this fix has had 1–2 weeks to prove itself.

## Known pre-existing issue (unrelated)

The backend test suite has failures on `main` that pre-date this change
(52 in `tests/*.test.js`; CI backend job was already red on PR #217 —
verified identical failures with/without this branch via `git stash`).
The sync suite (`tests/liveSync.test.js`, 5/5) and frontend
liveSync/useLiveApi suites pass. Fixing the red suite is separate work.

## Done since first writing

- **Mr. Binyam (Music Teacher)**: executed 2026-12-21 as migration
  `037_binyam_music_teacher` (SQL equivalent of the PR #214 script).
  Account `binyam@bisnoc.local` (`subject_teacher`, active) now holds the
  7 Music seats transferred from "Music Teacher 1" (Year 3 Blue/Yellow;
  Year 4 Magenta/Orange/Red/Violet/Yellow), whose account was deactivated,
  not deleted. Sena Elias Tasisa's 7 Music classes were not touched.
  First password is the shared staff starter password — change on first
  login under Settings.
