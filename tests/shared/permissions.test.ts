import { describe, expect, it } from "vitest";
import {
    DEFAULT_NETHACK_PERMISSIONS,
    NethackPermissions,
    satisfiesNethackRequirement,
} from "~~/shared/permissions";
import {
    effectiveNethackPermissions,
    hasEffectiveNethackPermission,
} from "~~/server/utils/effective-permissions";
describe("granular permission requirements", () => {
    const first = NethackPermissions.Teams.Directory.read;
    const second = NethackPermissions.Projects.Review.read;
    it("supports allOf and anyOf without inventing elevated permissions", () => {
        expect(satisfiesNethackRequirement([first], { allOf: [first, second] })).toBe(false);
        expect(satisfiesNethackRequirement([first, second], { allOf: [first, second] })).toBe(true);
        expect(satisfiesNethackRequirement([second], { anyOf: [first, second] })).toBe(true);
        expect(satisfiesNethackRequirement([], { anyOf: [first, second] })).toBe(false);
    });
    it("never treats a namespace prefix as a wildcard", () => {
        expect(satisfiesNethackRequirement(["Nethack.Teams"], first)).toBe(false);
        expect(satisfiesNethackRequirement(["Nethack.Teams.all"], first)).toBe(true);
    });
    it("ignores local flags, email lists, and legacy roles while supplying participant defaults", () => {
        const permissions = Reflect.apply(effectiveNethackPermissions, undefined, [
            [],
            { is_admin: 1, email: "cindy.cheng-bisz@basischina.com", role: "admin" },
        ]);
        expect(permissions).toEqual(DEFAULT_NETHACK_PERMISSIONS);
        expect(hasEffectiveNethackPermission(["admin", "judge"], first)).toBe(false);
        expect(
            hasEffectiveNethackPermission([], NethackPermissions.Projects.Submissions.create),
        ).toBe(true);
    });
});
