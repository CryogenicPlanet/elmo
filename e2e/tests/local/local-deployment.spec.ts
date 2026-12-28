import { expect, failedResource, test } from "../../test";
import { brandUrl, organizationUrl } from "../../fixtures";
import { openAccountMenu } from "../../interactions";

test.describe("Local has no accounts", () => {
  test("the bare app URL opens straight into the app", async ({ page }) => {
    await page.goto("/");
    await page.waitForURL(/\/app$/, { timeout: 30_000 });
    await expect(page.locator(`a[href="${brandUrl()}"]`).first()).toBeVisible({ timeout: 30_000 });
  });

  test("the account pages lead back to the app", async ({ request }) => {
    for (const path of ["/auth/login", "/auth/register", "/change-password"]) {
      const response = await request.get(path, { maxRedirects: 0, failOnStatusCode: false });
      expect(response.status(), path).toBe(302);
      expect(response.headers().location, path).toBe("/app");
    }
  });

  test("there is no sign-in endpoint and no OAuth server", async ({ request }) => {
    for (const path of ["/api/auth/get-session", "/.well-known/oauth-protected-resource"]) {
      expect((await request.get(path, { failOnStatusCode: false })).status(), path).toBe(404);
    }
  });

  test("the API answers without a key, but not another site's page", async ({ request }) => {
    expect((await request.get("/api/v1/brands")).status()).toBe(200);

    const crossSite = await request.get("/api/v1/brands", {
      headers: { "Sec-Fetch-Site": "cross-site" },
      failOnStatusCode: false,
    });
    expect(crossSite.status()).toBe(403);
  });

  test("nothing offers API keys", async ({ page }) => {
    await page.goto(`${organizationUrl()}/settings`);
    await expect(page.locator(`a[href="${organizationUrl()}/settings/api"]`)).toBeVisible({ timeout: 30_000 });
    await expect(page.locator(`a[href="${organizationUrl()}/settings/api-keys"]`)).toHaveCount(0);
  });
});

test.describe("Local features", () => {
  test("report generation is available", async ({ page }) => {
    await page.goto("/reports");
    await expect(page.getByRole("heading", { name: /reports/i }).first()).toBeVisible({ timeout: 30_000 });
  });

  test("reports are in the switcher on a brand, and the organization's pages are its own", async ({ page }) => {
    await page.goto(`${brandUrl()}`);
    await expect(page.locator(`a[href="${brandUrl()}"][data-sidebar="menu-button"]`)).toBeVisible({ timeout: 30_000 });
    await expect(page.locator(`a[href="${organizationUrl()}/settings/brands"][data-sidebar="menu-button"]`)).toHaveCount(
      0,
    );

    await openAccountMenu(page);
    await expect(page.getByRole("menu").locator('a[href="/reports"]')).toBeVisible({ timeout: 30_000 });

    await page.goto(`${organizationUrl()}/settings`);
    await expect(
      page.locator(`a[href="${organizationUrl()}/settings/brands"][data-sidebar="menu-button"]`),
    ).toBeVisible({ timeout: 30_000 });
    await expect(page.locator(`a[href="${organizationUrl()}/settings/billing"][data-sidebar="menu-button"]`)).toHaveCount(
      0,
    );
  });

  test("the team page is not offered and not reachable — a local install is one user", async ({
    page,
    consoleErrors,
  }) => {
    consoleErrors.allow(failedResource(404, `${organizationUrl()}/settings/members`));
    await page.goto(`${organizationUrl()}/settings`);
    await expect(
      page.locator(`a[href="${organizationUrl()}/settings/members"][data-sidebar="menu-button"]`),
    ).toHaveCount(0);

    await page.goto(`${organizationUrl()}/settings/members`);
    await expect(page.getByText("404 Not Found")).toBeVisible({ timeout: 30_000 });
  });

  test("brands can be created from the UI", async ({ page }) => {
    await page.goto("/app");
    await expect(page.getByRole("link", { name: /new brand/i })).toBeVisible({ timeout: 30_000 });

    await page.goto(`${organizationUrl()}/new`);
    await expect(page.getByLabel("Brand Name")).toBeVisible({ timeout: 30_000 });
    await expect(page.getByLabel("Website")).toBeVisible();
  });

  test("organizations cannot be created — a local install has exactly one", async ({ page }) => {
    await page.goto("/app");
    await expect(page.getByRole("link", { name: /new organization/i })).toHaveCount(0);

    await page.goto("/app/new");
    await page.waitForURL(/\/app$/, { timeout: 30_000 });
  });

  test("stock Elmo branding is used", async ({ page }) => {
    await page.goto(`${brandUrl()}`);

    // The Elmo wordmark, not a whitelabel icon + name.
    await expect(page.getByText("elmo", { exact: true }).first()).toBeVisible({ timeout: 30_000 });
    // Self-hosters get the version and project links a whitelabel build hides.
    await expect(page.locator('a[href="https://github.com/elmohq/elmo"]')).toBeVisible();
  });

  test("the web manifest carries the Elmo icons", async ({ request }) => {
    const response = await request.get("/api/manifest");
    expect(response.status()).toBe(200);

    const manifest = (await response.json()) as { short_name: string; icons: { src: string }[] };
    expect(manifest.short_name).toBe("Elmo");
    expect(manifest.icons.some((icon) => icon.src.startsWith("/icons/elmo-icon"))).toBe(true);
  });

  test("an installed app launches at the app root, not the manifest's own directory", async ({ request }) => {
    const response = await request.get("/api/manifest");
    const manifest = (await response.json()) as { start_url: string; scope: string };

    const manifestUrl = "https://elmo.test/api/manifest";
    expect(new URL(manifest.start_url, manifestUrl).pathname).toBe("/");
    expect(new URL(manifest.scope, manifestUrl).pathname).toBe("/");
  });
});
