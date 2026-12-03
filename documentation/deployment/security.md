# Security

Use HTTPS, a cookie encryption key of at least 32 bytes, and correctly registered basis-auth callback/backchannel URLs. Server-side permissions protect team mutations and judging; Zod validates inputs. Cookie-authenticated mutations require same-origin requests except signed basis-auth backchannel notifications. All paths use `X-Frame-Options: DENY` and CSP `frame-ancestors 'none'`. Removed admin/debug/voting/wiki routes are absent. Preserve and protect runtime assets and database backups.

API mutation bodies share a one MiB buffering limit. The removed Graph webhook and profile-upload paths have no body-limit exemptions.

Event YAML disk backups are written atomically with restrictive file permissions, validated before use, and bound to the configured source. Store them under private runtime assets rather than public static assets. Participant defaults are added only after identity validation in nethack; they do not alter central auth behavior for other apps or bypass token validity checks.
