import type { H3Event } from "h3";
import { asc, eq } from "drizzle-orm";
import { seasons } from "~~/server/database/schema";
import type { HackathonSettings } from "~~/server/utils/hackathon-config";
import { getHackathon } from "./hackathon";
import { firstRow } from "./query";

type SeasonIdentity = Pick<
    Season,
    | "id"
    | "name"
    | "is_blank_start"
    | "board_approved_at"
    | "board_approved_by"
    | "is_active"
    | "score_curve_preset"
    | "rubric_version_id"
>;

export type LiveSeason = Season & Pick<HackathonSettings, "event_title" | "event_description">;

const seasonIdentity = {
    id: seasons.id,
    name: seasons.name,
    is_blank_start: seasons.is_blank_start,
    board_approved_at: seasons.board_approved_at,
    board_approved_by: seasons.board_approved_by,
    is_active: seasons.is_active,
    score_curve_preset: seasons.score_curve_preset,
    rubric_version_id: seasons.rubric_version_id,
};

async function withLiveConfig(event: H3Event, season: SeasonIdentity): Promise<LiveSeason> {
    const config = await getHackathon(event);
    const { id: _id, submitted_count: _count, ...settings } = config;
    return { ...season, ...settings };
}

export async function getSeasons(event: H3Event): Promise<LiveSeason[]> {
    const rows = (await event.context.drizzle
        .select(seasonIdentity)
        .from(seasons)
        .orderBy(asc(seasons.id))) as SeasonIdentity[];
    return Promise.all(rows.map((season) => withLiveConfig(event, season)));
}

export async function getSeasonById(event: H3Event, seasonId: number): Promise<LiveSeason | null> {
    const row = await firstRow(
        event.context.drizzle
            .select(seasonIdentity)
            .from(seasons)
            .where(eq(seasons.id, seasonId))
            .limit(1),
    );

    return row ? withLiveConfig(event, row as SeasonIdentity) : null;
}

export async function getActiveSeason(event: H3Event): Promise<LiveSeason | null> {
    const row = await firstRow(
        event.context.drizzle
            .select(seasonIdentity)
            .from(seasons)
            .where(eq(seasons.is_active, 1))
            .limit(1),
    );

    return row ? withLiveConfig(event, row as SeasonIdentity) : null;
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
