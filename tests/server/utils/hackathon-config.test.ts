import { mkdtemp, readFile, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { parse, stringify } from "yaml";
import {
    parseHackathonConfig,
    getHackathonConfigSource,
    loadHackathonConfig,
} from "~~/server/utils/hackathon-config";
import { getHackathon } from "~~/server/utils/database/hackathon";
import { getActiveSeason, getSeasons } from "~~/server/utils/database/seasons";
import { resolveLiveRubricVersionId } from "~~/server/utils/database/rubrics";
import { rubricVersions, seasons } from "~~/server/database/schema";
import { eq } from "drizzle-orm";
import { createMockEvent } from "./database/helpers";

vi.unmock("~~/server/utils/hackathon-config");

let directory: string;
let file: string;
let manifest: Record<string, any>;

beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), "basishacks-event-yaml-"));
    file = join(directory, "HACKATHON.yml");
    manifest = parse(await readFile(new URL("../../../HACKATHON.yml", import.meta.url), "utf8"));
    vi.stubEnv("YAML_SOURCE_HACKATHON", "local");
    vi.stubEnv("HACKATHON_CONFIG_PATH", file);
    await writeFile(file, stringify(manifest));
});

afterEach(async () => {
    vi.unstubAllEnvs();
    await rm(directory, { recursive: true, force: true });
});

describe("local event manifest", () => {
    it("defaults to YAML and validates ISO dates, booleans, and the restored rubric", () => {
        vi.stubEnv("YAML_SOURCE_HACKATHON", "");
        expect(getHackathonConfigSource()).toBe("local");
        manifest.start_timestamp = "2027-01-02T09:00:00+08:00";
        manifest.judging_open = true;
        const config = parseHackathonConfig(stringify(manifest));
        expect(config.start_timestamp).toBe(Date.parse(manifest.start_timestamp));
        expect(config.judging_open).toBe(1);
        expect(config.rubric?.tracks.junior.criteria).toHaveLength(5);
    });

    it.each(["status", "start_timestamp", "unexpected"])("rejects invalid %s data", (key) => {
        manifest[key] = key === "start_timestamp" ? -1 : "invalid";
        expect(() => parseHackathonConfig(stringify(manifest))).toThrow();
    });

    it("rejects aliases, oversized files, and invalid criterion weights", () => {
        expect(() => parseHackathonConfig("a: &x []\nb: *x")).toThrow();
        expect(() => parseHackathonConfig(" ".repeat(65 * 1024))).toThrow();
        manifest.rubric.tracks.junior.criteria[0].weight = 99;
        expect(() => parseHackathonConfig(stringify(manifest))).toThrow();
    });

    it("loads local YAML and rejects invalid or missing files", async () => {
        expect(await loadHackathonConfig()).toMatchObject({ status: manifest.status });
        await writeFile(file, "status: unknown");
        await expect(loadHackathonConfig()).rejects.toThrow();
        vi.stubEnv("HACKATHON_CONFIG_PATH", join(directory, "missing.yml"));
        await expect(loadHackathonConfig()).rejects.toThrow();
    });
    it("rejects database mode instead of falling back", () => {
        vi.stubEnv("YAML_SOURCE_HACKATHON", "database");
        expect(getHackathonConfigSource).toThrow("must be local or remote");
    });
});

describe("YAML event integration", () => {
    it("ignores stored settings in API reads without altering historical database records", async () => {
        const event = await createMockEvent();
        event.context.hackathonConfig = parseHackathonConfig(stringify(manifest));
        await event.context.drizzle.insert(seasons).values([
            { id: 91, name: "Live", is_active: 1, status: "paused" },
            { id: 92, name: "Archive", is_active: 0, status: "finished" },
        ]);
        manifest.status = "in_progress";
        manifest.theme_name = "From YAML";
        await writeFile(file, stringify(manifest));
        event.context.hackathonConfig = parseHackathonConfig(stringify(manifest));
        expect(await getHackathon(event)).toMatchObject({
            status: "in_progress",
            theme_name: "From YAML",
        });
        expect(await getActiveSeason(event)).toMatchObject({
            id: 91,
            status: "in_progress",
            theme_name: "From YAML",
        });
        expect((await getSeasons(event)).find((season) => season.id === 92)).toMatchObject({
            status: "in_progress",
            theme_name: "From YAML",
        });
        const rows = await event.context.drizzle.select().from(seasons);
        expect(rows.find((season) => season.id === 91)?.status).toBe("paused");
        expect(rows.find((season) => season.id === 92)?.status).toBe("finished");
    });

    it("materializes immutable rubric versions and reuses identical definitions", async () => {
        const event = await createMockEvent();
        event.context.hackathonConfig = parseHackathonConfig(stringify(manifest));
        await event.context.drizzle.insert(seasons).values({ id: 91, name: "Live", is_active: 1 });
        const season = { id: 91, is_active: 1, rubric_version_id: null };
        const firstId = await resolveLiveRubricVersionId(event, season);
        expect(firstId).toBeGreaterThan(0);
        const first = (
            await event.context.drizzle
                .select()
                .from(rubricVersions)
                .where(eq(rubricVersions.id, firstId!))
        )[0]!;
        const changedEvent = { context: { drizzle: event.context.drizzle } } as any;
        manifest.rubric.tracks.junior.criteria[0].description = "A revised criterion";
        await writeFile(file, stringify(manifest));
        changedEvent.context.hackathonConfig = parseHackathonConfig(stringify(manifest));
        const secondId = await resolveLiveRubricVersionId(changedEvent, {
            ...season,
            rubric_version_id: firstId,
        });
        expect(secondId).not.toBe(firstId);
        expect(
            await resolveLiveRubricVersionId(changedEvent, {
                ...season,
                rubric_version_id: secondId,
            }),
        ).toBe(secondId);
        const versions = await event.context.drizzle.select().from(rubricVersions);
        expect(versions).toHaveLength(2);
        expect(versions.find((version) => version.id === firstId)?.definition).toEqual(
            first.definition,
        );
        expect(
            (await event.context.drizzle.select().from(seasons).where(eq(seasons.id, 91)))[0]
                ?.rubric_version_id,
        ).toBe(secondId);
    });
});
