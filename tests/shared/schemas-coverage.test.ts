import { describe, expect, it } from "vitest";
import { SaveJudgingDraftRequest, SubmitTeamScoresRequest } from "~~/shared/schemas";

describe("judging request validation boundaries", () => {
    it("defaults omitted draft reasoning and validates supplied dynamic scores", () => {
        expect(
            SaveJudgingDraftRequest.parse({
                scores: { idea: 4 },
                rubric_version_id: 1,
            }),
        ).toEqual({ scores: { idea: 4 }, reasoning: "", rubric_version_id: 1 });
        expect(
            SaveJudgingDraftRequest.safeParse({
                scores: { "Bad ID": 4 },
                rubric_version_id: 1,
            }).success,
        ).toBe(false);
    });

    it("accepts complete judge feedback and rejects an unfilled comment template", () => {
        const base = { scores: { idea: 4 }, rubric_version_id: 1 };
        expect(
            SubmitTeamScoresRequest.safeParse({
                ...base,
                reasoning: "The team explained its design clearly.",
            }).success,
        ).toBe(true);
        expect(
            SubmitTeamScoresRequest.safeParse({
                ...base,
                reasoning: "The team improved {{project area}} clearly.",
            }).success,
        ).toBe(false);
    });
});
