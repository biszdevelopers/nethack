# Request Schemas

`shared/schemas.ts` defines validation for team/project creation and submission, membership/invitations, judging draft/final score payloads, numeric route IDs, and queue pagination. Inputs are validated at handler boundaries. Rubric validation enforces immutable criteria, integer ranges, and weights.
