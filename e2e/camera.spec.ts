import { expect, test } from "@playwright/test";

test("exploration consumes clicks, respects dialogs and resets to play", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const turn = page.locator("output");
  await expect(turn).toHaveText("Dawn to move", { timeout: 20000 });
  const board = () =>
    page.screenshot({ clip: { x: 300, y: 140, width: 560, height: 435 } });
  const start = await board();
  await page.click("#mortal");
  await page.mouse.click(612, 490);
  await page.mouse.click(610, 370);
  await expect(turn).toHaveText("Dawn to move");
  await page.click("#journal");
  await page.keyboard.press("Escape");
  await expect(page.locator("#guide")).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowUp");
  await page.click("#flip");
  await page.click("#flip");
  await page.keyboard.press("Escape");
  await expect(page.locator("#guide")).toBeHidden();
  await expect.poll(async () => start.equals(await board())).toBe(true);
  // A drag over e2 should not select it, even when the pointer lands on a piece.
  await page.mouse.move(612, 490);
  await page.mouse.down();
  await page.mouse.move(612, 710, { steps: 8 });
  await page.mouse.up();
  await expect.poll(async () => start.equals(await board())).toBe(false);
  await page.click("#general");
  await expect.poll(async () => start.equals(await board())).toBe(true);
  await page.mouse.move(550, 150);
  await page.mouse.down();
  await page.mouse.move(550, 500, { steps: 8 });
  await page.mouse.up();
  await page.mouse.click(606, 510);
  await page.mouse.click(606, 390);
  await expect(turn).toHaveText("Veil to move");
  await page.click("#journal");
  await expect(page.locator("#moves")).toContainText("e4");
  expect(errors).toEqual([]);
});
