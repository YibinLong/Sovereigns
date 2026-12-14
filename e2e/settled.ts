import { expect, type Page } from "@playwright/test";

// HUD state is synchronous. Board drawing and first-use shader compilation
// can take additional frames. Only use this for a stationary General view.
export async function settledBoard(
  page: Page,
  clip = { x: 270, y: 125, width: 620, height: 480 },
) {
  // An online seat can connect while the 3D renderer is still downloading.
  await expect(page.locator("canvas")).toBeVisible({ timeout: 15000 });
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
  let board = await page.screenshot({ clip });
  await expect
    .poll(async () => {
      const next = await page.screenshot({ clip });
      const stable = next.equals(board);
      board = next;
      return stable;
    })
    .toBe(true);
  return board;
}
