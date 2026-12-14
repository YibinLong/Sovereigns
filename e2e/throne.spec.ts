import { test, expect, type Page } from "@playwright/test";

test("only an accepted near-side order raises the hand and skip restores it", async ({
  page,
}) => {
  // Isolate the hand from the continuously changing mist on the reserve
  // bridges. A failed optional worker must leave the throne playable.
  await page
    .context()
    .route("**/formation.worker-*.js", (route) => route.abort());
  await page.clock.install();
  await page.goto("/");
  const turn = page.locator("output");
  await expect(turn).toHaveText("Dawn to move", { timeout: 20000 });
  await page.selectOption("#pace", "Epic");
  await page.click("#throne");
  await expect(page.locator("canvas")).toHaveAttribute(
    "data-horizon",
    "ready",
    { timeout: 15000 },
  );
  // The raised index and middle fingers cross this patch of sky.
  const hand = () =>
    page.screenshot({ clip: { x: 1012, y: 365, width: 120, height: 120 } });
  const material = () =>
    page.screenshot({ clip: { x: 1069, y: 570, width: 18, height: 17 } });
  await page.clock.pauseAt(
    new Date(await page.evaluate(() => Date.now() + 3000)),
  );
  const dawn = await material();
  const resting = await hand();
  await page.mouse.click(618, 518);
  await expect(turn).toHaveText("Dawn to move");
  expect(await difference(page, resting, await hand())).toBeLessThan(1);
  await page.mouse.click(612, 454);
  await expect(turn).toHaveText("Veil to move");
  await page.clock.fastForward(625);
  expect(await difference(page, resting, await hand())).toBeGreaterThan(8);
  await page.click("#skip");
  await page.clock.fastForward(32);
  await expect
    .poll(async () => difference(page, resting, await hand()))
    .toBeLessThan(1);
  await page.click("#journal");
  await page.fill("#notation", "e5");
  await page.press("#notation", "Enter");
  await page.clock.fastForward(625);
  expect(await difference(page, resting, await hand())).toBeLessThan(1);
  await page.click("#flip");
  await page.clock.fastForward(32);
  await expect
    .poll(async () => difference(page, dawn, await material()))
    .toBeGreaterThan(10);
  await page.click("#flip");
  await page.clock.fastForward(32);
  await expect
    .poll(async () => difference(page, dawn, await material()))
    .toBeLessThan(1);
});
// Compare mean channel differences. Single-level rounding at antialiased
// edges can change the PNG even with an identical hand pose.
function difference(page: Page, a: Buffer, b: Buffer) {
  return page.evaluate(
    async (images) => {
      const [left, right] = await Promise.all(
        images.map(async (src) => {
          const image = new Image();
          image.src = "data:image/png;base64," + src;
          await image.decode();
          const canvas = document.createElement("canvas");
          canvas.width = image.width;
          canvas.height = image.height;
          const ctx = canvas.getContext("2d")!;
          ctx.drawImage(image, 0, 0);
          return ctx.getImageData(0, 0, image.width, image.height).data;
        }),
      );
      return (
        left.reduce((sum, v, i) => sum + Math.abs(v - right[i]), 0) /
        left.length
      );
    },
    [a.toString("base64"), b.toString("base64")],
  );
}

test("a pawn can advance toward the throne even when its helmet obscures the destination", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator("#general")).toBeEnabled({ timeout: 15000 });
  for (const move of ["e4", "d5"]) {
    await page.click("#journal");
    await page.fill("#notation", move);
    await page.press("#notation", "Enter");
  }
  await page.click("#throne");
  await page.waitForSelector("canvas[data-horizon=ready]");
  // e5 lies directly behind the e4 pawn. Both edges should signal the move.
  const edge = (x: number) =>
    page.screenshot({ clip: { x, y: 419, width: 12, height: 12 } });
  const left = await edge(578),
    right = await edge(628);
  await page.mouse.click(611, 450);
  await expect
    .poll(async () => difference(page, left, await edge(578)))
    .toBeGreaterThan(10);
  await expect
    .poll(async () => difference(page, right, await edge(628)))
    .toBeGreaterThan(10);
  await page.mouse.click(610, 425);
  await expect(page.locator("output")).toHaveText("Veil to move");
  await page.click("#map");
  await expect(page.locator('[data-square="e5"]')).toHaveAccessibleName(
    "e5, Dawn pawn, destination",
  );
});

test("loss at the throne preserves a selection and the camera can be used again", async ({
  page,
}) => {
  await page.goto("/");
  await page.click("#throne");
  await page.waitForSelector("canvas[data-horizon=ready]");
  await page.mouse.click(618, 518);
  const device = await page.evaluateHandle(() => {
    const extension = document
      .querySelector("canvas")!
      .getContext("webgl2")!
      .getExtension("WEBGL_lose_context")!;
    extension.loseContext();
    return extension;
  });
  await expect(page.locator("#diagram")).toBeVisible();
  await expect(page.locator('[data-square="e4"]')).toHaveAccessibleName(
    /legal move/,
  );
  await page.click('[data-square="e4"]');
  await expect(page.locator("output")).toHaveText("Veil to move");
  await device.evaluate((ext) => ext.restoreContext());
  await expect(page.locator("#throne")).toBeEnabled({ timeout: 15000 });
  await page.click("#throne");
  await page.click("#flip");
  await page.mouse.click(618, 518);
  await page.mouse.click(612, 454);
  await expect(page.locator("output")).toHaveText("Dawn to move");
  await page.click("#journal");
  await expect(page.locator("#moves li span")).toHaveText(["1", "e4", "d5"]);
});
