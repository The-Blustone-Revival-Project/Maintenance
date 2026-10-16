import { expect, test } from "@playwright/test";

const translations = [
  ["/en/index.html", "en", "Maintenance", "You cannot enter Midgard\nat this moment.", "A storm named \"Maintenance\" is currently ravaging Midgard.\nPlease wait until the storm clears.", "Time elapsed", "days", "Go to Community"],
  ["/ja/index.html", "ja", "メンテナンス", "現在、ミッドガルに入ることはできません。", "「メンテナンス」という名の嵐が、現在ミッドガルを襲っています。\n嵐が過ぎ去るまで、しばらくお待ちください。", "経過時間", "日", "コミュニティへ"],
  ["/ko/index.html", "ko", "점검", "현재 미드가르드에 입장할 수 없습니다.", "현재 미드가르드에 ‘점검’이라는 폭풍이 몰아치고 있습니다.\n폭풍이 지나갈 때까지 잠시 기다려 주세요.", "경과 시간", "일", "커뮤니티 바로가기"],
  ["/zh-CN/index.html", "zh-CN", "维护", "目前无法进入米德加尔特。", "一场名为“维护”的风暴正在席卷米德加尔特。\n请耐心等待风暴平息。", "已用时间", "天", "前往社区"],
  ["/zh-TW/index.html", "zh-TW", "維護", "目前無法進入米德加爾特。", "一場名為「維護」的風暴正在席捲米德加爾特。\n請耐心等待風暴平息。", "經過時間", "天", "前往社群"],
];

const expectMultilineText = async (locator, expectedText) => {
  await expect.poll(() => locator.evaluate((element) => Array.from(element.childNodes, (node) => (
    node.nodeName === "BR" ? "\n" : node.textContent
  )).join(""))).toBe(expectedText);
};

for (const [path, language, title, headline, message, timerTitle, dayUnit, communityLabel] of translations) {
  test(`renders the fixed ${language} page`, async ({ page }) => {
    await page.goto(path);
    await expect(page).toHaveTitle(title);
    await expect(page.locator("html")).toHaveAttribute("lang", language);
    await expectMultilineText(page.locator("#headline"), headline);
    await expectMultilineText(page.locator("#message"), message);
    await expect(page.locator("#countdown-title")).toHaveText(timerTitle);
    await expect(page.locator(".countdown__unit")).toHaveText(dayUnit);
    await expect(page.locator("#community-link")).toHaveText(communityLabel);
  });
}

test("page language is independent of the browser locale", async ({ browser }) => {
  const context = await browser.newContext({ locale: "ja-JP" });
  const page = await context.newPage();
  await page.goto("/en/index.html");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page).toHaveTitle("Maintenance");
  await context.close();
});

test("the root page provides an English fallback", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page).toHaveTitle("Maintenance");
});