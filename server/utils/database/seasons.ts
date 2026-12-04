import type { H3Event } from "h3";
import { asc, eq } from "drizzle-orm";
import { seasons } from "~~/server/database/schema";
import { getHackathon } from "./hackathon";
import { firstRow } from "./query";

async function withLiveConfig(event: H3Event, season: Season): Promise<Season> {
    const config = await getHackathon(event);
    const { id: _id, submitted_count: _count, ...settings } = config;
    return { ...season, ...settings };
}

export async function getSeasons(event: H3Event): Promise<Season[]> {
    const rows = (await event.context.drizzle
        .select()
        .from(seasons)
        .orderBy(asc(seasons.id))) as Season[];
    return Promise.all(rows.map((season) => withLiveConfig(event, season)));
}

export async function getSeasonById(event: H3Event, seasonId: number): Promise<Season | null> {
    const row = await firstRow(
        event.context.drizzle.select().from(seasons).where(eq(seasons.id, seasonId)).limit(1),
    );

    return row ? withLiveConfig(event, row as Season) : null;
}

export async function getActiveSeason(event: H3Event): Promise<Season | null> {
    const row = await firstRow(
        event.context.drizzle.select().from(seasons).where(eq(seasons.is_active, 1)).limit(1),
    );

    return row ? withLiveConfig(event, row as Season) : null;
}

export interface ScoreRankVisibility {
    resultsPublished: boolean;
    showScores: boolean;
    showRanking: boolean;
}

/**
 * Use the singleton YAML publication switches; PostgreSQL retains only season identities/data.
 */
export async function getScoreRankVisibilityResolver(
    event: H3Event,
): Promise<(seasonId: number | null | undefined) => ScoreRankVisibility> {
    const config = await getHackathon(event);
    const visibility: ScoreRankVisibility = {
        resultsPublished: !!config.results_published,
        showScores: !!config.show_scores,
        showRanking: !!config.show_ranking,
    };
    return () => visibility;
}
