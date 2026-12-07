import { beforeEach, describe, expect, it, vi } from "vitest";
import { createMockEvent } from "./database/helpers";

const ISSUER = "https://auth.example.test";
const RESOURCE = "devconnect://nethack.bisz.dev";

let event: Awaited<ReturnType<typeof createMockEvent>>;

beforeEach(async () => {
    process.env.BASIS_AUTH_ISSUER = ISSUER;
    process.env.BASIS_AUTH_CLIENT_ID = "basishacks";
    process.env.BASIS_AUTH_CLIENT_SECRET = "secret";
    process.env.BASIS_AUTH_RESOURCE = RESOURCE;
    delete process.env.BASIS_AUTH_RESOURCE_SECRET;
    event = (await createMockEvent()) as any;
});

function seedIdentity(subject: string) {
    event.context.drizzle
        .prepare("INSERT INTO users(email, auth_issuer, auth_subject) VALUES(?, ?, ?)")
        .bind(`${subject}@example.com`, ISSUER, subject)
        .run();
}

describe("basis-auth access-token revocations", () => {
    it("denies a revoked jti once its valid-after time has passed", async () => {
        const { isAccessTokenRevoked, revokeAccessToken } =
            await import("~~/server/utils/basis-auth-state");
        const now = Math.floor(Date.now() / 1000);

        await revokeAccessToken(event, { jti: "jti-1", validAfter: now - 1, expiresAt: now + 600 });

        await expect(isAccessTokenRevoked(event, "jti-1")).resolves.toBe(true);
        await expect(isAccessTokenRevoked(event, "jti-2")).resolves.toBe(false);
    });

    it("honours a valid-after time that is still in the future", async () => {
        const { isAccessTokenRevoked, revokeAccessToken } =
            await import("~~/server/utils/basis-auth-state");
        const now = Math.floor(Date.now() / 1000);

        await revokeAccessToken(event, {
            jti: "jti-future",
            validAfter: now + 60,
            expiresAt: null,
        });

        await expect(isAccessTokenRevoked(event, "jti-future")).resolves.toBe(false);
    });

    it("keeps the earliest valid-after time across retried deliveries", async () => {
        const { isAccessTokenRevoked, revokeAccessToken } =
            await import("~~/server/utils/basis-auth-state");
        const now = Math.floor(Date.now() / 1000);

        await revokeAccessToken(event, { jti: "jti-3", validAfter: now + 60, expiresAt: null });
        await revokeAccessToken(event, { jti: "jti-3", validAfter: now - 1, expiresAt: now + 600 });

        await expect(isAccessTokenRevoked(event, "jti-3")).resolves.toBe(true);
    });
});

describe("basis-auth subject state", () => {
    it("rejects tokens issued at or before a local logout barrier", async () => {
        const { assertAccessTokenActive, endBasisAuthSubjectSessions } =
            await import("~~/server/utils/basis-auth-state");
        seedIdentity("subject-1");
        await endBasisAuthSubjectSessions(event, "subject-1");

        const barrier = Math.floor(Date.now() / 1000);
        await expect(
            assertAccessTokenActive(event, { sub: "subject-1", iat: barrier - 60, jti: "a" }),
        ).rejects.toMatchObject({ statusCode: 401 });
        await expect(
            assertAccessTokenActive(event, { sub: "subject-1", iat: barrier + 1, jti: "b" }),
        ).resolves.toBeUndefined();
    });

    it("rejects revoked jti values before any other state lookup", async () => {
        const { assertAccessTokenActive, revokeAccessToken } =
            await import("~~/server/utils/basis-auth-state");
        const now = Math.floor(Date.now() / 1000);
        await revokeAccessToken(event, { jti: "revoked", validAfter: now - 1, expiresAt: null });

        await expect(
            assertAccessTokenActive(event, { sub: "subject-2", iat: now, jti: "revoked" }),
        ).rejects.toMatchObject({ statusCode: 401 });
    });

    it("validates production sessions without a network user-state lookup", async () => {
        vi.stubEnv("NODE_ENV", "production");
        vi.stubEnv("CURRENT_URL_ORIGIN", "https://hacks.example.test");
        const fetchMock = vi.fn(() => {
            throw new Error("Network unavailable");
        });
        vi.stubGlobal("fetch", fetchMock);
        const { assertAccessTokenActive } = await import("~~/server/utils/basis-auth-state");
        seedIdentity("active");
        await expect(
            assertAccessTokenActive(event, {
                sub: "active",
                iat: Math.floor(Date.now() / 1000),
                jti: "active-token",
            }),
        ).resolves.toBeUndefined();
        expect(fetchMock).not.toHaveBeenCalled();
    });
});
