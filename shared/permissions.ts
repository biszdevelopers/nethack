import type { PermissionRequirement } from "@basis/schema/permissions";

/** Nethack resource groups and CRUD behavior names follow basis-auth conventions. */
export const NethackPermissions = {
    Teams: {
        create: "Nethack.Teams.create",
        update: "Nethack.Teams.update",
        Members: { read: "Nethack.Teams.Members.read", delete: "Nethack.Teams.Members.delete" },
        Invitations: {
            create: "Nethack.Teams.Invitations.create",
            read: "Nethack.Teams.Invitations.read",
            update: "Nethack.Teams.Invitations.update",
            delete: "Nethack.Teams.Invitations.delete",
        },
        Directory: { read: "Nethack.Teams.Directory.read" },
    },
    Projects: {
        read: "Nethack.Projects.read",
        update: "Nethack.Projects.update",
        Submissions: { create: "Nethack.Projects.Submissions.create" },
        Review: { read: "Nethack.Projects.Review.read" },
    },
    Evaluations: {
        read: "Nethack.Evaluations.read",
        create: "Nethack.Evaluations.create",
        update: "Nethack.Evaluations.update",
        delete: "Nethack.Evaluations.delete",
    },
} as const;

export const NETHACK_PERMISSION_DEFINITIONS = [
    {
        permission: NethackPermissions.Teams.create,
        default: true,
        description: "Create your own team while team creation is open.",
    },
    {
        permission: NethackPermissions.Teams.update,
        default: true,
        description: "Rename your own team while it remains editable.",
    },
    {
        permission: NethackPermissions.Teams.Members.read,
        default: true,
        description: "Read your own team's membership and contact details.",
    },
    {
        permission: NethackPermissions.Teams.Members.delete,
        default: true,
        description: "Leave your team or remove a member from your own team while editing is open.",
    },
    {
        permission: NethackPermissions.Teams.Invitations.create,
        default: true,
        description: "Invite a member to your own team.",
    },
    {
        permission: NethackPermissions.Teams.Invitations.read,
        default: true,
        description: "Read invitations addressed to you and invitations for your own team.",
    },
    {
        permission: NethackPermissions.Teams.Invitations.update,
        default: true,
        description: "Accept an invitation addressed to you.",
    },
    {
        permission: NethackPermissions.Teams.Invitations.delete,
        default: true,
        description:
            "Decline an invitation addressed to you or revoke an invitation for your own team.",
    },
    {
        permission: NethackPermissions.Projects.read,
        default: true,
        description: "Read your own private project; submitted public projects need no grant.",
    },
    {
        permission: NethackPermissions.Projects.update,
        default: true,
        description: "Edit your own team's project and track before final submission.",
    },
    {
        permission: NethackPermissions.Projects.Submissions.create,
        default: true,
        description: "Finalize your own team's project submission while submissions are open.",
    },
    {
        permission: NethackPermissions.Teams.Directory.read,
        default: false,
        description: "Read member/contact details across teams.",
    },
    {
        permission: NethackPermissions.Projects.Review.read,
        default: false,
        description: "Read private project drafts and unpublished score metadata across teams.",
    },
    {
        permission: NethackPermissions.Evaluations.read,
        default: false,
        description:
            "Read the evaluation queue, rubric, progress, drafts, and your evaluation history.",
    },
    {
        permission: NethackPermissions.Evaluations.create,
        default: false,
        description: "Finalize an evaluation of an eligible project other than your own.",
    },
    {
        permission: NethackPermissions.Evaluations.update,
        default: false,
        description: "Save your own evaluation draft.",
    },
    {
        permission: NethackPermissions.Evaluations.delete,
        default: false,
        description: "Discard your own evaluation draft.",
    },
] as const;

export const DEFAULT_NETHACK_PERMISSIONS: readonly string[] = NETHACK_PERMISSION_DEFINITIONS.filter(
    (entry) => entry.default,
).map((entry) => entry.permission);

/** Nethack-only baseline, always added after authentication regardless of AT grants.
 * Legacy roles, local is_admin flags, and grants for other apps confer no access.
 */
export function getNethackPermissions(permissions: Iterable<string> | undefined): string[] {
    const grants = [...(permissions ?? [])].map((permission) => permission.trim());
    return NETHACK_PERMISSION_DEFINITIONS.filter(
        (entry) => entry.default || permissionSatisfiedBy(grants, entry.permission),
    ).map((entry) => entry.permission);
}

/** Case-insensitive permission match with `namespace.all` wildcard support. */
function permissionSatisfiedBy(permissions: Iterable<string>, required: string): boolean {
    const requiredKey = required.trim().toLocaleLowerCase("en-US");
    if (!requiredKey.startsWith("nethack.")) return false;
    for (const permission of permissions) {
        const grantedKey = permission.trim().toLocaleLowerCase("en-US");
        if (grantedKey === requiredKey) return true;
        if (
            grantedKey.endsWith(".all") &&
            requiredKey.startsWith(`${grantedKey.slice(0, -".all".length)}.`)
        ) {
            return true;
        }
    }
    return false;
}

/** Evaluate a basis-auth permission requirement without a runtime schema dependency. */
export function satisfiesNethackRequirement(
    permissions: Iterable<string>,
    requirement?: PermissionRequirement,
): boolean {
    if (!requirement) return true;
    if (typeof requirement === "string") return permissionSatisfiedBy(permissions, requirement);
    if ("allOf" in requirement) {
        return requirement.allOf.every((permission) =>
            permissionSatisfiedBy(permissions, permission),
        );
    }
    return requirement.anyOf.some((permission) => permissionSatisfiedBy(permissions, permission));
}

export function hasNethackPermission(
    permissions: Iterable<string> | undefined,
    requirement: PermissionRequirement,
): boolean {
    return (
        !!requirement &&
        satisfiesNethackRequirement(getNethackPermissions(permissions), requirement)
    );
}
