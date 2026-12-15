import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({
    baseURL: "http://127.0.0.1:3010",
    reducedMotion: "reduce",
  });
  page.on("pageerror", (e) => console.log(e.message));
  await page.goto("/");
  await page.waitForSelector("#post", { timeout: 12000 });
  for (const [width, height] of [
    [1440, 900],
    [1280, 650],
    [768, 1024],
    [320, 640],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height });
    await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all([...document.images].map((i) => i.decode()));
    });
    await page.screenshot({
      path: "previews/" + width + ".png",
      fullPage: true,
    });
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth),
      width,
    );
    console.log(
      width,
      await page.evaluate(() => [
        document.documentElement.scrollWidth,
        document.querySelector(".primary").getBoundingClientRect().bottom,
      ]),
    );
  }
  assert.equal(await page.locator("canvas").count(), 0);
  const field = page.locator("#post");
  await page.evaluate(() => (document.documentElement.style.fontSize = "125%"));
  await page.screenshot({ path: "previews/large.png" });
  await page.evaluate(() => (document.documentElement.style.fontSize = ""));
  await field.fill(
    "https://mobile.twitter.com/example/status/12345/photo/1?s=20",
  );
  await field.press("Enter");
  await page.waitForSelector("article");
  await page.screenshot({ path: "previews/match.png", fullPage: true });
  await page.keyboard.press("Tab");
  console.log(await page.evaluate(() => document.activeElement.textContent));
  const response = await page.request.post("/api/delivery", {
    form: { slug: "example" },
    maxRedirects: 0,
  });
  assert.equal(response.status(), 303);
  console.log(new URL(response.headers().location).hostname);
  await page.goto("/kit/example");
  await page.waitForSelector(".primary");
  await page.goto("/kit/missing");
  await page.getByText("This kit is unavailable right now.").waitFor();
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");

  await page.locator(".pixel-snow-canvas").waitFor();
  assert.equal(
    await page
      .getByRole("button", { name: "Reveal portrait of Kabir Taj" })
      .count(),
    0,
  );
} finally {
  await browser.close();
}
