import type { PermissionRequirement } from "@basis/schema/permissions";
import { hasNethackPermission } from "~~/shared/permissions";

/** Client-only permission state for display decisions; APIs enforce it server-side. */
export function useNethackPermissions() {
    const { permissions, loggedIn } = useBasisAuthSession();

    return {
        permissions,
        can: (requirement: PermissionRequirement) =>
            loggedIn.value && hasNethackPermission(permissions.value, requirement),
    };
}
