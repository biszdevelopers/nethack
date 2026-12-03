import { readLimitedRequestBody } from "~~/server/utils/limited-json-body";

const API_REQUEST_BODY_MAX_BYTES = 1024 * 1024;
const BODY_METHODS = new Set(["DELETE", "PATCH", "POST", "PUT"]);

/** Bound API request buffering before route handlers and schema validation run. */
export default defineEventHandler(async (event) => {
    // Apply the same limit regardless of query strings.
    const pathname = event.path.split("?")[0]!;
    if (!pathname.startsWith("/api/")) return;
    const method = event.method.toUpperCase();
    if (!BODY_METHODS.has(method)) return;

    event._requestBody = (await readLimitedRequestBody(
        event,
        API_REQUEST_BODY_MAX_BYTES,
    )) as unknown as BodyInit;
});
