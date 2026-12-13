import { expect, test } from "@playwright/test";

test("a stalled capture can be skipped at reduced resolution and picked immediately", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const next = window.requestAnimationFrame.bind(window);
    // Slow only the presentation, leaving the browser's clock and input live.
    let slow = false;
    window.requestAnimationFrame = (cb) =>
      next((t) => {
        if (slow) setTimeout(() => cb(performance.now()), 75);
        else cb(t);
      });
    document.addEventListener(
      "presenting",
      () => {
        slow = true;
      },
      true,
    );
    document.addEventListener(
      "settled",
      () => {
        slow = false;
      },
      true,
    );
  });
  await page.goto("/");
  const turn = page.locator("output");
  await expect(turn).toHaveText("Dawn to move", { timeout: 20000 });
  await page.selectOption("#pace", "Instant");
  for (const [x, y] of [
    [612, 490],
    [610, 370],
    [545, 220],
    [543, 317],
  ])
    await page.mouse.click(x, y);
  await page.selectOption("#pace", "Epic");
  await page.mouse.click(610, 370);
  await page.mouse.click(543, 317);
  await expect(turn).toHaveText("Veil to move");
  const canvas = page.locator("canvas");
  await expect(canvas).toHaveAttribute("width", "960");
  await page.keyboard.press("Escape");
  await expect(canvas).toHaveAttribute("width", "1152");
  await expect(canvas).toHaveAttribute("height", "720");
  await page.mouse.click(607, 221);
  await page.mouse.click(609, 315);
  await expect(turn).toHaveText("Dawn to move");
});
