import { expect, test } from "@playwright/test";

test("surrender can be skipped, stays settled on reload and clears for a new match", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  const turn = page.locator("output");
  await expect(turn).toHaveText("Dawn to move", { timeout: 20000 });
  const crop = () =>
    page.screenshot({ clip: { x: 290, y: 130, width: 580, height: 470 } });
  const opening = await crop();
  await page.selectOption("#pace", "Instant");
  for (const m of ["f3", "e5", "g4", "Qh4#"]) {
    if (m.endsWith("#")) await page.selectOption("#pace", "Epic");
    await page.click("#journal");
    await page.fill("#notation", m);
    await page.press("#notation", "Enter");
    await expect(page.locator("#ledger")).toBeHidden();
  }
  await expect(turn).toHaveText("Veil wins");
  await expect(page.locator("#ending")).toHaveText("Checkmate");
  const close = page.locator("canvas[data-ceremony]");
  await expect(close).toBeVisible();
  await page.click("#skip");
  await expect(close).toHaveCount(0);
  await expect(page.locator("#skip")).toBeHidden();
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
  const final = await crop();
  expect(opening.equals(final)).toBe(false);
  await page.reload();
  await expect(turn).toHaveText("Veil wins", { timeout: 15000 });
  await expect(page.locator("#skip")).toBeHidden();
  await expect.poll(async () => final.equals(await crop())).toBe(true);
  await page.click("#new");
  await page.click("#reset [value=new]");
  await expect(page.locator("#ending")).toBeHidden();
  await expect.poll(async () => opening.equals(await crop())).toBe(true);
  expect(errors).toEqual([]);
});
