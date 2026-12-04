# Plugins and Middleware

Database initialization, environment validation, API envelopes, CSP nonce propagation, request body limits, same-origin mutation checks, database context, and security headers remain. All routes reject framing. Only the signed basis-auth backchannel is exempt from browser-origin checks. Microsoft Graph initialization, Graph webhooks, protected-docs serving, and debug lockdown are removed.

`00.hackathon-config.ts` awaits initial YAML cache loading before serving, then starts a 10-minute refresh timer and cancels it on shutdown. If the first source load fails, a source-matched validated disk backup is tried before startup is rejected. Successful syncs attempt atomic disk persistence. Later failures retain the prior RAM snapshot. It never loads PostgreSQL event settings.
