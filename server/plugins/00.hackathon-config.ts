import {
    initializeHackathonConfig,
    startHackathonConfigRefresh,
    stopHackathonConfigRefresh,
} from "~~/server/utils/hackathon-config";

/** Warm the event cache before Nitro accepts requests, then refresh without blocking them. */
export default defineNitroPlugin(async (nitroApp) => {
    await initializeHackathonConfig();
    startHackathonConfigRefresh();
    nitroApp.hooks.hook("close", stopHackathonConfigRefresh);
});
