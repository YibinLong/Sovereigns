import { settledBoard } from "./settled";
import { test, expect } from "@playwright/test";

test("shared-screen turns change orientation on skip, reload and instant play", async ({
  page,
}) => {
  await page.goto("/");
  const turn = page.locator("output");
  await expect(turn).toHaveText("Dawn to move", { timeout: 20000 });
  await page.click("#sound");
  await page.check("#alternate");
  await page.keyboard.press("Escape");
  await page.selectOption("#pace", "Epic");
  await page.mouse.click(610, 490);
  await page.mouse.click(610, 370);
  await expect(turn).toHaveText("Veil to move");
  await page.click("#skip");
  const board = () =>
    page.screenshot({ clip: { x: 270, y: 125, width: 620, height: 480 } });
  const veil = await settledBoard(page);
  await page.reload();
  await expect(turn).toHaveText("Veil to move", { timeout: 15000 });
  await expect.poll(async () => veil.equals(await board())).toBe(true);
  await page.selectOption("#pace", "Instant");
  await page.mouse.click(545, 490);
  await page.mouse.click(545, 370);
  await expect(turn).toHaveText("Dawn to move");
  await page.mouse.click(760, 550);
  await page.mouse.click(675, 425);
  await page.click("#journal");
  await expect(page.locator("#moves li span")).toHaveText([
    "1",
    "e4",
    "e5",
    "2",
    "Nf3",
  ]);
});

test("motion follows the system without overwriting local options", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("output")).toHaveText("Dawn to move", {
    timeout: 20000,
  });
  await page.selectOption("#pace", "Epic");
  await page.mouse.click(610, 490);
  await page.mouse.click(610, 370);
  await expect(page.locator("#skip")).toBeVisible();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator("#skip")).toBeHidden();
  await page.click("#sound");
  await expect(page.locator("#reduce")).toBeChecked();
  await expect(page.locator("#reduce")).toBeDisabled();
  await page.check("#fixed");
  await page.check("#subdued");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.reload();
  await expect(page.locator("output")).toHaveText("Veil to move", {
    timeout: 15000,
  });
  await page.click("#sound");
  await expect(page.locator("#reduce")).not.toBeChecked();
  await expect(page.locator("#fixed")).toBeChecked();
  await expect(page.locator("#subdued")).toBeChecked();
  await page.check("#reduce");
  await page.keyboard.press("Escape");
  await page.mouse.click(607, 221);
  await page.mouse.click(609, 315);
  await expect(page.locator("output")).toHaveText("Dawn to move");
  await expect(page.locator("#skip")).toBeHidden();
});
