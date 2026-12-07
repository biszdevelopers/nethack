import type { H3Event } from "h3";
import { and, eq, gt, isNotNull, isNull, lt, lte, or } from "drizzle-orm";
import type { AccessTokenClaims } from "@basis/schema/auth";
import { revokedAccessTokens, users } from "~~/server/database/schema";
import { getBasisAuthConfig } from "./basis-auth";
import { firstRow } from "./database/query";

/** Retention past a token's own expiry, leaving room for verifier clock tolerance. */
const EXPIRY_RETENTION_SECONDS = 300;
/** Fallback for revocations whose signed event carried no token expiry. */
const UNKNOWN_EXPIRY_RETENTION_SECONDS = 7 * 24 * 60 * 60;

export function invalidAccessToken(): never {
    throw createError({
        statusCode: 401,
        statusMessage: "invalid_token",
        message: "Invalid access token",
    });
}

const unixSeconds = () => Math.floor(Date.now() / 1000);

export async function isAccessTokenRevoked(event: H3Event, jti: string): Promise<boolean> {
    const row = await firstRow(
        event.context.drizzle
            .select({ jti: revokedAccessTokens.jti })
            .from(revokedAccessTokens)
            .where(
                and(
                    eq(revokedAccessTokens.jti, jti),
                    lte(revokedAccessTokens.valid_after, unixSeconds()),
                ),
            )
            .limit(1),
    );
    return Boolean(row);
}

/**
 * Record a delivered revocation. Delivery is retried and each event carries the
 * same access token, so the earliest `valid_after` wins.
 */
export async function revokeAccessToken(
    event: H3Event,
    input: { jti: string; validAfter: number; expiresAt: number | null },
): Promise<void> {
    const db = event.context.drizzle;
    // Insert first, then narrow with guarded updates. Every statement is
    // atomic, so concurrent deliveries always converge on the earliest
    // `valid_after` and a known expiry.
    await db
        .insert(revokedAccessTokens)
        .values({
            jti: input.jti,
            valid_after: input.validAfter,
            expires_at: input.expiresAt,
        })
        .onConflictDoNothing({ target: revokedAccessTokens.jti });
    await db
        .update(revokedAccessTokens)
        .set({ valid_after: input.validAfter })
        .where(
            and(
                eq(revokedAccessTokens.jti, input.jti),
                gt(revokedAccessTokens.valid_after, input.validAfter),
            ),
        );
    if (input.expiresAt !== null) {
        await db
            .update(revokedAccessTokens)
            .set({ expires_at: input.expiresAt })
            .where(
                and(eq(revokedAccessTokens.jti, input.jti), isNull(revokedAccessTokens.expires_at)),
            );
    }
    await db
        .delete(revokedAccessTokens)
        .where(
            or(
                and(
                    isNotNull(revokedAccessTokens.expires_at),
                    lt(revokedAccessTokens.expires_at, unixSeconds() - EXPIRY_RETENTION_SECONDS),
                ),
                and(
                    isNull(revokedAccessTokens.expires_at),
                    lt(
                        revokedAccessTokens.valid_after,
                        unixSeconds() - UNKNOWN_EXPIRY_RETENTION_SECONDS,
                    ),
                ),
            ),
        );
}

/** Invalidate every local session for a basis-auth logout subject. */
export async function endBasisAuthSubjectSessions(event: H3Event, subject: string): Promise<void> {
    const config = getBasisAuthConfig();
    await event.context.drizzle
        .update(users)
        .set({ tokens_valid_after: unixSeconds() })
        .where(and(eq(users.auth_issuer, config.issuer), eq(users.auth_subject, subject)));
}

/**
 * Reject tokens revoked by jti or signed out through a signed backchannel logout.
 */
export async function assertAccessTokenActive(
    event: H3Event,
    claims: Pick<AccessTokenClaims, "sub" | "iat" | "jti">,
): Promise<void> {
    if (await isAccessTokenRevoked(event, claims.jti)) invalidAccessToken();

    const local = await firstRow(
        event.context.drizzle
            .select()
            .from(users)
            .where(
                and(
                    eq(users.auth_issuer, getBasisAuthConfig().issuer),
                    eq(users.auth_subject, claims.sub),
                ),
            )
            .limit(1),
    );
    if (local?.tokens_valid_after != null && claims.iat <= local.tokens_valid_after) {
        invalidAccessToken();
    }
    // Reuse this row for the user lookup later in the same request instead of
    // issuing an identical indexed SELECT. The subject is stored with it so a
    // different token on the same event can never reuse the wrong row.
    if (local) event.context.basisAuthValidatedUser = { subject: claims.sub, user: local };
}
