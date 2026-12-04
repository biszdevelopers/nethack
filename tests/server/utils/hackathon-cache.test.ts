import { afterEach, describe, expect, it, vi } from "vitest";
import { stringify } from "yaml";
import {
    createHackathonConfigCache,
    loadHackathonConfig,
    parseHackathonConfig,
    HACKATHON_REFRESH_INTERVAL_MS as interval,
    type HackathonConfig,
} from "~~/server/utils/hackathon-config";

vi.unmock("~~/server/utils/hackathon-config");
const { remote } = vi.hoisted(() => ({ remote: vi.fn() }));
vi.mock("node-fetch", () => ({ default: remote }));
const value = (announcement: string) =>
    parseHackathonConfig(
        stringify({
            status: "in_progress",
            start_timestamp: 0,
            end_timestamp: 0,
            event_title: "Test Event",
            event_description: "A test event",
            announcement,
        }),
    );
const deferred = <T>() => {
    let resolve!: (value: T) => void;
    const promise = new Promise<T>((done) => {
        resolve = done;
    });
    return { promise, resolve };
};
afterEach(() => {
    vi.unstubAllEnvs();
    vi.useRealTimers();
    remote.mockReset();
});

describe("RAM cache lifecycle", () => {
    it("loads at startup, deduplicates startup calls, and never lazy-loads from reads", async () => {
        const first = deferred<HackathonConfig>();
        const load = vi.fn(() => first.promise);
        const cache = createHackathonConfigCache(load);
        expect(cache.read).toThrow("not initialized");
        await expect(cache.refresh()).rejects.toMatchObject({ statusCode: 503 });
        expect(load).not.toHaveBeenCalled();
        const startup = cache.initialize();
        expect(cache.initialize()).toBe(startup);
        await Promise.resolve();
        expect(load).toHaveBeenCalledOnce();
        expect(cache.read).toThrow();
        first.resolve(value("Ready"));
        await startup;
        expect(cache.read().announcement).toBe("Ready");
        expect(Object.isFrozen(cache.read())).toBe(true);
        await cache.initialize();
        expect(load).toHaveBeenCalledOnce();
    });
    it("rejects startup failure with no database or file fallback", async () => {
        const load = vi.fn().mockRejectedValue(new Error("source unavailable"));
        const cache = createHackathonConfigCache(load);
        await expect(cache.initialize()).rejects.toMatchObject({ statusCode: 503 });
        expect(cache.read).toThrow();
        expect(load).toHaveBeenCalledOnce();
    });
    it("keeps reads instant during a slow refresh and atomically replaces the snapshot", async () => {
        let now = 0;
        const next = deferred<HackathonConfig>();
        const load = vi
            .fn()
            .mockResolvedValueOnce(value("Old"))
            .mockImplementationOnce(() => next.promise);
        const cache = createHackathonConfigCache(load, { now: () => now });
        await cache.initialize();
        const old = cache.read();
        now = interval - 1;
        await cache.refresh();
        expect(load).toHaveBeenCalledOnce();
        now++;
        const pending = cache.refresh();
        expect(cache.refresh()).toBe(pending);
        await Promise.resolve();
        expect(load).toHaveBeenCalledTimes(2);
        expect(cache.read()).toBe(old);
        now += interval;
        expect(cache.refresh()).toBe(pending);
        next.resolve(value("New"));
        await pending;
        expect(cache.read().announcement).toBe("New");
        expect(old.announcement).toBe("Old");
    });
    it("keeps valid data on failure and waits ten minutes before another attempt", async () => {
        let now = 0;
        const warn = vi.fn();
        const load = vi
            .fn()
            .mockResolvedValueOnce(value("Valid"))
            .mockRejectedValueOnce(new Error("failed refresh"))
            .mockResolvedValueOnce(value("Recovered"));
        const cache = createHackathonConfigCache(load, { now: () => now, onRefreshError: warn });
        await cache.initialize();
        const old = cache.read();
        now += interval;
        await cache.refresh();
        expect(cache.read()).toBe(old);
        expect(warn).toHaveBeenCalledOnce();
        await cache.refresh();
        expect(load).toHaveBeenCalledTimes(2);
        now += interval;
        await cache.refresh();
        expect(cache.read().announcement).toBe("Recovered");
    });
    it("refreshes on a timer without traffic and cancels it on shutdown", async () => {
        vi.useFakeTimers();
        vi.setSystemTime(0);
        const load = vi.fn().mockResolvedValue(value("Timed"));
        const cache = createHackathonConfigCache(load);
        await cache.initialize();
        cache.start();
        cache.start();
        try {
            await vi.advanceTimersByTimeAsync(interval - 1);
            expect(load).toHaveBeenCalledOnce();
            await vi.advanceTimersByTimeAsync(1);
            expect(load).toHaveBeenCalledTimes(2);
            cache.stop();
            await vi.advanceTimersByTimeAsync(interval);
            expect(load).toHaveBeenCalledTimes(2);
        } finally {
            cache.stop();
        }
    });
});

describe("remote YAML loader", () => {
    const configure = (url: string) => {
        vi.stubEnv("YAML_SOURCE_HACKATHON", "remote");
        vi.stubEnv("HACKATHON_CONFIG_PATH", url);
    };
    it("fetches the exact assets URL with bounded size/time and redirects disabled", async () => {
        configure("https://assets.bisz.dev/events/round1.yml");
        remote.mockResolvedValue({ ok: true, text: async () => stringify(value("Remote")) });
        expect((await loadHackathonConfig()).announcement).toBe("Remote");
        const [url, options] = remote.mock.calls[0]!;
        expect(url.href).toBe("https://assets.bisz.dev/events/round1.yml");
        expect(options).toMatchObject({ redirect: "error", size: 64 * 1024 });
        expect(options.signal).toBeInstanceOf(AbortSignal);
    });
    it.each([
        "http://assets.bisz.dev/event.yml",
        "https://other.example/event.yml",
        "https://assets.bisz.dev.evil.example/event.yml",
        "https://user:secret@assets.bisz.dev/event.yml",
        "https://assets.bisz.dev:8443/event.yml",
        "https://assets.bisz.dev/event.yml#fragment",
        "",
    ])("rejects an invalid source before fetching: %s", async (url) => {
        configure(url);
        await expect(loadHackathonConfig()).rejects.toThrow();
        expect(remote).not.toHaveBeenCalled();
    });
    it("rejects failed HTTP responses, malformed YAML, and oversized content", async () => {
        configure("https://assets.bisz.dev/event.yml");
        const destroy = vi.fn();
        remote.mockResolvedValueOnce({ ok: false, body: { destroy } });
        await expect(loadHackathonConfig()).rejects.toThrow();
        expect(destroy).toHaveBeenCalledOnce();
        remote.mockResolvedValueOnce({ ok: true, text: async () => "status: invalid" });
        await expect(loadHackathonConfig()).rejects.toThrow();
        remote.mockResolvedValueOnce({ ok: true, text: async () => " ".repeat(65 * 1024) });
        await expect(loadHackathonConfig()).rejects.toThrow();
    });
});
