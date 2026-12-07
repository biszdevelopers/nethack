# nethack

The BIBS · C Network Hackathon application, focused on **team creation and management**, **judging**, and **showcase**. Built with Nuxt 4, Vue 3, Nuxt UI, PostgreSQL/Drizzle, and basis-auth OIDC.

## Application scope

- `/dashboard`: team overview, invitations, and the current project.
- `/dashboard/teams`: create a team, rename it, invite members, revoke invitations, or leave/remove members.
- `/dashboard/general`: edit and submit the team's project, demo/repository URLs, pathway, and AI-use disclosure.
- `/judging`, `/judging/continue`, `/judging/history/:seasonId`: authorized judging, draft recovery, immutable rubrics, finalized evaluations, and history.
- `/showcase`, `/showcase/signal`, `/showcase/beneath-the-surface`, `/showcase/seasons/:id`: public featured projects and season archives. `/` is the home page with the announcement, schedule, countdowns, and theme. Its reactive document title is registered after season data initializes.

The moderator portal, hosted wiki/docs routes, peer voting, profile editor/directory, standalone results/rules/contributing pages, Graph integration, media management, and debug/AI tools have been removed along with their API endpoints. Login, logout, session verification, public avatars, team invitations, project submission, season reads, and rubric reads remain because the retained features use them. Judging progress is now `GET /api/judging/summary`; `/api/ballot/*` has been removed.

## Setup

Use Node.js 24 or newer, or Bun 1.3.14, with PostgreSQL. The sibling `../basis-schema/src` workspace is required by the shared authentication/API contracts.

```bash
bun install
cp .env.example .env
bun run dev --https
```

Configure `DATABASE_URL`, `BASIS_AUTH_COOKIE_SECRET` (at least 32 bytes), `BASIS_AUTH_ISSUER`, `BASIS_AUTH_CLIENT_ID`, `BASIS_AUTH_CLIENT_SECRET`, and `BASIS_AUTH_RESOURCE`. Set `CURRENT_URL_ORIGIN` to the public app origin and register its `/api/auth/basis/callback` URL with basis-auth. Backchannel registration at `/api/auth/basis/backchannel` is optional; apps without it receive shorter-lived access tokens. Configure `BASIS_AUTH_RESOURCE_SECRET` and `BASIS_AUTH_BACKCHANNEL_URL` only when enabling webhook registration. `BASIS_AUTH_BACKCHANNEL_URL` is the full webhook proof endpoint supplied by basis-auth, including its path. Sessions use JWT verification and locally stored signed backchannel revocations; no user-state polling is required. Local HTTPS development uses `https://localhost:24598`.

`DATABASE_POOL_MAX` defaults to 10 (range 2–64). Graph and DeepSeek credentials are no longer used. Production variables belong in the server environment; see `.env.example` for optional settings.

## Nethack authorization

All authenticated nethack users always receive the participant leaves in [the permission catalog](documentation/shared/permissions.md), regardless of their access-token permission list. This is implemented only inside nethack; other apps and shared basis-auth policy are unchanged. Authentication and ownership/event gates remain enforced. Elevated leaves require explicit central token grants. Legacy role strings, local `is_admin` flags, and hardcoded administrator emails no longer grant access; existing stored flags remain untouched and inert.

## Database and operation

Both runtimes use PostgreSQL through Drizzle and the `postgres` driver. Startup applies advisory-locked migrations from `drizzle/postgres` and seeds initial data. `bun run db:migrate` runs migrations manually.

Existing schema, tables, and historical migrations remain untouched. Event settings **never** come from PostgreSQL. There is no web administration API or database-mode fallback.

```dotenv
YAML_SOURCE_HACKATHON=remote
HACKATHON_CONFIG_PATH=https://assets.bisz.dev/<path-to-your-event.yml>
```

Use the exact uploaded file URL. Remote sources must use HTTPS on `assets.bisz.dev`; redirects are disabled. For local development, `YAML_SOURCE_HACKATHON=local` (the default) and `HACKATHON_CONFIG_PATH=HACKATHON.yml` read the local file. Restart after changing `.env`.

