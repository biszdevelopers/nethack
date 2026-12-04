<script setup lang="ts">
const items = [
    { label: "Overview", to: "/dashboard" },
    { label: "Manage team", to: "/dashboard/teams" },
    { label: "Project submission", to: "/dashboard/general" },
];
</script>

<template>
    <NuxtLayout name="default">
        <UNavigationMenu :items="items" class="my-4" :ui="{ link: 'min-h-11' }" />
        <slot />
    </NuxtLayout>
</template>
