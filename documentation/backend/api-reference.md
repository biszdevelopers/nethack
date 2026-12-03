# API Reference

Only routes supporting teams, judging, showcase, and their authentication/data dependencies remain. Every handler is rate limited; mutations validate identity, permissions, and input.

| Method | Route                            |
| ------ | -------------------------------- |
| POST   | `/api/auth/basis/backchannel`    |
| GET    | `/api/auth/basis/callback`       |
| POST   | `/api/auth/logout`               |
| GET    | `/api/auth/session`              |
| DELETE | `/api/judging/drafts/:teamId`    |
| GET    | `/api/judging/drafts/:teamId`    |
| PUT    | `/api/judging/drafts/:teamId`    |
| GET    | `/api/judging/history/:seasonId` |
| GET    | `/api/judging/rubric`            |
| GET    | `/api/judging/summary`           |
| GET    | `/api/login`                     |
| GET    | `/api/seasons/active/rubric`     |
| GET    | `/api/seasons/active`            |
| GET    | `/api/seasons`                   |
| POST   | `/api/team-invites/:id/accept`   |
| DELETE | `/api/team-invites/:id`          |
| GET    | `/api/team-invites`              |
| GET    | `/api/teams/:id`                 |
| PATCH  | `/api/teams/:id`                 |
| DELETE | `/api/teams/:id/invites/:invite` |
| GET    | `/api/teams/:id/invites`         |
| POST   | `/api/teams/:id/scores`          |
| POST   | `/api/teams/:id/submit`          |
| DELETE | `/api/teams/:id/users/:user`     |
| GET    | `/api/teams/:id/users`           |
| POST   | `/api/teams/:id/users`           |
| GET    | `/api/teams`                     |
| POST   | `/api/teams`                     |
| GET    | `/api/users/:id`                 |
| GET    | `/api/users/:id/profile_picture` |

The former `/api/admin/*`, `/api/debug/*`, `/api/_webhooks/*`, `/api/assets/references/*`, `/api/ballot/*`, profile mutation, season mutation, and results-feedback endpoints are removed. Judging progress is `/api/judging/summary`.

`GET /api/seasons/active` supplies the restored home page and the team/judging gates. Event data comes only from the startup-warmed local/remote YAML RAM cache; requests do not wait for background refresh. PostgreSQL settings are ignored. Existing rubric read routes materialize immutable versions from the configured manifest; no event configuration mutation API is exposed.
