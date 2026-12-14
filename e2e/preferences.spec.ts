import { settledBoard } from "./settled";
import { writeFile } from "node:fs/promises";
import { test, expect, type Page } from "@playwright/test";

test("Throne weather follows reduced motion and leaves General lighting intact", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator("output")).toHaveText("Dawn to move", {
    timeout: 20000,
  });
  await page.click("#flip");
  const baseline = await settledBoard(page);
  await page.click("#throne");
  await expect(page.locator("canvas[data-horizon=ready]")).toHaveCount(1, {
    timeout: 20000,
  });
  // The cloud opening sits above the far rank at 1152 by 720.
  const clip = { x: 225, y: 108, width: 105, height: 85 };
  const still = await settledBoard(page, clip);
  await page.click("#flip");
  await page.click("#flip");
  expect((await settledBoard(page, clip)).equals(still)).toBe(true);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect
    .poll(async () => (await page.screenshot({ clip })).equals(still))
    .toBe(false);
  await page.click("#general");
  const after = await settledBoard(page);
  await compareLighting(page, baseline, after);
});

async function compareLighting(page: Page, baseline: Buffer, after: Buffer) {
  if (after.equals(baseline)) return;
  // Chrome can round a specular highlight by one channel level after a
  // view change. Bound the total error across the entire RGBA image.
  const error = await page.evaluate(
    async (images) => {
      const [a, b] = await Promise.all(
        images.map(async (src) => {
          const image = new Image();
          image.src = "data:image/png;base64," + src;
          await image.decode();
          const { width, height } = image;
          const ctx = new OffscreenCanvas(width, height).getContext("2d")!;
          ctx.drawImage(image, 0, 0);
          return ctx.getImageData(0, 0, width, height).data;
        }),
      );
      return a.reduce((sum, channel, i) => sum + Math.abs(channel - b[i]), 0);
    },
    [baseline.toString("base64"), after.toString("base64")],
  );
  if (error > 1) {
    await writeFile(test.info().outputPath("before.png"), baseline);
    await writeFile(test.info().outputPath("after.png"), after);
  }
  expect(error).toBeLessThanOrEqual(1);
}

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
  const veil = await settledBoard(page);
  await page.reload();
  await expect(turn).toHaveText("Veil to move", { timeout: 15000 });
  await compareLighting(page, veil, await settledBoard(page));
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
