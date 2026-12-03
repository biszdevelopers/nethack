import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";

const apiDir = resolve(import.meta.dirname, "..", "..", "server", "api");

function routeFiles(dir: string): string[] {
    return readdirSync(dir).flatMap((name) => {
        const full = join(dir, name);
        if (statSync(full).isDirectory()) return routeFiles(full);
        return name.endsWith(".ts") ? [relative(apiDir, full).replace(/\\/g, "/")] : [];
    });
}

/**
 * Routes that must stay reachable without a session, with the mechanism that
 * protects them instead of a role guard. Adding or removing one of these is a
 * deliberate change to this list.
 */
const PUBLIC_ROUTES: Record<string, string> = {
    "auth/basis/backchannel.post.ts": "signed backchannel token",
    "auth/basis/callback.get.ts": "OIDC state, nonce, and PKCE",
    "auth/logout.post.ts": "clears the session cookie",
    "auth/session.get.ts": "returns no user when unauthenticated",
    "login.get.ts": "starts the OIDC authorization code flow",
    "seasons/active.get.ts": "public live season read",
    "seasons/active/rubric.get.ts": "public live rubric read",
    "seasons/index.get.ts": "public season list",
    "users/[id]/profile_picture.get.ts": "public profile image",
    "teams/[id]/index.get.ts": "public team read with optional identity",
    "users/[id]/index.get.ts": "public profile read with optional identity",
};

const ROLE_GUARD = /(?:requireUser|requireJudge|requireAdmin)\s*\(/;
const RATE_LIMITED = /applyRateLimit\s*\(/;

const files = routeFiles(apiDir).sort();

describe("API route guard inventory", () => {
    it("finds every route handler", () => {
        expect(files.length).toBeGreaterThan(20);
    });

    it("guards every non-public route with a role check", () => {
        const unguarded = files.filter((file) => {
            if (PUBLIC_ROUTES[file]) return false;
            return !ROLE_GUARD.test(readFileSync(join(apiDir, file), "utf8"));
        });

        expect(unguarded).toEqual([]);
    });

    it("keeps the public route list honest", () => {
        const guardedPublicRoutes = Object.keys(PUBLIC_ROUTES).filter((file) =>
            ROLE_GUARD.test(readFileSync(join(apiDir, file), "utf8")),
        );
        const publicRoutesMissingFiles = Object.keys(PUBLIC_ROUTES).filter(
            (file) => !files.includes(file),
        );

        expect(guardedPublicRoutes).toEqual([]);
        expect(publicRoutesMissingFiles).toEqual([]);
    });

    it("has no moderator, debug, Graph, media-management, or voting endpoints", () => {
        expect(
            files.filter((file) => /^(admin|debug|_webhooks|assets|ballot)\//.test(file)),
        ).toEqual([]);
    });

    it("rate limits every retained route handler", () => {
        const unlimited = files.filter(
            (file) => !RATE_LIMITED.test(readFileSync(join(apiDir, file), "utf8")),
        );

        expect(unlimited).toEqual([]);
    });
});
