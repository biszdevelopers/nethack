import z from "zod";
import type { RubricDefinition } from "./rubric";
import { hasUnfilledCommentTemplate, MIN_JUDGE_COMMENT_LENGTH } from "./judge-comments";

export const MAX_EMAIL_LENGTH = 254;
export const MAX_PROJECT_NAME_LENGTH = 100;
export const MAX_PROJECT_DESCRIPTION_LENGTH = 10_000;
export const MAX_PROJECT_SOURCE_LENGTH = 2_000;
export const MAX_URL_LENGTH = 2048;
export const MAX_REASONING_LENGTH = 10_000;

export const BasisEmail = z
    .email()
    .max(MAX_EMAIL_LENGTH, "Email must be 254 characters or less")
    .refine(
        (s) => s.toLowerCase().endsWith("@basischina.com"),
        "Please use a @basischina.com email",
    );

export const TeamName = z
    .string()
    .trim()
    .min(2, "Team name must be at least 2 characters")
    .max(30, "Team name cannot be longer than 30 characters");

export const ProjectName = z
    .string()
    .trim()
    .min(1, "Project name is required")
    .max(MAX_PROJECT_NAME_LENGTH, "Project name cannot be longer than 100 characters");

export const ProjectDescription = z
    .string()
    .trim()
    .min(30, "Please provide more details in the description")
    .max(MAX_PROJECT_DESCRIPTION_LENGTH, "Project description is too long");

export const ProjectUrl = z
    .union([z.url(), z.literal("")])
    .refine(
        (value) => value === "" || isSafeExternalProjectUrl(value),
        "URL must use http or https and must not contain credentials",
    )
    .refine(
        (v) => v === "" || v.length <= MAX_URL_LENGTH,
        "URL cannot be longer than 2048 characters",
    );

const RequiredProjectUrl = z
    .url("Invalid URL format")
    .refine(isSafeExternalProjectUrl, "URL must use http or https and must not contain credentials")
    .max(MAX_URL_LENGTH, "URL cannot be longer than 2048 characters");

function isSafeExternalProjectUrl(value: string): boolean {
    try {
        const url = new URL(value);
        return (
            (url.protocol === "http:" || url.protocol === "https:") &&
            Boolean(url.hostname) &&
            !url.username &&
            !url.password
        );
    } catch {
        return false;
    }
}

const TeamPathway = z
    .string()
    .trim()
    .min(1)
    .max(64)
    .regex(
        /^[a-z0-9][a-z0-9_-]*$/,
        "Track must use lowercase letters, numbers, dashes, or underscores",
    );

export const BooleanString = z.enum(["true", "false"]).transform((s) => s === "true");

const DynamicRubricScores = z.record(
    z.string().regex(/^[a-z0-9][a-z0-9_-]{0,63}$/),
    z.number().int().min(0).max(100),
);

export const SaveJudgingDraftRequest = z.object({
    scores: DynamicRubricScores,
    reasoning: z.string().max(MAX_REASONING_LENGTH).default(""),
    rubric_version_id: z.number().int().positive(),
});

export const SubmitTeamScoresRequest = z.object({
    scores: DynamicRubricScores,
    reasoning: z
        .string()
        .trim()
        .min(
            MIN_JUDGE_COMMENT_LENGTH,
            `Write at least ${MIN_JUDGE_COMMENT_LENGTH} characters of feedback.`,
        )
        .max(MAX_REASONING_LENGTH)
        .refine((value) => !hasUnfilledCommentTemplate(value), {
            message: "Replace the example text in the comment template before submitting.",
        }),
    rubric_version_id: z.number().int().positive(),
});

/** PostgreSQL `integer` upper bound; larger IDs would otherwise reach the driver and 500. */
export const POSTGRES_INT_MAX = 2_147_483_647;
export const PositiveIntParam = z.coerce.number().int().positive().finite().max(POSTGRES_INT_MAX);
export const TeamIdParams = z.object({ id: PositiveIntParam });
export const TeamUserParams = z.object({ id: PositiveIntParam, user: PositiveIntParam });
export const UserIdParams = z.object({ id: PositiveIntParam });
export const JudgingHistoryParams = z.object({ seasonId: PositiveIntParam });

export const GetTeamsQuery = z.object({
    judging: BooleanString.optional(),
    season_id: z.coerce.number().int().positive().finite().max(POSTGRES_INT_MAX).optional(),
    page: z.coerce.number().int().min(1).max(100_000).finite().optional(),
    page_size: z.coerce.number().int().min(1).max(50).finite().optional(),
});
export type GetTeamsQuery = z.infer<typeof GetTeamsQuery>;

