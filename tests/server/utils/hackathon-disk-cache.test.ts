import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
    createHackathonConfigCache,
    parseHackathonConfig,
    readHackathonDiskCache,
    writeHackathonDiskCache,
    HACKATHON_REFRESH_INTERVAL_MS,
} from "~~/server/utils/hackathon-config";

vi.unmock("~~/server/utils/hackathon-config");
let directory: string;
let destination: string;
const config = (announcement: string) =>
    parseHackathonConfig(
        `status: in_progress\nstart_timestamp: 0\nend_timestamp: 0\nevent_title: Test Event\nevent_description: A test event\nannouncement: ${announcement}`,
    );
beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), "nethack-disk-cache-"));
    destination = join(directory, "snapshot.yml");
    vi.stubEnv("YAML_SOURCE_HACKATHON", "remote");
    vi.stubEnv("HACKATHON_CONFIG_PATH", "https://assets.bisz.dev/event.yml");
    vi.stubEnv("HACKATHON_CACHE_PATH", destination);
});
afterEach(async () => {
    vi.unstubAllEnvs();
    await rm(directory, { recursive: true, force: true });
});

describe("persistent event YAML backup", () => {
    it("saves validated snapshots atomically and leaves no temporary files", async () => {
        await writeHackathonDiskCache(config("First"));
        expect((await readHackathonDiskCache()).announcement).toBe("First");
        await writeHackathonDiskCache(config("Second"));
        expect((await readHackathonDiskCache()).announcement).toBe("Second");
        expect(await readdir(directory)).toEqual(["snapshot.yml"]);
    });
    it("cannot replace a good disk snapshot with invalid data", async () => {
        await writeHackathonDiskCache(config("Good"));
        const previous = await readFile(destination, "utf8");
        await expect(
            writeHackathonDiskCache({ ...config("Bad"), status: "invalid" } as any),
        ).rejects.toThrow();
        expect(await readFile(destination, "utf8")).toBe(previous);
    });
    it("rejects corrupt, oversized, missing, or mismatched-source backups", async () => {
        await expect(readHackathonDiskCache()).rejects.toThrow();
        await writeHackathonDiskCache(config("Original"));
        vi.stubEnv("HACKATHON_CONFIG_PATH", "https://assets.bisz.dev/different-event.yml");
        await expect(readHackathonDiskCache()).rejects.toThrow("another source");
        await writeFile(destination, "invalid: true");
        await expect(readHackathonDiskCache()).rejects.toThrow();
        await writeFile(destination, " ".repeat(257 * 1024));
        await expect(readHackathonDiskCache()).rejects.toThrow();
    });
    it("starts offline from disk, retains RAM on later failures, and persists every successful sync", async () => {
        await writeHackathonDiskCache(config("Saved"));
        let now = 0;
        const load = vi
            .fn()
            .mockRejectedValueOnce(new Error("offline"))
            .mockRejectedValueOnce(new Error("still offline"))
            .mockResolvedValueOnce(config("Synced"));
        const fallback = vi.fn(readHackathonDiskCache);
        const persist = vi.fn(writeHackathonDiskCache);
        const cache = createHackathonConfigCache(load, {
            now: () => now,
            loadFallback: fallback,
            persist,
        });
        await cache.initialize();
        expect(cache.read().announcement).toBe("Saved");
        expect(fallback).toHaveBeenCalledOnce();
        now += HACKATHON_REFRESH_INTERVAL_MS;
        await cache.refresh();
        expect(cache.read().announcement).toBe("Saved");
        expect(fallback).toHaveBeenCalledOnce();
        now += HACKATHON_REFRESH_INTERVAL_MS;
        await cache.refresh();
        expect(cache.read().announcement).toBe("Synced");
        expect(persist).toHaveBeenCalledOnce();
        expect((await readHackathonDiskCache()).announcement).toBe("Synced");
    });
    it("persists the initial sync and every refresh, keeping valid RAM if disk writes fail", async () => {
        let now = 0;
        const warning = vi.fn();
        const persist = vi
            .fn(writeHackathonDiskCache)
            .mockRejectedValueOnce(new Error("unwritable"));
        const cache = createHackathonConfigCache(async () => config(`Sync${now}`), {
            now: () => now,
            persist,
            onPersistError: warning,
        });
        await cache.initialize();
        expect(cache.read().announcement).toBe("Sync0");
        expect(warning).toHaveBeenCalledOnce();
        now += HACKATHON_REFRESH_INTERVAL_MS;
        await cache.refresh();
        expect(persist).toHaveBeenCalledTimes(2);
        expect((await readHackathonDiskCache()).announcement).toBe(`Sync${now}`);
    });
    it("fails startup when both the source and disk fallback are unusable", async () => {
        const cache = createHackathonConfigCache(
            async () => {
                throw new Error("offline");
            },
            { loadFallback: readHackathonDiskCache },
        );
        await expect(cache.initialize()).rejects.toMatchObject({ statusCode: 503 });
        expect(cache.read).toThrow();
    });
});
