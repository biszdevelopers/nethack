import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test("home renders the event schedule", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole("heading", { name: "Welcome to", exact: false })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Theme", exact: true })).toBeVisible();
});

for (const route of ["/showcase", "/showcase/signal", "/showcase/beneath-the-surface"]) {
    test(`${route} renders in both themes and fits mobile`, async ({ page }) => {
        for (const colorScheme of ["light", "dark"] as const) {
            await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
            await page.setViewportSize({ width: 390, height: 844 });
            const response = await page.goto(route);
            expect(response?.status()).toBe(200);
            await expect(page.getByRole("heading").first()).toBeVisible();
            expect(
                await page.evaluate(
                    () => document.documentElement.scrollWidth <= window.innerWidth,
                ),
            ).toBe(true);
            expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
        }
    });
}

for (const route of [
    "/dashboard",
    "/dashboard/teams",
    "/dashboard/general",
    "/judging",
    "/judging/continue",
]) {
    test(`${route} requires sign-in`, async ({ request }) => {
        const response = await request.get(route, { maxRedirects: 0 });
        expect([302, 307]).toContain(response.status());
        expect(response.headers().location).toContain("/api/login");
    });
}

test("removed pages and APIs return 404", async ({ request }) => {
    for (const route of [
        "/developers",
        "/docs",
        "/debug",
        "/voting",
        "/profile",
        "/api/admin/teams",
        "/api/debug/files",
        "/api/ballot",
        "/api/ballot/summary",
        "/api/assets/references",
    ]) {
        expect((await request.get(route)).status(), route).toBe(404);
    }
});