export const CreateTeamRequest = z.object({
    name: TeamName,
});
export type CreateTeamRequest = z.infer<typeof CreateTeamRequest>;

export const UpdateTeamRequest = z.object({
    name: z.optional(TeamName),
    pathway: z.optional(TeamPathway),
    project: z.optional(
        z.object({
            name: z.optional(ProjectName),
            description: z.optional(
                z.string().max(MAX_PROJECT_DESCRIPTION_LENGTH, "Project description is too long"),
            ),
            demo_url: ProjectUrl.nullish().transform((v) => (v === "" ? null : v)),
            repo_url: ProjectUrl.nullish().transform((v) => (v === "" ? null : v)),
            sourcing: z.optional(
                z.string().max(MAX_PROJECT_SOURCE_LENGTH, "Sourcing notes are too long"),
            ),
        }),
    ),
});
export type UpdateTeamRequest = z.infer<typeof UpdateTeamRequest>;

export const SubmitTeamRequest = z.object({
    pathway: TeamPathway,
    project: z.object({
        name: ProjectName,
        description: ProjectDescription,
        demo_url: RequiredProjectUrl,
        repo_url: RequiredProjectUrl,
        sourcing: z.optional(
            z.string().max(MAX_PROJECT_SOURCE_LENGTH, "Sourcing notes are too long"),
        ),
    }),
});
export type SubmitTeamRequest = z.infer<typeof SubmitTeamRequest>;

export const AddTeamMemberRequest = z.object({
    email: BasisEmail,
});
export type AddTeamMemberRequest = z.infer<typeof AddTeamMemberRequest>;

/** Teams are capped so a single project cannot absorb the whole event. */
export const MAX_TEAM_MEMBERS = 6;

export const TeamInviteParams = z.object({
    id: PositiveIntParam,
    invite: PositiveIntParam,
});
export type TeamInviteParams = z.infer<typeof TeamInviteParams>;

export const TeamInviteIdParams = z.object({ id: PositiveIntParam });
export type TeamInviteIdParams = z.infer<typeof TeamInviteIdParams>;

export const RubricCriterionSchema = z
    .object({
        id: z.string().regex(/^[a-z0-9][a-z0-9_-]{0,63}$/),
        name: z.string().trim().min(1).max(100),
        description: z.string().max(500),
        weight: z.number().int().min(1).max(100),
        minScore: z.number().int().min(0).max(99),
        maxScore: z.number().int().min(1).max(100),
    })
    .refine((criterion) => criterion.maxScore > criterion.minScore, {
        message: "Maximum score must be higher than minimum score",
        path: ["maxScore"],
    });

export const RubricTrackSchema = z
    .object({
        name: z.string().trim().min(1).max(80),
        criteria: z.array(RubricCriterionSchema).min(1).max(20),
    })
    .refine(
        (track) =>
            new Set(track.criteria.map((criterion) => criterion.id)).size === track.criteria.length,
        {
            message: "Criterion IDs must be unique within a track",
            path: ["criteria"],
        },
    )
    .refine(
        (track) => track.criteria.reduce((sum, criterion) => sum + criterion.weight, 0) === 100,
        {
            message: "Criterion weights must total 100 for each track",
            path: ["criteria"],
        },
    );

export const JudgeCommentGuidanceSchema = z.object({
    introduction: z.string().trim().min(1).max(300),
    guidelines: z.array(z.string().trim().min(1).max(240)).min(1).max(10),
    templates: z
        .array(
            z.object({
                label: z.string().trim().min(1).max(60),
                body: z.string().trim().min(1).max(1_000),
            }),
        )
        .min(1)
        .max(8)
        .refine(
            (templates) =>
                new Set(templates.map((template) => template.label.toLocaleLowerCase())).size ===
                templates.length,
            { message: "Comment template labels must be unique" },
        ),
});

export const RubricDefinitionSchema: z.ZodType<RubricDefinition> = z.object({
    tracks: z
        .record(z.string().regex(/^[a-z0-9][a-z0-9_-]{0,63}$/), RubricTrackSchema)
        .refine((tracks) => Object.keys(tracks).length >= 1 && Object.keys(tracks).length <= 8, {
            message: "A rubric must contain between 1 and 8 tracks",
        }),
    commentGuidance: JudgeCommentGuidanceSchema.optional(),
});
