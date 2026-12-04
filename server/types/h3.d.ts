import type { DrizzleDatabase } from "~~/server/database";
import type { HackathonConfig, HackathonSettings } from "~~/server/utils/hackathon-config";
import type { User } from "~~/shared/database";

declare module "h3" {
    interface H3EventContext {
        /** Process-wide PostgreSQL Drizzle instance. */
        drizzle: DrizzleDatabase;
        /** Per-response nonce shared by the CSP header and Nuxt SSR scripts. */
        cspNonce?: string;
        /** Local user row resolved once while validating the current access token. */
        basisAuthValidatedUser?: { subject: string; user: User };
        /** Per-request merged hackathon state, reused by repeated read helpers. */
        cachedHackathon?: HackathonSettings;
        hackathonConfig?: HackathonConfig;
    }
}

export default {};
