import { and, desc, eq } from "drizzle-orm";
import type { H3Event } from "h3";
import { isDeepStrictEqual } from "node:util";
import { withDefaultRubricCommentGuidance, type RubricDefinition } from "~~/shared/rubric";
import { rubricVersions, seasons, teams } from "~~/server/database/schema";
import { firstRow, lockForUpdateIfSupported } from "./query";
import { readHackathonConfig } from "~~/server/utils/hackathon-config";

type RubricSeason = Pick<Season, "id" | "is_active" | "rubric_version_id">;

/** Materialize the manifest as an immutable version before returning its database ID. */
export async function resolveLiveRubricVersionId(event: H3Event, season: RubricSeason) {
    if (season.is_active !== 1) return season.rubric_version_id;
    const { rubric } = await readHackathonConfig(event);
    if (!rubric) return season.rubric_version_id;

    const { name, ...rawDefinition } = rubric;
    const definition = withDefaultRubricCommentGuidance(rawDefinition);
    const matches = (version: typeof rubricVersions.$inferSelect | undefined) =>
        version?.season_id === season.id &&
        version.name === name &&
        isDeepStrictEqual(withDefaultRubricCommentGuidance(version.definition), definition);
    const db = event.context.drizzle;
    const current = await firstRow(
        db
            .select()
            .from(rubricVersions)
            .where(eq(rubricVersions.id, season.rubric_version_id ?? -1))
            .limit(1),
    );
    if (matches(current)) return current!.id;

    return db.transaction(async (tx) => {
        const [locked] = await lockForUpdateIfSupported(
            tx
                .select({
                    id: seasons.id,
                    is_active: seasons.is_active,
                    rubric_version_id: seasons.rubric_version_id,
                })
                .from(seasons)
                .where(eq(seasons.id, season.id)),
        );
        if (!locked || locked.is_active !== 1) return locked?.rubric_version_id ?? null;
        const versions = await tx
            .select()
            .from(rubricVersions)
            .where(eq(rubricVersions.season_id, season.id))
            .orderBy(desc(rubricVersions.version));
        const existing = versions.find(matches);
        if (existing && existing.id === locked.rubric_version_id) return existing.id;

        await validateSubmittedTracks(tx, season.id, definition);
        const [version] = existing
            ? [existing]
            : await tx
                  .insert(rubricVersions)
                  .values({
                      season_id: season.id,
                      version: (versions[0]?.version ?? 0) + 1,
                      name,
                      definition,
                      created_at: new Date(),
                  })
                  .returning();
        if (!version)
            throw createError({ statusCode: 500, message: "Failed to save YAML rubric version" });
        await tx
            .update(seasons)
            .set({ rubric_version_id: version.id })
            .where(eq(seasons.id, season.id));
        return version.id;
    });
}

type RubricQuery = Pick<H3Event["context"]["drizzle"], "selectDistinct">;

async function validateSubmittedTracks(
    db: RubricQuery,
    seasonId: number,
    definition: RubricDefinition,
) {
    const submittedTracks = await db
        .selectDistinct({ pathway: teams.pathway })
        .from(teams)
        .where(and(eq(teams.season_id, seasonId), eq(teams.project_submitted, 1)));
    if (
        submittedTracks.some(
            ({ pathway }) => !pathway || !Object.hasOwn(definition.tracks, pathway),
        )
    ) {
        throw createError({
            statusCode: 409,
            message: "Move submitted teams to a remaining track before removing this rubric track.",
        });
    }
}

export async function getRubricVersionForSeason(event: H3Event, seasonId: number) {
    const season = await firstRow(
        event.context.drizzle
            .select({
                id: seasons.id,
                is_active: seasons.is_active,
                rubric_version_id: seasons.rubric_version_id,
            })
            .from(seasons)
            .where(eq(seasons.id, seasonId))
            .limit(1),
    );
    if (!season) return null;
    const versionId = await resolveLiveRubricVersionId(event, season);
    if (!versionId) return null;

    return (
        (await firstRow(
            event.context.drizzle
                .select()
                .from(rubricVersions)
                .where(
                    and(eq(rubricVersions.id, versionId), eq(rubricVersions.season_id, seasonId)),
                )
                .limit(1),
        )) ?? null
    );
}
