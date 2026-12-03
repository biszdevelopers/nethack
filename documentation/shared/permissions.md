# Nethack Granular Permissions

Register the following leaf permissions in central basis-auth control for the nethack resource. Names follow basis-auth group namespaces with lower-camel-case CRUD actions; matching is case-insensitive. No participant, judge, admin, hardcoded-email, or local-database role grants remain.

| Permission | Default participant | Capability |
| --- | --- | --- |
| `Nethack.Teams.create` | Yes | Create your own team while team creation is open. |
| `Nethack.Teams.update` | Yes | Rename your own team while it remains editable. |
| `Nethack.Teams.Members.read` | Yes | Read your own team's membership and contact details. |
| `Nethack.Teams.Members.delete` | Yes | Leave your team or remove a member from your own team while editing is open. |
| `Nethack.Teams.Invitations.create` | Yes | Invite a member to your own team. |
| `Nethack.Teams.Invitations.read` | Yes | Read invitations addressed to you and invitations for your own team. |
| `Nethack.Teams.Invitations.update` | Yes | Accept an invitation addressed to you. |
| `Nethack.Teams.Invitations.delete` | Yes | Decline an invitation addressed to you or revoke an invitation for your own team. |
| `Nethack.Projects.read` | Yes | Read your own private project; submitted public projects need no grant. |
| `Nethack.Projects.update` | Yes | Edit your own team's project and track before final submission. |
| `Nethack.Projects.Submissions.create` | Yes | Finalize your own team's project submission while submissions are open. |
| `Nethack.Teams.Directory.read` | No | Read member/contact details across teams. |
| `Nethack.Projects.Review.read` | No | Read private project drafts and unpublished score metadata across teams. |
| `Nethack.Evaluations.read` | No | Read the evaluation queue, rubric, progress, drafts, and your evaluation history. |
| `Nethack.Evaluations.create` | No | Finalize an evaluation of an eligible project other than your own. |
| `Nethack.Evaluations.update` | No | Save your own evaluation draft. |
| `Nethack.Evaluations.delete` | No | Discard your own evaluation draft. |

## Defaults belong only to nethack

After successful authentication, nethack always adds every permission marked **Yes**, even when the AT permissions are empty, unrelated, or already contain other nethack leaves. Token permission contents do not suppress this baseline. Central control may list these as the participant baseline, but enforcement is deliberately local to nethack: no shared basis-auth library, policy, or other application is changed.

The default rule does not authenticate requests. Missing, invalid, expired, or revoked credentials still fail the existing identity checks. Guests may use public reads but cannot perform authenticated actions. Team ownership, invitation recipient, active-season, submission lock, and event-phase checks still apply.

Permissions marked **No** require explicit grants in a verified basis-auth token. Role strings such as `participant`, `judge`, and `admin`, old custom action names, local `users.is_admin`, and formerly hardcoded email lists confer no elevated permissions. The stored compatibility flag is retained but inert; existing data is not migrated or erased.

## Token grants and wildcard behavior

Use exact leaves for least privilege. Explicit basis-auth `.all` namespace clauses remain supported, for example `Nethack.Teams.all`, but bare namespace prefixes and `.*` do not grant descendants. Wildcards are token grants, not roles or locally assigned defaults. They never remove ownership or event-state constraints.

`shared/permissions.ts` is the canonical catalog. `getNethackPermissions()` produces only recognized nethack leaves plus defaults; unrelated application grants and legacy roles are omitted. `requireUser()` validates identity and enforces these effective permissions on the server. `/api/auth/session` exposes the effective leaves for display; guest frontend checks remain false.

Public showcase, published-project, public user/avatar, season, and rubric reads do not require a permission entry. Configuration remains YAML-only; no moderator or configuration-write permissions are registered.
