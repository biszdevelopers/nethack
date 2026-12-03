import { describe, it, expect, vi, beforeAll, beforeEach, afterEach } from "vitest";
import {
    createTestContext,
    resetTestContext,
    resetMockState,
    setupNitroGlobals,
    seedHackathon,
    seedSeason,
    seedUser,
    seedTeam,
    type TestContext,
} from "./helpers";
import { teamScores } from "~~/server/database/schema";

// The summary handler explicitly imports requireUser, so vi.mock is needed for it.
vi.mock("~~/server/utils/auth", () => ({
    requireUser: vi.fn(),
    requireJudge: vi.fn(),
    requireAdmin: vi.fn(),
    requirePermission: vi.fn(),
}));

vi.mock("~~/server/utils/rateLimit", () => ({
    applyRateLimit: (fn: any) => fn,
    DEFAULT_RATE_LIMIT_CONFIG: { maxRequests: 600, windowMs: 60 * 1000 },
    VOTE_RATE_LIMIT_CONFIG: { maxRequests: 600, windowMs: 60 * 1000 },
}));

let ctx: TestContext;
let summaryHandler: any;

beforeAll(async () => {
    setupNitroGlobals();

    const teamsDb = await import("~~/server/utils/database/teams");
    vi.stubGlobal("getTeam", teamsDb.getTeam);
    vi.stubGlobal("getSubmittedTeams", teamsDb.getSubmittedTeams);

    const hackathonDb = await import("~~/server/utils/database/hackathon");
    vi.stubGlobal("getHackathon", hackathonDb.getHackathon);

    const seasonsDb = await import("~~/server/utils/database/seasons");
    vi.stubGlobal("getActiveSeason", seasonsDb.getActiveSeason);

    const { convertTeamToPublic } = await import("~~/server/utils/convert");
    vi.stubGlobal("convertTeamToPublic", convertTeamToPublic);

    summaryHandler = (await import("~~/server/api/judging/summary.get")).default;
});

beforeEach(async () => {
    resetMockState();
    ctx = await createTestContext();
    seedHackathon(ctx);
    seedSeason(ctx);
});

afterEach(() => {
    resetTestContext(ctx);
});

function createEvent(overrides: Record<string, unknown> = {}) {
    return {
        context: { drizzle: ctx.drizzle },
        ...overrides,
    };
}

describe("GET /api/judging/summary", () => {
    it("returns ballot summary for the user", async () => {
        const { requireUser } = await import("~~/server/utils/auth");
        (requireUser as any).mockResolvedValue({ id: 1, role: "judge" });

        const result = await summaryHandler(createEvent());

        expect(result).toHaveProperty("current");
        expect(result).toHaveProperty("past");
        expect(Array.isArray(result.past)).toBe(true);
    });

    it("separates current and past seasons", async () => {
        resetTestContext(ctx);
        seedHackathon(ctx);

        const pastSeason = seedSeason(ctx, { name: "Past Season", is_active: 0 });
        const currentSeason = seedSeason(ctx, { name: "Current Season", is_active: 1 });

        seedTeam(ctx, { name: "Past Team", season_id: pastSeason.id, project_submitted: 1 });
        seedTeam(ctx, { name: "Current Team", season_id: currentSeason.id, project_submitted: 1 });

        const { requireUser } = await import("~~/server/utils/auth");
        (requireUser as any).mockResolvedValue({ id: 1, role: "judge" });

        const result = await summaryHandler(createEvent());

        expect(result.current).not.toBeNull();
        expect(result.current!.season_id).toBe(currentSeason.id);
        expect(result.past).toHaveLength(1);
        expect(result.past[0].season_id).toBe(pastSeason.id);
    });

    it("excludes the judge's own team from progress counts", async () => {
        resetTestContext(ctx);
        seedHackathon(ctx);
        const season = seedSeason(ctx, { name: "Current" });
        const ownTeam = seedTeam(ctx, {
            name: "Own Team",
            season_id: season.id,
            project_submitted: 1,
        });
        seedTeam(ctx, { name: "Other Team", season_id: season.id, project_submitted: 1 });

        const { requireUser } = await import("~~/server/utils/auth");
        (requireUser as any).mockResolvedValue({ id: 1, role: "judge", team_id: ownTeam.id });

        const result = await summaryHandler(createEvent());

        expect(result.current).toMatchObject({
            project_count: 1,
            submitted_count: 1,
            scored_count: 0,
        });
    });

    it("does not count evaluations for unsubmitted teams", async () => {
        resetTestContext(ctx);
        seedHackathon(ctx);
        const season = seedSeason(ctx, { name: "Current" });
        seedTeam(ctx, { name: "Submitted", season_id: season.id, project_submitted: 1 });
        const draftTeam = seedTeam(ctx, {
            name: "Unsubmitted",
            season_id: season.id,
            project_submitted: 0,
        });
        const judge = seedUser(ctx, { email: "judge@basischina.com", role: "judge" });
        ctx.drizzle
            .insert(teamScores)
            .values({
                team_id: draftTeam.id,
                judge_user_id: judge.id,
                season_id: season.id,
                rubric_version_id: season.rubric_version_id!,
                scores: "{}",
                reasoning: "Left-over draft",
            } as any)
            .run();

        const { requireUser } = await import("~~/server/utils/auth");
        (requireUser as any).mockResolvedValue({ id: judge.id, role: "judge" });

        const result = await summaryHandler(createEvent());

        expect(result.current).toMatchObject({
            project_count: 2,
            submitted_count: 1,
            scored_count: 0,
        });
    });

    it("returns null current season when no season is active", async () => {
        resetTestContext(ctx);
        seedHackathon(ctx);
        seedSeason(ctx, { name: "Past Season", is_active: 0 });

        const { requireUser } = await import("~~/server/utils/auth");
        (requireUser as any).mockResolvedValue({ id: 1, role: "judge" });
        vi.stubGlobal("getActiveSeason", async () => null);

        const result = await summaryHandler(createEvent());

        expect(result.current).toBeNull();
        expect(result.past).toHaveLength(1);
    });
});
