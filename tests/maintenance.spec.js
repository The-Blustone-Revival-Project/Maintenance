import { expect, test } from "@playwright/test";

test("loads the maintenance configuration and renders the timer", async ({ page }) => {
  await page.goto("/en/index.html");

  await expect(page).toHaveTitle("Maintenance");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("You cannot enter Midgard");
  await expect(page.getByRole("heading", { name: "Time elapsed" })).toBeVisible();
  await expect(page.locator("#days")).toHaveText(/^\d+$/);
  await expect(page.locator(".countdown__unit")).toHaveText("days");
  await expect(page.locator("#clock")).toHaveText(/^\d{2}:\d{2}:\d{2}$/);
  await expect(page.locator("#community-link")).toBeHidden();
  await expect(page.locator("#promos")).toBeHidden();
});

test("uses the configured community URL", async ({ page }) => {
  await page.route("**/config.json", (route) => route.fulfill({
    contentType: "application/json",
    body: JSON.stringify({
      timerType: "countup",
      targetDate: "2023-07-07T00:00:00Z",
      community: { url: "https://community.example.com" },
      promos: { visible: false, items: [] },
    }),
  }));
  await page.goto("/en/index.html");

  await expect(page.getByRole("link", { name: "Go to Community" })).toHaveAttribute(
    "href",
    "https://community.example.com/",
  );
});

test("hides an unsafe community URL", async ({ page }) => {
  await page.route("**/config.json", (route) => route.fulfill({
    contentType: "application/json",
    body: JSON.stringify({ community: { url: "javascript:alert(1)" } }),
  }));
  await page.goto("/en/index.html");

  await expect(page.locator("#community-link")).toBeHidden();
});

test("keeps the community button label on one line", async ({ page }) => {
  await page.route("**/config.json", (route) => route.fulfill({
    contentType: "application/json",
    body: JSON.stringify({ community: { url: "https://community.example.com" } }),
  }));
  await page.setViewportSize({ width: 320, height: 712 });
  await page.goto("/en/index.html");

  const labelLayout = await page.locator("#community-link").evaluate((element) => {
    const range = document.createRange();
    range.selectNodeContents(element);

    return {
      lineCount: range.getClientRects().length,
      contentFits: element.scrollWidth <= element.clientWidth,
    };
  });

  expect(labelLayout.lineCount).toBe(1);
  expect(labelLayout.contentFits).toBe(true);
});

test("locks the complete layout to the artwork coordinate system", async ({ page }) => {
  const measure = async (width, height) => {
    await page.setViewportSize({ width, height });
    await page.goto("/en/index.html");
    return page.evaluate(() => {
      const composition = document.querySelector(".composition").getBoundingClientRect();
      const alert = document.querySelector(".alert").getBoundingClientRect();
      const message = document.querySelector(".message").getBoundingClientRect();
      return {
        compositionLeft: composition.left,
        compositionTop: composition.top,
        compositionWidth: composition.width,
        compositionHeight: composition.height,
        compositionRatio: composition.height / composition.width,
        alertTop: (alert.top - composition.top) / composition.width,
        alertHeight: alert.height / composition.width,
        messageTop: (message.top - composition.top) / composition.width,
        documentWidth: document.documentElement.scrollWidth,
      };
    });
  };

  const pixel7 = await measure(412, 915);
  const reference = await measure(640, 1136);
  const desktop = await measure(1440, 900);

  expect(pixel7.compositionRatio).toBeCloseTo(1136 / 640, 2);
  expect(pixel7.alertTop).toBeCloseTo(reference.alertTop, 3);
  expect(pixel7.alertHeight).toBeCloseTo(reference.alertHeight, 3);
  expect(pixel7.messageTop).toBeCloseTo(reference.messageTop, 3);
  expect(pixel7.documentWidth).toBe(412);
  expect(reference.documentWidth).toBe(640);
  expect(desktop.documentWidth).toBe(1440);
  expect(pixel7.compositionLeft).toBeCloseTo((412 - pixel7.compositionWidth) / 2, 1);
  expect(pixel7.compositionTop).toBeCloseTo((915 - pixel7.compositionHeight) / 2, 1);
  expect(reference.compositionLeft).toBeCloseTo(0, 1);
  expect(reference.compositionTop).toBeCloseTo(0, 1);
  expect(desktop.compositionLeft).toBeCloseTo((1440 - desktop.compositionWidth) / 2, 1);
  expect(desktop.compositionTop).toBeCloseTo((900 - desktop.compositionHeight) / 2, 1);
  expect(desktop.compositionHeight).toBeLessThanOrEqual(900);
});