# Getting Started

Use Node.js 24+ or Bun 1.3.14, PostgreSQL, and the sibling `../basis-schema/src` workspace. Run `bun install`, copy `.env.example` to `.env`, and configure the [environment](./environment-setup).

```bash
bun run dev --https
```

The server migrates/seeds PostgreSQL on startup. `/` displays the event home page; `/showcase` is public. `/dashboard` provides team invitations and links to team/project management. `/judging` requires judging permissions from basis-auth and an active season with a configured immutable rubric. Configure a local YAML file or HTTPS assets.bisz.dev URL for event settings and the rubric. It is loaded at startup and refreshed in the background every 10 minutes; PostgreSQL event settings are ignored. Trusted operators provision active-season identity in PostgreSQL.

```bash
bun run test
bun run typecheck
bun run lint
bun run build
bun run start
```

Use Vitest through `bun run test`; do not use `bun test`. Developer documentation builds separately with `cd documentation && npm run build`. The app no longer serves a wiki or moderator portal.
