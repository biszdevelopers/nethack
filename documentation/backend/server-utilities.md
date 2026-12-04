# Server Utilities

Authentication and basis-auth token/session utilities enforce identity and permissions. Database helpers serve teams, invitations, immutable rubric reads, judging drafts/history, and score finalization. Conversion utilities redact internal fields. Asset reads support existing stored images and avatars; upload and media-management APIs are removed. Rate limiting, JSON body limits, URL validation, and safe file reads remain.

`hackathon-config.ts` loads local/remote YAML at startup and maintains an atomically replaced RAM snapshot, with background refresh every 10 minutes. Season reads overlay the singleton cached settings, and rubric resolution snapshots YAML definitions into immutable PostgreSQL versions. See [season data](../shared/seasons).

Successful event syncs attempt atomic disk persistence. Startup fallback reads only a validated backup matching the exact configured URL/file. Permission helpers apply the [nethack-only granular baseline](../shared/permissions); local role flags and email lists are ignored.
