import { describe, expect, it } from "vitest";
import { DelegatedPermissionSet, permissionSchema } from "@basis/schema/permissions";
import {
    DEFAULT_NETHACK_PERMISSIONS,
    NETHACK_PERMISSION_DEFINITIONS,
    getNethackPermissions,
    hasNethackPermission,
    NethackPermissions,
} from "~~/shared/permissions";
describe("nethack granular permission policy", () => {
    it("defines canonical basis-auth CRUD leaves with unique names", () => {
        const names = NETHACK_PERMISSION_DEFINITIONS.map((entry) => entry.permission);
        expect(new Set(names).size).toBe(names.length);
        for (const permission of names) {
            expect(permissionSchema.parse(permission)).toBe(permission);
            expect(permission).toMatch(/^Nethack\.[A-Z][A-Za-z.]+\.(create|read|update|delete)$/);
        }
    });
    it.each([
        undefined,
        [],
        ["participant"],
        ["judge"],
        ["admin"],
        ["OtherApp.all"],
        ["nethack.obsolete.grant"],
    ])("always adds participant defaults for AT grants %j", (grants) => {
        expect(getNethackPermissions(grants)).toEqual(DEFAULT_NETHACK_PERMISSIONS);
    });
    it("keeps defaults even when the AT already carries elevated granular grants", () => {
        const effective = getNethackPermissions([NethackPermissions.Teams.Directory.read]);
        expect(effective).toEqual(
            expect.arrayContaining([
                ...DEFAULT_NETHACK_PERMISSIONS,
                NethackPermissions.Teams.Directory.read,
            ]),
        );
    });
    it("never translates legacy roles or obsolete action names into elevated access", () => {
        const old = ["admin", "judge", "participant", "nethack.Judging.resultsRead"];
        expect(hasNethackPermission(old, NethackPermissions.Projects.Review.read)).toBe(false);
        expect(hasNethackPermission(old, NethackPermissions.Teams.Directory.read)).toBe(false);
        expect(getNethackPermissions(old)).not.toEqual(expect.arrayContaining(["admin", "judge"]));
    });
    it("matches explicit granular grants case-insensitively and supports namespace wildcards", () => {
        expect(
            hasNethackPermission(
                ["nEtHaCk.TeAmS.dIrEcToRy.ReAd"],
                NethackPermissions.Teams.Directory.read,
            ),
        ).toBe(true);
        expect(
            hasNethackPermission(["Nethack.Teams.all"], NethackPermissions.Teams.Directory.read),
        ).toBe(true);
        expect(
            hasNethackPermission(["Nethack.Teams.all"], NethackPermissions.Projects.Review.read),
        ).toBe(false);
    });
    it("does not grant or evaluate permissions belonging to other apps", () => {
        expect(getNethackPermissions(["OtherApp.Teams.create"])).not.toContain(
            "OtherApp.Teams.create",
        );
        expect(hasNethackPermission(["OtherApp.all"], "OtherApp.Teams.create")).toBe(false);
        expect(
            hasNethackPermission(["OtherApp.all"], NethackPermissions.Teams.Directory.read),
        ).toBe(false);
        expect(new DelegatedPermissionSet([]).has(NethackPermissions.Teams.create)).toBe(false);
        expect(hasNethackPermission([], NethackPermissions.Teams.create)).toBe(true);
    });
});
