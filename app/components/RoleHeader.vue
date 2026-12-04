<script setup lang="ts">
import type { DropdownMenuItem, NavigationMenuItem } from "@nuxt/ui";
import { NethackPermissions } from "~~/shared/permissions";

const { user, sessionUser, clear } = await useApiUser({ lazy: true });
const { can } = useNethackPermissions();
const toast = useToast();
const navItems = computed<NavigationMenuItem[]>(() => [
    { label: "Home", to: "/", icon: "i-material-symbols-home-outline" },
    { label: "Teams", to: "/dashboard", icon: "i-fluent-people-team-16-filled" },
    { label: "Showcase", to: "/showcase", icon: "i-lucide-spotlight" },
    ...(can(NethackPermissions.Evaluations.read)
        ? [{ label: "Judging", to: "/judging", icon: "i-material-symbols-gavel" }]
        : []),
]);
const accountItems = computed<DropdownMenuItem[][]>(() =>
    sessionUser.value
        ? [
              [
                  {
                      label: user.value?.name || user.value?.email || "Account",
                      type: "label",
                      slot: "account",
                  },
              ],
              [{ label: "Log out", icon: "i-lucide-log-out", onSelect: () => void signOut() }],
          ]
        : [[{ label: "Log in", icon: "i-lucide-log-in", to: "/api/login?redirect=/" }]],
);
async function signOut() {
    try {
        await clear();
        await navigateTo("/");
    } catch (error) {
        toast.add({
            color: "error",
            title: "Could not sign out",
            description: getErrorMessage(error),
        });
    }
}
</script>

<template>
    <UHeader to="/" :toggle="{ class: 'min-h-11 min-w-11' }">
        <template #title>{{ WEBSITE_NAME }}</template>
        <UNavigationMenu :items="navItems" />
        <template #right>
            <UColorModeButton class="min-h-11 min-w-11" />
            <UDropdownMenu
                :items="accountItems"
                :content="{ align: 'end' }"
                :ui="{ content: 'w-80 max-w-[calc(100vw-2rem)]' }"
            >
                <UButton
                    color="neutral"
                    variant="ghost"
                    class="min-h-11 min-w-11 rounded-full p-2"
                    :aria-label="sessionUser ? 'Open account menu' : 'Open guest menu'"
                >
                    <UserAvatar v-if="sessionUser" :user="user" size="sm" />
                    <UAvatar v-else icon="i-lucide-user-round" alt="Guest" size="sm" />
                </UButton>
                <template #account>
                    <div class="min-w-0 py-1">
                        <p class="truncate font-semibold">{{ user?.name || "Account" }}</p>
                        <p class="break-all text-sm font-normal text-muted">{{ user?.email }}</p>
                    </div>
                </template>
            </UDropdownMenu>
        </template>
        <template #body>
            <UNavigationMenu :items="navItems" orientation="vertical" :ui="{ link: 'min-h-11' }" />
        </template>
    </UHeader>
</template>
