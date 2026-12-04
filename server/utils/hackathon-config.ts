import { mkdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { createHash, randomUUID } from "node:crypto";
import { createError, type H3Event } from "h3";
import { parse, stringify } from "yaml";
import fetch from "node-fetch";
import { z } from "zod";
import { RubricDefinitionSchema } from "~~/shared/schemas";

const MAX_CONFIG_BYTES = 64 * 1024;
const flag = z.union([z.literal(0), z.literal(1), z.boolean()]).transform(Number);
const timestamp = z.union([
    z.number().int().nonnegative().max(8_640_000_000_000_000),
    z.iso.datetime({ offset: true }).transform(Date.parse).pipe(z.number().int().nonnegative()),
]);
const configSchema = z.strictObject({
    id: z.literal(1).default(1),
    status: z.enum(["not_started", "in_progress", "voting", "finished", "paused"]),
    voting_enabled: flag.default(0),
    results_published: flag.default(0),
    show_scores: flag.default(0),
    show_ranking: flag.default(0),
    submitted_count: z.number().int().nonnegative().default(0),
    max_votes_per_user: z.number().int().nonnegative().default(0),
    judging_open: flag.default(0),
    schedule_start: z.string().nullable().default(null),
    schedule_end: z.string().nullable().default(null),
    start_timestamp: timestamp,
    end_timestamp: timestamp,
    voting_start_timestamp: timestamp.default(0),
    voting_end_timestamp: timestamp.default(0),
    results_open_timestamp: timestamp.default(0),
    event_title: z.string().trim().min(1).max(100),
    event_description: z.string().trim().min(1).max(1000),
    theme_name: z.string().nullable().default(null),
    theme_description: z.string().nullable().default(null),
    announcement: z.string().nullable().default(null),
    rubric: z
        .object({ name: z.string().trim().min(1).max(100) })
        .and(RubricDefinitionSchema)
        .optional(),
});

export type HackathonConfig = z.infer<typeof configSchema>;
export type HackathonSettings = Omit<HackathonConfig, "rubric">;

export function parseHackathonConfig(source: string): HackathonConfig {
    if (Buffer.byteLength(source) > MAX_CONFIG_BYTES)
        throw new Error("HACKATHON.yml exceeds 64 KiB");
    return configSchema.parse(parse(source, { maxAliasCount: 0 }));
}

export const HACKATHON_REFRESH_INTERVAL_MS = 10 * 60 * 1000;

export function getHackathonConfigSource(): "local" | "remote" {
    const source = process.env.YAML_SOURCE_HACKATHON?.trim() || "local";
    if (source !== "local" && source !== "remote") {
        throw createError({
            statusCode: 503,
            message:
                "YAML_SOURCE_HACKATHON must be local or remote; database settings are not supported.",
        });
    }
    return source;
}

export function getLocalHackathonConfigPath(): string {
    return resolve(process.env.HACKATHON_CONFIG_PATH?.trim() || "HACKATHON.yml");
}

function getRemoteConfigUrl(): URL {
    const url = new URL(process.env.HACKATHON_CONFIG_PATH?.trim() || "");
    if (
        url.protocol !== "https:" ||
        url.hostname !== "assets.bisz.dev" ||
        url.username ||
        url.password ||
        url.hash ||
        (url.port && url.port !== "443")
    ) {
        throw new Error("Remote event YAML must use HTTPS on assets.bisz.dev");
    }
    return url;
}

/** Only startup and the background refresh loop call this I/O boundary. */
export async function loadHackathonConfig(): Promise<HackathonConfig> {
    if (getHackathonConfigSource() === "remote") {
        const response = await fetch(getRemoteConfigUrl(), {
            redirect: "error",
            signal: AbortSignal.timeout(5000),
            size: MAX_CONFIG_BYTES,
            headers: {
                Accept: "application/yaml, text/yaml, text/plain",
                "Cache-Control": "no-cache",
            },
        });
        if (!response.ok) {
            (response.body as unknown as { destroy?: () => void } | null)?.destroy?.();
            throw new Error("Remote event YAML request failed");
        }
        return parseHackathonConfig(await response.text());
    }
    const path = getLocalHackathonConfigPath();
    const metadata = await stat(path);
    if (!metadata.isFile() || metadata.size > MAX_CONFIG_BYTES) throw new Error("Invalid manifest");
    return parseHackathonConfig(await readFile(path, "utf8"));
}

const diskCacheSchema = z.strictObject({
    version: z.literal(1),
    source: z.string().regex(/^[a-f0-9]{64}$/),
    savedAt: z.iso.datetime(),
    config: configSchema,
});

export function getHackathonDiskCachePath(): string {
    return resolve(process.env.HACKATHON_CACHE_PATH?.trim() || "assets/hackathon-config-cache.yml");
}

function sourceIdentity(): string {
    const kind = getHackathonConfigSource();
    const location = kind === "remote" ? getRemoteConfigUrl().href : getLocalHackathonConfigPath();
    return createHash("sha256").update(`${kind}:${location}`).digest("hex");
}

/** Replace the backup only after a complete, validated snapshot has been written. */
export async function writeHackathonDiskCache(config: HackathonConfig): Promise<void> {
    const document = diskCacheSchema.parse({
        version: 1,
        source: sourceIdentity(),
        savedAt: new Date().toISOString(),
        config,
    });
    const destination = getHackathonDiskCachePath();
    const temporary = `${destination}.${process.pid}.${randomUUID()}.tmp`;
    await mkdir(dirname(destination), { recursive: true });
    try {
        await writeFile(temporary, stringify(document), {
            encoding: "utf8",
            mode: 0o600,
            flag: "wx",
        });
        await rename(temporary, destination);
    } finally {
        await rm(temporary, { force: true });
    }
}

/** Startup fallback must match the configured source and pass current validation. */
export async function readHackathonDiskCache(): Promise<HackathonConfig> {
    const path = getHackathonDiskCachePath();
    const metadata = await stat(path);
    if (!metadata.isFile() || metadata.size > 256 * 1024)
        throw new Error("Invalid event disk cache");
    const source = await readFile(path, "utf8");
    if (Buffer.byteLength(source) > 256 * 1024) throw new Error("Invalid event disk cache");
    const document = diskCacheSchema.parse(parse(source, { maxAliasCount: 0 }));
    if (document.source !== sourceIdentity())
        throw new Error("Event disk cache belongs to another source");
    return document.config;
}

function freezeConfig<T>(value: T): T {
    if (value && typeof value === "object" && !Object.isFrozen(value)) {
        Object.values(value).forEach(freezeConfig);
        Object.freeze(value);
    }
    return value;
}

/** One atomically replaced RAM snapshot; request reads never perform I/O. */
export function createHackathonConfigCache(
    load: () => Promise<HackathonConfig>,
    options: {
        now?: () => number;
        persist?: (config: HackathonConfig) => Promise<void>;
        loadFallback?: () => Promise<HackathonConfig>;
        onRefreshError?: () => void;
        onPersistError?: () => void;
        onFallback?: () => void;
    } = {},
) {
    const now = options.now ?? Date.now;
    let value: HackathonConfig | undefined;
    let pending: Promise<void> | undefined;
    let nextRefreshAt = 0;
    let timer: ReturnType<typeof setInterval> | undefined;

    const unavailable = () =>
        createError({
            statusCode: 503,
            message: "Event YAML cache is not initialized. Startup must load a valid manifest.",
        });
    const reload = (): Promise<void> => {
        nextRefreshAt = now() + HACKATHON_REFRESH_INTERVAL_MS;
        pending = Promise.resolve()
            .then(load)
            .then(async (candidate) => {
                try {
                    await options.persist?.(candidate);
                } catch {
                    options.onPersistError?.();
                }
                value = freezeConfig(candidate);
            })
            .catch(async () => {
                if (!value) {
                    try {
                        if (!options.loadFallback) throw unavailable();
                        value = freezeConfig(await options.loadFallback());
                        options.onFallback?.();
                        return;
                    } catch {
                        throw unavailable();
                    }
                }
                options.onRefreshError?.();
            })
            .finally(() => {
                pending = undefined;
            });
        return pending;
    };

    const initialize = (): Promise<void> => (value ? Promise.resolve() : (pending ?? reload()));
    const read = (): HackathonConfig => {
        if (!value) throw unavailable();
        return value;
    };
    const refresh = (): Promise<void> => {
        if (pending) return pending;
        if (!value) return Promise.reject(unavailable());
        return now() >= nextRefreshAt ? reload() : Promise.resolve();
    };
    const start = () => {
        read();
        if (timer) return;
        timer = setInterval(() => {
            void refresh();
        }, HACKATHON_REFRESH_INTERVAL_MS);
        timer.unref?.();
    };
    const stop = () => {
        if (timer) clearInterval(timer);
        timer = undefined;
    };
    return { initialize, read, refresh, start, stop };
}

const cache = createHackathonConfigCache(loadHackathonConfig, {
    persist: writeHackathonDiskCache,
    loadFallback: readHackathonDiskCache,
    onPersistError: () =>
        console.warn("[Event YAML] Could not update disk backup; retaining the previous backup."),
    onFallback: () =>
        console.warn(
            "[Event YAML] Source unavailable at startup; using the validated disk backup.",
        ),
    onRefreshError: () =>
        console.warn("[Event YAML] Refresh failed; retaining the last validated RAM snapshot."),
});

export const initializeHackathonConfig = () => cache.initialize();
export const startHackathonConfigRefresh = () => cache.start();
export const stopHackathonConfigRefresh = () => cache.stop();

/** Capture the current RAM snapshot once for each request. Never loads or waits on a refresh. */
export async function readHackathonConfig(event?: H3Event): Promise<HackathonConfig> {
    if (event?.context.hackathonConfig) return event.context.hackathonConfig;
    const value = cache.read();
    if (event) event.context.hackathonConfig = value;
    return value;
}
