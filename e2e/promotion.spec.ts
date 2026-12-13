import { settledBoard } from "./settled";
import { writeFile } from "node:fs/promises";
import { test, expect } from "@playwright/test";

test.use({ viewport: { width: 1152, height: 720 } });
test("cancel a promotion, then skip on either side of the reveal and reload", async ({
  page,
}) => {
  test.setTimeout(60000);
  await page.goto("/");
  const turn = page.locator("output");
  await expect(turn).toHaveText("Dawn to move", { timeout: 20000 });
  const enter = async (m: string) => {
    await page.click("#journal");
    await page.fill("#notation", m);
    await page.press("#notation", "Enter");
    await expect(page.locator("#ledger")).toBeHidden();
  };
  await page.selectOption("#pace", "Instant");
  for (const m of ["a4", "h5", "a5", "h4", "a6", "h3", "axb7", "hxg2"])
    await enter(m);
  await page.selectOption("#pace", "Epic");
  await page.mouse.click(426, 220);
  await page.mouse.click(369, 180);
  await expect(page.locator("#promotion")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(turn).toHaveText("Dawn to move");
  await page.mouse.click(369, 180);
  await page.click("#promotion button[value=q]");
  const phase = async (role: string) =>
    page.waitForFunction(
      (r) => document.querySelector("canvas")?.dataset.promotion === r,
      role,
      { timeout: 10000 },
    );
  await phase("p");
  await phase("q");
  await page.keyboard.press("Escape");
  await expect(page.locator("[data-promotion]")).toHaveCount(0);
  await expect(turn).toHaveText("Veil to move");
  await enter("g2h1n");
  await phase("p");
  await page.click("#skip");
  await expect(page.locator("[data-promotion]")).toHaveCount(0);
  await expect(turn).toHaveText("Dawn to move");
  const board = () =>
    page.screenshot({ clip: { x: 270, y: 125, width: 620, height: 480 } });
  const settled = await settledBoard(page);
  await page.reload();
  await expect(turn).toHaveText("Dawn to move", { timeout: 15000 });
  try {
    await expect.poll(async () => settled.equals(await board())).toBe(true);
  } catch (error) {
    await writeFile(test.info().outputPath("before.png"), settled);
    await writeFile(test.info().outputPath("after.png"), await board());
    throw error;
  }
  await page.click("#journal");
  await expect(page.locator("#moves li:last-child span")).toHaveText([
    "5",
    "bxa8=Q",
    "gxh1=N",
  ]);
});
