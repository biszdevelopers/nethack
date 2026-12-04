import { beforeEach, describe, expect, it, vi } from "vitest";
import { createMockEvent } from "./database/helpers";
import { optionalUser, requireUser } from "~~/server/utils/auth";
import { DEFAULT_NETHACK_PERMISSIONS, NethackPermissions } from "~~/shared/permissions";

const basePayload = {
    iss: "https://auth.example.test",
    sub: "subject-1",
    aud: "devconnect://nethack.bisz.dev",
    exp: Math.floor(Date.now() / 1000) + 300,
    iat: Math.floor(Date.now() / 1000),
    type: "access_token" as const,
    client_id: "basishacks",
    scope: "openid nethack.access",
    permissions: [] as string[],
};

describe("server/utils/auth bearer authorization", () => {
    let event: Awaited<ReturnType<typeof createMockEvent>>;

    beforeEach(async () => {
        event = await createMockEvent();
        vi.stubGlobal("createError", (input: any) =>
            Object.assign(new Error(input.message), input),
        );
        vi.stubGlobal("getHeader", () => undefined);
        vi.stubGlobal("getCookie", () => undefined);
    });

    const authenticate = (permissions: string[]) => {
        const user = { id: 1, auth_issuer: basePayload.iss, auth_subject: basePayload.sub } as any;
        const payload = { ...basePayload, permissions };
        event.context.oauth2 = { payload, permissions, user };
        return user;
    };

    it("returns the linked local user when the JWT has the required permission", async () => {
        const user = authenticate([NethackPermissions.Teams.create]);

        await expect(requireUser(event, NethackPermissions.Teams.create)).resolves.toBe(user);
        expect(event.context.oauth2?.permissions).toEqual(DEFAULT_NETHACK_PERMISSIONS);
    });

    it("rejects a missing delegated permission", async () => {
        authenticate([NethackPermissions.Teams.create]);

        await expect(
            requireUser(event, NethackPermissions.Projects.Review.read),
        ).rejects.toMatchObject({
            statusCode: 403,
            statusMessage: "insufficient_permission",
        });
    });

    it("rejects legacy judge role elevation", async () => {
        authenticate(["judge"]);

        await expect(requireUser(event, NethackPermissions.Evaluations.read)).rejects.toMatchObject(
            { statusCode: 403 },
        );
        expect(event.context.oauth2?.permissions).not.toContain(
            NethackPermissions.Evaluations.read,
        );
    });

    it("keeps anonymous reads anonymous when neither bearer nor session cookie exists", async () => {
        await expect(optionalUser(event)).resolves.toBeUndefined();
    });

    it("reuses an already verified bearer context", async () => {
        authenticate([NethackPermissions.Teams.Directory.read]);

        await expect(
            requireUser(event, NethackPermissions.Teams.Directory.read),
        ).resolves.toMatchObject({
            id: 1,
        });
    });
});

describe("nethack participant defaults are not authentication bypasses", () => {
    it("still rejects a request with no bearer token or session", async () => {
        vi.stubGlobal("getHeader", () => undefined);
        vi.stubGlobal("getCookie", () => undefined);
        await expect(
            requireUser({ context: {} } as any, NethackPermissions.Teams.create),
        ).rejects.toMatchObject({ statusCode: 401 });
    });
});
