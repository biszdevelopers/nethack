# Runtime

Both Node.js 24+ and Bun 1.3.14 use the Nitro `node-server` build and `postgres` driver. Startup validates environment configuration and applies migrations/seeds under an advisory lock. The bounded pool is attached to `event.context.drizzle`. Graph initialization and debug middleware have been removed. Documentation builds separately.

Event YAML is loaded into RAM during Nitro startup before accepting requests. A background timer refreshes it every 10 minutes while requests read the last validated snapshot. Local files and HTTPS assets.bisz.dev URLs are supported. Startup may use the validated, source-bound disk backup when the source fails; it fails if neither is usable. Successful syncs attempt atomic disk persistence. Refresh failures retain current RAM and never roll it back to disk. PostgreSQL event settings are never read as configuration. See [YAML event settings](../shared/seasons).
