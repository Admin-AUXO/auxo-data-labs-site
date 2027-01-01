import { test, expect, type Page } from "@playwright/test";

const LIVE = "https://auxodata.com";

async function open(page: Page, baseURL: string, origin: string, path: string) {
  const loads: string[] = [];
  await page.route(`${LIVE}/**`, async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.startsWith("/api/")) return route.fulfill({ status: 404, json: {} });
    return route.fulfill({ response: await route.fetch({ url: baseURL + url.pathname + url.search }) });
  });
  await page.route("https://www.googletagmanager.com/**", (route) => {
    loads.push(route.request().url());
    return route.fulfill({ contentType: "application/javascript", body: "" });
  });
  await page.goto(origin + path);
  await expect.poll(() => layer(page)).toContain('"event":"page_view"');
  await page.mouse.click(5, 5);
  return loads;
}

const layer = (page: Page) =>
  page.evaluate(() => JSON.stringify((window as unknown as { dataLayer: unknown[] }).dataLayer));

test("Tag Manager loads on the live host only", async ({ page, baseURL }) => {
  const local = await open(page, baseURL!, baseURL!, "/");
  await page.waitForTimeout(3000);
  expect(local).toEqual([]);
  const live = await open(page, baseURL!, LIVE, "/");
  await expect.poll(() => live.length).toBe(1);
});

for (const name of ["Accept", "Decline"]) {
  test(`cookie banner ${name} is not a cta_click`, async ({ page, baseURL }) => {
    await open(page, baseURL!, LIVE, "/");
    await page.getByRole("button", { name, exact: true }).click();
    await expect.poll(() => layer(page)).toContain("auxo_consent_update");
    expect(await layer(page)).not.toContain("cta_click");
  });
}

for (const path of ["/pay/?p=secret-id", "/pay/thanks/?session_id=secret-id"]) {
  test(`payment address stays out of analytics: ${path}`, async ({ page, baseURL }) => {
    await open(page, baseURL!, LIVE, path);
    const clean = LIVE + path.split("?")[0];
    expect(await layer(page)).toContain(`"page_location":"${clean}"`);
    await page.locator('header a[href="/"]').first().click();
    await expect.poll(() => layer(page)).toContain(`"page_referrer":"${clean}"`);
    expect(await layer(page)).not.toContain("secret-id");
  });
}
