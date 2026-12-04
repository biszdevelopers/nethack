# Architecture

Nuxt 4 serves Vue pages for teams, judging, and showcase. Nitro provides basis-auth integration, team/project APIs, judging APIs, and public archive reads. PostgreSQL through Drizzle is the authoritative store. Shared Zod schemas validate request input. Removed product modules have no route handlers.
