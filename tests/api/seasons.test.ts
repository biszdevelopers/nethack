import { describe, it, expect, vi, beforeAll, beforeEach, afterEach } from "vitest";
import {
    createTestContext,
    resetTestContext,
    resetMockState,
    setupNitroGlobals,
    seedHackathon,
    seedSeason,
    type TestContext,
} from "./helpers";

let ctx: TestContext;
let listHandler: any;
let activeGetHandler: any;

beforeAll(async () => {
    setupNitroGlobals();

    const seasonsDb = await import("~~/server/utils/database/seasons");
    vi.stubGlobal("getSeasons", seasonsDb.getSeasons);
    vi.stubGlobal("getActiveSeason", seasonsDb.getActiveSeason);

    const hackathonDb = await import("~~/server/utils/database/hackathon");
    vi.stubGlobal("getHackathon", hackathonDb.getHackathon);

    listHandler = (await import("~~/server/api/seasons/index.get")).default;
    activeGetHandler = (await import("~~/server/api/seasons/active.get")).default;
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

describe("GET /api/seasons", () => {
    it("allows anonymous public season reads", async () => {
        vi.mocked(globalThis.requirePermission).mockRejectedValue(
            Object.assign(new Error("Insufficient permissions"), { statusCode: 403 }),
        );

        await expect(listHandler(createEvent())).resolves.toHaveLength(1);
        expect(globalThis.requirePermission).not.toHaveBeenCalled();
    });

    it("returns all seasons", async () => {
        vi.mocked(globalThis.requirePermission).mockResolvedValue({ id: 1, role: "admin" });

        seedSeason(ctx, { name: "Season 2", is_active: 0 });

        const result = await listHandler(createEvent());

        expect(Array.isArray(result)).toBe(true);
        expect(result).toHaveLength(2);
        expect(result[0]).toHaveProperty("name", "Season 1");
        expect(result[1]).toHaveProperty("name", "Season 2");
    });

    it("uses cached YAML settings rather than stored season fields and excludes internal metadata", async () => {
        seedSeason(ctx, {
            name: "Future Season",
            is_active: 0,
            status: "not_started",
            theme_name: "Unannounced theme",
            theme_description: "Private details",
            score_curve_preset: "strong",
        });
        seedSeason(ctx, {
            name: "Paused Season",
            is_active: 0,
            status: "paused",
            theme_name: "Paused theme",
            theme_description: "Hidden while paused",
        });
        seedSeason(ctx, {
            name: "Live Season",
            is_active: 0,
            status: "in_progress",
            theme_name: "Test Theme",
            theme_description: "A test theme",
        });

        const result = await listHandler(createEvent());
        const futureSeason = result.find((season: PublicSeason) => season.name === "Future Season");
        const pausedSeason = result.find((season: PublicSeason) => season.name === "Paused Season");
        const liveSeason = result.find((season: PublicSeason) => season.name === "Live Season");

        expect(futureSeason).toMatchObject({
            event_title: "Test Event",
            event_description: "A test event",
            theme_name: "Test Theme",
            theme_description: "A test theme",
        });
        expect(pausedSeason).toMatchObject({
            event_title: "Test Event",
            event_description: "A test event",
            theme_name: "Test Theme",
            theme_description: "A test theme",
        });
        expect(liveSeason).toMatchObject({
            event_title: "Test Event",
            event_description: "A test event",
            theme_name: "Test Theme",
            theme_description: "A test theme",
        });
        expect(futureSeason).not.toHaveProperty("score_curve_preset");
        expect(futureSeason).not.toHaveProperty("rubric_version_id");
        expect(futureSeason).not.toHaveProperty("judging_open");
    });
});

describe("GET /api/seasons/active", () => {
    it("returns active season with hackathon metadata", async () => {
        const result = await activeGetHandler(createEvent());

        expect(result).toHaveProperty("id");
        expect(result).toHaveProperty("name", "Test Event");
        expect(result).toHaveProperty("event_title", "Test Event");
        expect(result).toHaveProperty("event_description", "A test event");
        expect(result).toHaveProperty("status", "in_progress");
        expect(result).toHaveProperty("theme_name", "Test Theme");
    });

    it("returns YAML event settings when the deprecated hackathon table has no row", async () => {
        resetTestContext(ctx);
        // No hackathon row seeded

        await expect(activeGetHandler(createEvent())).resolves.toMatchObject({
            status: "not_started",
        });
    });
});
