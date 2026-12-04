/** Validate numeric showcase archive identifiers without accepting trailing text. */
export function parseSeasonId(value: unknown): number | null {
    if (typeof value !== "string" || !/^[1-9]\d*$/.test(value)) return null;
    const id = Number(value);
    return Number.isSafeInteger(id) && id <= 2_147_483_647 ? id : null;
}
