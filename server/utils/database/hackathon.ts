import type { H3Event } from "h3";
import { readHackathonConfig, type HackathonSettings } from "~~/server/utils/hackathon-config";

/** Event settings come exclusively from the startup-warmed YAML cache. */
export async function getHackathon(event: H3Event): Promise<HackathonSettings> {
    if (event.context.cachedHackathon) return event.context.cachedHackathon;
    const { rubric: _rubric, ...settings } = await readHackathonConfig(event);
    event.context.cachedHackathon = settings;
    return settings;
}
