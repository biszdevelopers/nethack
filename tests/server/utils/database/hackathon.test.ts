import { beforeEach, describe, expect, it, vi } from "vitest";
import { getHackathon } from "~~/server/utils/database/hackathon";
import { parseHackathonConfig, readHackathonConfig } from "~~/server/utils/hackathon-config";
const snapshot = () =>
    parseHackathonConfig(
        "status: in_progress\nstart_timestamp: 0\nend_timestamp: 0\nsubmitted_count: 9\nevent_title: RAM Event\nevent_description: From RAM\ntheme_name: From RAM",
    );
const withoutDatabase = () =>
    ({
        context: {
            get drizzle() {
                throw new Error("Must not access PostgreSQL");
            },
        },
    }) as any;
describe("RAM-only event settings", () => {
    beforeEach(() => {
        vi.mocked(readHackathonConfig).mockReset();
        vi.mocked(readHackathonConfig).mockResolvedValue(snapshot());
    });
    it("returns YAML settings without any database read or write", async () => {
        expect(await getHackathon(withoutDatabase())).toMatchObject({
            id: 1,
            status: "in_progress",
            event_title: "RAM Event",
            event_description: "From RAM",
            theme_name: "From RAM",
            submitted_count: 9,
        });
    });
    it("pins the snapshot within a request across a cache replacement", async () => {
        const event = withoutDatabase();
        const first = await getHackathon(event);
        vi.mocked(readHackathonConfig).mockResolvedValue({ ...snapshot(), status: "finished" });
        expect(await getHackathon(event)).toBe(first);
        expect(await getHackathon(withoutDatabase())).toMatchObject({ status: "finished" });
        expect(readHackathonConfig).toHaveBeenCalledTimes(2);
    });
    it("never falls back to PostgreSQL when cache initialization failed", async () => {
        vi.mocked(readHackathonConfig).mockRejectedValue({ statusCode: 503 });
        await expect(getHackathon(withoutDatabase())).rejects.toMatchObject({ statusCode: 503 });
    });
});
