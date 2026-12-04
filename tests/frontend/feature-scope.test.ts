import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(import.meta.dirname, "../..");
const files = (directory: string): string[] =>
    readdirSync(resolve(root, directory), { withFileTypes: true }).flatMap((entry) =>
        entry.isDirectory() ? files(`${directory}/${entry.name}`) : [`${directory}/${entry.name}`],
    );

describe("application feature scope", () => {
    it("only registers home, teams, judging, and showcase", () => {
        expect(files("app/pages").sort()).toEqual(
            [
                "app/pages/index.vue",
                "app/pages/dashboard/index.vue",
                "app/pages/dashboard/general.vue",
                "app/pages/dashboard/teams/index.vue",
                "app/pages/judging/index.vue",
                "app/pages/judging/continue.vue",
                "app/pages/judging/history/[seasonId].vue",
                "app/pages/showcase/index.vue",
                "app/pages/showcase/signal.vue",
                "app/pages/showcase/beneath-the-surface.vue",
                "app/pages/showcase/seasons/[id].vue",
            ].sort(),
        );
        expect(readFileSync(resolve(root, "app/pages/index.vue"), "utf8")).toContain("Welcome to");
    });

    it("retains judging progress and removes profile and season mutation routes", () => {
        const routes = files("server/api");
        expect(routes).toContain("server/api/judging/summary.get.ts");
        expect(
            routes.filter((file) => /^server\/api\/users\/.+\.(patch|post|delete)\.ts$/.test(file)),
        ).toEqual([]);
        expect(
            routes.filter((file) =>
                /^server\/api\/seasons\/.+\.(patch|post|delete)\.ts$/.test(file),
            ),
        ).toEqual([]);
        expect(files("server/routes").some((file) => /\/docs(?:\/|\.)/.test(file))).toBe(false);
    });
});
