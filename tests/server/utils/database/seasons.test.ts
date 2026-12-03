import { describe, it, expect, beforeEach } from "vitest";
import { createMockEvent } from "./helpers";
import { getSeasons, getSeasonById, getActiveSeason } from "~~/server/utils/database/seasons";

describe("seasons database helpers", () => {
    let event: Awaited<ReturnType<typeof createMockEvent>>;

    beforeEach(async () => {
        event = await createMockEvent();
    });

    describe("getSeasons", () => {
        it("returns all seasons ordered by id", async () => {
            event.context.drizzle
                .prepare("INSERT INTO seasons(name, is_active) VALUES('Season 1', 0)")
                .run();
            event.context.drizzle
                .prepare("INSERT INTO seasons(name, is_active) VALUES('Season 2', 1)")
                .run();

            const seasons = await getSeasons(event);
            expect(seasons).toHaveLength(2);
            expect(seasons[0]!.name).toBe("Season 1");
            expect(seasons[1]!.name).toBe("Season 2");
        });

        it("returns an empty array when there are no seasons", async () => {
            const seasons = await getSeasons(event);
            expect(seasons).toHaveLength(0);
        });

        it("returns seasons with all expected fields", async () => {
            event.context.drizzle
                .prepare("INSERT INTO seasons(name, is_active) VALUES('Test Season', 1)")
                .run();

            const seasons = await getSeasons(event);
            expect(seasons[0]!.id).toBe(1);
            expect(seasons[0]!.name).toBe("Test Season");
            expect(seasons[0]!.is_active).toBe(1);
        });

        it("returns seasons with mixed active and inactive status", async () => {
            event.context.drizzle
                .prepare("INSERT INTO seasons(name, is_active) VALUES('A', 1)")
                .run();
            event.context.drizzle
                .prepare("INSERT INTO seasons(name, is_active) VALUES('B', 0)")
                .run();
            event.context.drizzle
                .prepare("INSERT INTO seasons(name, is_active) VALUES('C', 0)")
                .run();

            const seasons = await getSeasons(event);
            expect(seasons).toHaveLength(3);
            expect(seasons[0]!.is_active).toBe(1);
            expect(seasons[1]!.is_active).toBe(0);
            expect(seasons[2]!.is_active).toBe(0);
        });
    });

    describe("getSeasonById", () => {
        it("returns the season when it exists", async () => {
            event.context.drizzle
                .prepare("INSERT INTO seasons(name, is_active) VALUES('Season 1', 1)")
                .run();

            const season = await getSeasonById(event, 1);
            expect(season).not.toBeNull();
            expect(season!.name).toBe("Season 1");
        });

        it("returns null when the season does not exist", async () => {
            const season = await getSeasonById(event, 999);
            expect(season).toBeNull();
        });

        it("returns the correct season for a specific id", async () => {
            event.context.drizzle
                .prepare("INSERT INTO seasons(name, is_active) VALUES('Alpha', 0)")
                .run();
            event.context.drizzle
                .prepare("INSERT INTO seasons(name, is_active) VALUES('Beta', 1)")
                .run();

            const season = await getSeasonById(event, 2);
            expect(season!.id).toBe(2);
            expect(season!.name).toBe("Beta");
        });

        it("returns all fields for the season", async () => {
            event.context.drizzle
                .prepare("INSERT INTO seasons(name, is_active) VALUES('Full', 1)")
                .run();

            const season = await getSeasonById(event, 1);
            expect(season!.id).toBe(1);
            expect(season!.name).toBe("Full");
            expect(season!.is_active).toBe(1);
        });
    });

    describe("getActiveSeason", () => {
        it("returns the active season when one exists", async () => {
            event.context.drizzle
                .prepare("INSERT INTO seasons(name, is_active) VALUES('Inactive', 0)")
                .run();
            event.context.drizzle
                .prepare("INSERT INTO seasons(name, is_active) VALUES('Active', 1)")
                .run();

            const season = await getActiveSeason(event);
            expect(season).not.toBeNull();
            expect(season!.name).toBe("Active");
        });

        it("returns null when there is no active season", async () => {
            event.context.drizzle
                .prepare("INSERT INTO seasons(name, is_active) VALUES('Inactive', 0)")
                .run();

            const season = await getActiveSeason(event);
            expect(season).toBeNull();
        });

        it("returns null when no seasons exist at all", async () => {
            const season = await getActiveSeason(event);
            expect(season).toBeNull();
        });

        it("only returns the single active season when multiple inactive seasons exist", async () => {
            event.context.drizzle
                .prepare("INSERT INTO seasons(name, is_active) VALUES('A', 0)")
                .run();
            event.context.drizzle
                .prepare("INSERT INTO seasons(name, is_active) VALUES('B', 1)")
                .run();
            event.context.drizzle
                .prepare("INSERT INTO seasons(name, is_active) VALUES('C', 0)")
                .run();

            const season = await getActiveSeason(event);
            expect(season).not.toBeNull();
            expect(season!.name).toBe("B");
            expect(season!.is_active).toBe(1);
        });

        it("returns the active season with all fields", async () => {
            event.context.drizzle
                .prepare("INSERT INTO seasons(name, is_active) VALUES('Full', 1)")
                .run();

            const season = await getActiveSeason(event);
            expect(season!.id).toBe(1);
            expect(season!.name).toBe("Full");
            expect(season!.is_active).toBe(1);
        });
    });
});
