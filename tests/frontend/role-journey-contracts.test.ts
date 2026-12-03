import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const readSource = (...segments: string[]) =>
    readFileSync(resolve(import.meta.dirname, "..", "..", "app", ...segments), "utf8");

const between = (source: string, start: string, end: string) => {
    const startIndex = source.indexOf(start);
    const endIndex = source.indexOf(end, startIndex + start.length);
    expect(startIndex, `Expected to find ${start}`).toBeGreaterThanOrEqual(0);
    expect(endIndex, `Expected to find the boundary ${end}`).toBeGreaterThan(startIndex);
    return source.slice(startIndex, endIndex);
};

describe("judge action paths", () => {
    const scoringCard = readSource("components", "JudgingCard.vue");
    const judgingQueue = readSource("pages", "judging", "continue.vue");

    it("requires valid scores, a complete comment, and a loaded draft before review", () => {
        expect(scoringCard).toContain("Number.isInteger(value)");
        expect(scoringCard).toContain("value >= criterion.minScore &&");
        expect(scoringCard).toContain("isJudgeCommentReady(props.reasoning)");
        expect(scoringCard).toContain("criteriaComplete.value &&");
        expect(scoringCard).toContain("reasoningComplete.value &&");
        expect(scoringCard).toContain("props.draftReady &&");
        expect(scoringCard).toContain(
            ":disabled=\"!canReview || draftStatus === 'error' || draftStatus === 'saving'\"",
        );
    });

    it("unwraps each judging queue page before reading its items", () => {
        expect(judgingQueue).toContain("apiFetch<GetJudgingQueueResponse>");
        expect(judgingQueue).not.toContain("$fetch<GetJudgingQueueResponse>");
    });

    it("keeps scoring accessible and prevents edits after an evaluation is finalized", () => {
        expect(judgingQueue).toContain("useHead({ title: `Judging queue | ${WEBSITE_NAME}` })");
        expect(scoringCard).toContain('role="radiogroup"');
        expect(scoringCard).toContain(
            ':aria-label="`${score} of ${criterion.maxScore} for ${criterion.name}`"',
        );
        expect(scoringCard).toContain('type="range"');
        expect(scoringCard).toContain(
            ":disabled=\"readOnly || !draftReady || draftStatus === 'loading'\"",
        );
        expect(scoringCard).toContain('if (!props.readOnly) emit("score"');
        expect(scoringCard).toContain('<div v-if="readOnly"');
        expect(scoringCard).toContain("Evaluation submitted");
    });

    it("provides anonymous comment prompts and returns focus to the comment editor", () => {
        expect(scoringCard).toContain('v-for="template in commentGuidance.templates"');
        expect(scoringCard).toContain("appendCommentPrompt(template.body)");
        expect(scoringCard).toContain('v-for="(guideline, index) in commentGuidance.guidelines"');
        expect(scoringCard).toContain(
            "Teams can read this comment anonymously after results are published.",
        );
        expect(scoringCard).toContain("reasoningInput.value?.focus()");
        expect(scoringCard).toContain("setSelectionRange(nextValue.length, nextValue.length)");
    });

    it("saves judge work before changing projects or entering the review step", () => {
        const saveBeforeNavigation = between(
            judgingQueue,
            "async function saveCurrentDraftBeforeNavigation",
            "async function getQueuePage",
        );
        const openReview = between(
            judgingQueue,
            "async function openReview",
            "async function finalizeEvaluation",
        );
        expect(saveBeforeNavigation).toContain("await draft.flush()");
        expect(saveBeforeNavigation).toContain('title: "Draft not saved"');
        expect(saveBeforeNavigation).toContain("return false");
        expect(judgingQueue).toContain("if (!(await saveCurrentDraftBeforeNavigation())) return;");
        expect(openReview.indexOf("await draft.flush()")).toBeLessThan(
            openReview.indexOf('step.value = "review"'),
        );
    });

    it("finalizes once, retains the rubric version, and keeps scores available if draft cleanup fails", () => {
        const finalize = between(
            judgingQueue,
            "async function finalizeEvaluation",
            "function retryQueue",
        );
        expect(finalize).toContain(
            "if (!team || submitting.value || activeFinalized.value) return",
        );
        expect(finalize).toContain("await draft.flush()");
        expect(finalize).toContain("rubric_version_id: draft.rubricVersionId.value");
        expect(judgingQueue).toContain("await draft.clear(team.id)");
        expect(finalize).toContain("recordFinalizedEvaluation(team)");
        expect(finalize).toContain('message.includes("already scored")');
        expect(finalize).toContain('title: "Evaluation submitted"');
        expect(judgingQueue).toContain(
            "Your score is final, but the saved draft could not be cleared.",
        );
        expect(finalize).toContain('title: "Could not submit evaluation"');
    });

    it("supports paginated navigation, retry actions, and unsaved-work route guards", () => {
        expect(judgingQueue).toContain("queuePageSize = 20");
        expect(judgingQueue).toContain("query: { judging: true, page, page_size: queuePageSize }");
        expect(judgingQueue).toContain("async function openNextProject()");
        expect(judgingQueue).toContain("async function openPreviousProject()");
        expect(judgingQueue).toContain("function retryQueue()");
        expect(judgingQueue).toContain(
            "void Promise.all([queueFetch.refresh(), summaryFetch.refresh(), rubricFetch.refresh()])",
        );
        expect(judgingQueue).toContain("onBeforeRouteLeave(async () =>");
        expect(judgingQueue).toContain(
            'window.addEventListener("beforeunload", warnBeforeLeaving)',
        );
        expect(judgingQueue).toContain("return false;");
    });
});

