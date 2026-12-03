import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
const source = readFileSync(
    new URL("../../app/components/RoleHeader.vue", import.meta.url),
    "utf8",
);
describe("focused navigation", () => {
    it("exposes teams and showcase and gates judging by permission", () => {
        expect(source).toContain('to: "/dashboard"');
        expect(source).toContain('to: "/showcase"');
        expect(source).toContain("can(NethackPermissions.Evaluations.read)");
        expect(source).toContain('to: "/judging"');
        expect(source).not.toMatch(/\/(developers|voting|profile|rules)/);
    });
    it("keeps theme and authentication actions reachable", () => {
        expect(source).toContain("UColorModeButton");
        expect(source).toContain("UDropdownMenu");
        expect(source).toContain('<UserAvatar v-if="sessionUser"');
        expect(source).toContain('alt="Guest"');
        expect(source).toContain("user?.email");
        expect(source).toContain("user?.name");
        expect(source).toContain("Log in");
        expect(source).toContain("Log out");
        expect(source).toContain("await clear()");
        expect(source).toContain('orientation="vertical"');
        expect(source).toContain("min-h-11");
    });
});
