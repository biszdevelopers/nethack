# Environment Setup

Copy the root `.env.example` to `.env`; keep real secrets outside version control. Both Node.js 24+ and Bun 1.3.14 use PostgreSQL.

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Required PostgreSQL URL |
| `YAML_SOURCE_HACKATHON` | `local` (default) or `remote`; database mode is unsupported |
| `HACKATHON_CACHE_PATH` | Optional disk backup, default `assets/hackathon-config-cache.yml` |
| `HACKATHON_CONFIG_PATH` | Local file path or exact HTTPS assets.bisz.dev file URL |
| `DATABASE_POOL_MAX` | Optional bounded pool size, default 10, range 2–64 |
| `BASIS_AUTH_COOKIE_SECRET` | Required cookie encryption secret, at least 32 bytes |
| `BASIS_AUTH_ISSUER` | Exact OIDC issuer |
| `BASIS_AUTH_CLIENT_ID` / `BASIS_AUTH_CLIENT_SECRET` | Confidential OIDC client credentials |
| `BASIS_AUTH_RESOURCE` / `BASIS_AUTH_RESOURCE_SECRET` | Resource audience (required) and backchannel credentials (optional) |
| `BASIS_AUTH_BACKCHANNEL_URL` | Optional full basis-auth webhook proof URL (including path) |
| `CURRENT_URL_ORIGIN` | Public origin, required in production |
| `PORT` / `HOST` | Optional listener overrides |
| `BASIS_AUTH_PICTURE_CACHE_DIR` | Optional provider-avatar cache location |

Register `/api/auth/basis/callback` and `/api/auth/basis/backchannel` at the public origin in basis-auth. HTTPS development uses port 24598. Loopback HTTP production starts bind to loopback; external deployments require HTTPS. The root `.env.example` documents proxy, database metrics, test, and tooling options.

Graph and DeepSeek configuration is removed. Live event settings and publication gates come only from the startup-warmed YAML RAM cache. Remote sources use the URL in `HACKATHON_CONFIG_PATH`; local sources use a file. Active-season identity and immutable rubric snapshots remain in PostgreSQL; stored event setting values are ignored. Refreshes happen in the background every 10 minutes and retain the previous snapshot on failure. Successful syncs attempt an atomic disk backup, which can warm RAM during an offline startup. See [season data](../shared/seasons). No web moderator configuration endpoints remain.