describe("judging history and workspace navigation", () => {
    const historyPage = readSource("pages", "judging", "history", "[seasonId].vue");
    const overview = readSource("pages", "judging", "index.vue");
    const scoringCard = readSource("components", "JudgingCard.vue");
    const queue = readSource("pages", "judging", "continue.vue");

    it("keeps past evaluations reachable after judging closes", () => {
        expect(overview).not.toContain('hackathon.value?.status !== "voting"');
        expect(overview).toContain("`/judging/history/${currentSummary.season_id}`");
        expect(overview).toContain("`/judging/history/${season.season_id}`");
        expect(overview).toContain("Judging is closed for the active season");
    });

    it("loads a read-only history scoped to the signed-in judge", () => {
        expect(historyPage).toContain("`/api/judging/history/${seasonId}`");
        expect(historyPage).toContain("This view is read-only.");
        expect(historyPage).toContain("Your anonymous feedback");
        expect(historyPage).toContain('to="/judging"');
    });

    it("shows every competitor-submittable detail in the left pane and marks blanks", () => {
        expect(scoringCard.indexOf("Project description")).toBeLessThan(
            scoringCard.indexOf('class="judging-divider"'),
        );
        expect(scoringCard.indexOf("AI-use disclosure")).toBeLessThan(
            scoringCard.indexOf('class="judging-divider"'),
        );
        expect(scoringCard.indexOf("Open repository")).toBeLessThan(
            scoringCard.indexOf('class="judging-divider"'),
        );
        for (const blank of [
            "did not provide a project description",
            "did not provide an AI-use disclosure",
            "did not provide a repository link",
            "did not provide a demo link",
        ]) {
            expect(scoringCard).toContain(blank);
        }
        expect(historyPage).toContain("did not provide a project description");
        expect(historyPage).toContain("did not provide a demo link");
    });

    it("offers a draggable, keyboard-resizable divider between the panes", () => {
        expect(scoringCard).toContain('role="separator"');
        expect(scoringCard).toContain('aria-orientation="vertical"');
        expect(scoringCard).toContain('@pointerdown="startResize"');
        expect(scoringCard).toContain('@keydown="resizeWithKeyboard"');
        expect(scoringCard).toContain("localStorage.setItem(SPLIT_STORAGE_KEY");
        expect(scoringCard).toContain("basishacks:judging-split");
    });

    it("provides a project navigator with jump and filter controls", () => {
        expect(queue).toContain("<USlideover");
        expect(queue).toContain("async function jumpToProject");
        expect(queue).toContain("navigatorFilters");
        expect(queue).toContain("Next unscored");
        expect(queue).toContain("Jump to any project in this season's judging queue.");
    });
});