Startup loads and validates the YAML into RAM **before requests are accepted**. If the source is missing, invalid, or unreachable at startup, a validated disk backup for that exact source is used. Startup fails only when neither source nor matching backup is usable; PostgreSQL is never a fallback. A background refresh runs every 10 minutes, with only one fetch in flight. Requests continue reading the previous RAM snapshot while fetching, and a successfully validated snapshot replaces it atomically. Every successful sync attempts an atomic disk-backup update before swapping RAM. A failed refresh retains the current RAM snapshot and retries on the next interval. Disk-write failures retain valid RAM and the previous backup, with a warning. No request performs file/network I/O for event settings. `HACKATHON_CACHE_PATH` selects the disk backup (default `assets/hackathon-config-cache.yml`); include it in runtime-assets backups. The disk document includes source identity and validation metadata, so backups from another URL/file cannot silently configure a different event. Both local and remote sources follow this cache policy.

YAML is limited to 64 KiB; remote fetches have a five-second timeout. Numeric epoch milliseconds and ISO 8601 dates are accepted. Historical `voting_*` field names display as judging dates; peer voting remains removed. Dates do not automatically switch status or open judging. The manifest defines all live event copy and settings, including `event_title`, `event_description`, `theme_name`, `theme_description`, `announcement`, schedules, visibility switches, and the rubric. Stored PostgreSQL event-setting values are ignored. Season IDs/names, membership, projects, evaluations, and historical rubric records remain in PostgreSQL; the stored season name is an archive identity, not the live event title.

An active season still needs to exist for team/judging relationships. Existing immutable rubric materialization remains part of grading: YAML rubric changes create versioned snapshots, preserving pinned drafts and past evaluations. The configuration cache never writes the `hackathon` or season setting columns. Release packages include the local `HACKATHON.yml`; remote deployments use the URL from `.env`.

Team creation, membership changes, and project submission require an event in `not_started` or `in_progress`; finalized projects are locked. Judging requires its permission and the `judging_open` flag, and is closed while paused. Scores are recalculated transactionally when a judge finalizes an evaluation. Showcase publication and anonymity gates continue to apply to archived project data.

Runtime `/assets` storage is separate from `public/assets` showcase media. Preserve it across deployment and back it up separately. The header avatar opens a dropdown with the signed-in name, email, and Log out; guests see a guest avatar with only Log in. Footer credit names BISZ Developers' Club. Public avatar reads and basis-auth picture caching remain; upload/media-management endpoints have been removed.

## Judging

The main application's `/judging/continue` workspace now follows that demo's presentation: compact rubric cards with descriptions on hover or keyboard focus, a live **Calculated score**, collapsed **Comment starters**, and the **Cast Ballot** review dialog. It retains the existing authenticated APIs, server-defined immutable rubric versions and score ranges, draft recovery, finalization, and queue progress refresh. Unselected criteria contribute zero to the preview; all criteria and valid anonymous feedback are still required to review. Reporting controls and the standalone demo's startup popup are omitted.

The queue excludes the judge's own team and uses committed evaluations to mark projects scored. Finalization refreshes the queue and progress summary. Drafts remain tied to their immutable rubric version. History retains project details and written feedback even when an old rubric is unavailable. Project text uses `SafeComark` with raw HTML disabled.

## Showcase

Featured experiences retain their GSAP/ScrollTrigger animation, reduced-motion support, and mobile layouts. Historical season pages use public season/team reads. The showcase index keeps the featured and Signal cards while omitting the archive heading block and the separate project-archive section. Existing awards, ranks, and publication settings remain readable.

## Checks and production

```bash
bun run test       # Vitest; do not use bun test
bun run typecheck
bun run lint
bun run format
bun run build
bun run start
# Or use Node.js explicitly:
node start-fix.mjs
```

`bun run test` refreshes `tests/.test-meta.json`. PostgreSQL integration and browser checks require a separately configured test service; browser tests use the dedicated `basishacks_e2e` database and `PLAYWRIGHT_BASE_URL`. Run them with `bun run test:postgres` and `bun run test:e2e` when configured.

Production uses Nitro's portable `node-server` preset. `bun run release:package` packages the server and migration/import tools without the former wiki. Existing SQLite imports remain supported through `bun run db:import-sqlite` and `bun run db:audit-sqlite`.

Developer documentation remains source documentation only, separate from the deployed application:

```bash
cd documentation
npm install
npm run build
```
