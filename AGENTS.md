# AGENTS.md — basishacks

## Scope

Nuxt 4 + Vue 3 + Nuxt UI application for team creation/management (including project submission), judging with drafts/history, and public showcase archives. Keep those three features working. The moderator portal, hosted wiki, profile editor/directory, voting, Graph integration, debug/AI tools, and their APIs have been removed.

## Structure and conventions

- `app/pages/dashboard/`: team overview, invitations, team form, and project submission.
- `app/pages/judging/`: judging overview, queue, and history; fullwidth workspace.
- `app/pages/showcase/`: featured and archived showcases. The home page at `/` shows event information.
- `server/api/`: only authentication, public user/avatar reads, team/invitation/project operations, judging, and season/rubric reads.
- `server/database/schema.ts`: canonical Drizzle PostgreSQL schema; migrations in `drizzle/postgres/` run under an advisory lock at startup.
- All request DB access uses `event.context.drizzle`; helpers live in `server/utils/database/`.
- Both Node.js 24+ and Bun 1.3.14 use the `postgres` driver and Nitro `node-server` output.
- Legacy tables/migrations are retained for database/import compatibility; do not drop historical data as part of source cleanup.
- There is no web administration API. Live event settings come only from YAML (`YAML_SOURCE_HACKATHON=local|remote`, with `HACKATHON_CONFIG_PATH` a local path or HTTPS assets.bisz.dev URL). The RAM cache is loaded at startup and refreshed every 10 minutes in the background, retaining the prior snapshot on failure. Every successful sync attempts an atomic source-bound disk backup; startup can use that validated backup if the source fails. PostgreSQL event-setting columns are ignored and must not be migrated, deleted, or updated by this configuration flow. Rubrics are materialized into immutable PostgreSQL versions. Trusted operations provision season identities in PostgreSQL; permissions are granular basis-auth leaves plus an unconditional authenticated participant baseline local to nethack. Role strings, hardcoded emails, and is_admin flags grant no access; other apps receive no defaults.
- Runtime assets live in project-root `/assets`, separate from showcase media in `public/assets`. Preserve runtime storage during deployment.
- Auth uses basis-auth OIDC, PKCE, state/nonce, encrypted HTTP-only cookies, and signed backchannel notifications. The sibling `../basis-schema/src` workspace supplies shared contracts.
- Require server-side identity/permission checks for mutations and judging; validate input with shared Zod schemas. Use public converters to redact internal fields.
- Cookie mutations enforce same-origin requests; only the signed basis-auth backchannel is exempt. All routes deny framing.
- Project text renders via `SafeComark` with raw HTML disabled. UI uses `<script setup lang="ts">`, Nuxt UI, and both light/dark palettes.
- Preserve AI-use disclosure in team/project forms, judging, history, and showcase.
- Finalized judging rows determine queue progress; refresh queue and summary after submission. Drafts pin immutable rubric versions. Missing legacy rubrics must not erase history details.

## Commands

`bun install`, `bun run dev --https`, `bun run build`, `bun run start`, `bun run typecheck`, `bun run lint`, `bun run format`.

Tests use `bun run test` (Vitest), never `bun test`. The test run refreshes `tests/.test-meta.json`. Isolated tests use SQLite fixtures; PostgreSQL integration and browser tests need configured services. Browser tests require a dedicated `basishacks_e2e` database.

Use double quotes, semicolons, four-space indentation, trailing commas, and a 100-column width. Prefer `~~/` for project-root imports. Run `bun run format` before committing.

## Documentation

Developer documentation remains in `documentation/` and builds independently; production does not serve or package it. README and `.env.example` describe required configuration. See the API reference for the retained route inventory.

## Documentation Maintenance

**This is a mandatory step.** Before ending every request or finalizing any plan or whenever possible, you MUST:

1. **Update `README.md`** — If your changes affect any feature, configuration, command, or behavior described in the README, update the relevant sections to reflect the current state of the project.

2. **Update VitePress documentation whenever you apply a change (whenever possible)** — If your changes affect any area documented in the `documentation/` directory, update the corresponding pages:
    - `documentation/guide/` — Getting started, project overview, environment setup
    - `documentation/architecture/` — Overview, runtime, database, auth, OAuth2
    - `documentation/frontend/` — Components, pages, layouts, composables
    - `documentation/backend/` — API reference, server utilities, plugins & middleware
    - `documentation/shared/` — Schemas, types, rubric, permissions, OAuth2 scopes
    - `documentation/deployment/` — Deployment, security, rate limiting

    If no existing page covers the changed area, add a new page and register it in `documentation/.vitepress/config.ts` sidebar.

3. **Verify the documentation builds** — Run `cd documentation && npm run build` to confirm no broken links or build errors.

Do not mark a task as complete until the above steps are done.
