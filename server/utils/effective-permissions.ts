import type { PermissionRequirement } from "@basis/schema/permissions";
import { getNethackPermissions, satisfiesNethackRequirement } from "~~/shared/permissions";

/** Authentication is enforced by callers; only nethack gets these participant defaults. */
export function effectiveNethackPermissions(permissions: Iterable<string> | undefined): string[] {
    return getNethackPermissions(permissions);
}

export function hasEffectiveNethackPermission(
    permissions: Iterable<string> | undefined,
    requirement: PermissionRequirement,
): boolean {
    return satisfiesNethackRequirement(effectiveNethackPermissions(permissions), requirement);
}
