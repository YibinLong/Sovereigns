import { test, expect } from "@playwright/test";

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
  let release!: () => void;
  const wait = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/sovereigns.glb", async (route) => {
    await wait;
    await route.continue();
  });
  await page.click("#throne");
  // The raised index and middle fingers cross this patch of sky.
  const hand = () =>
    page.screenshot({ clip: { x: 1012, y: 365, width: 120, height: 120 } });
  const material = () =>
    page.screenshot({ clip: { x: 1069, y: 570, width: 18, height: 17 } });
  // Compare mean channel differences. Single-level rounding at antialiased
  // edges can change the PNG even with an identical hand pose.
  const difference = async (a: Buffer, b: Buffer) =>
    page.evaluate(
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
  await page.waitForTimeout(240);
  const before = await material();
  release();
  await expect
    .poll(async () => difference(before, await material()), { timeout: 10000 })
    .toBeGreaterThan(10);
  const dawn = await material();
  await page.clock.pauseAt(
    new Date(await page.evaluate(() => Date.now() + 3000)),
  );
  const resting = await hand();
  await page.mouse.click(618, 518);
  await expect(turn).toHaveText("Dawn to move");
  expect(await difference(resting, await hand())).toBeLessThan(1);
  await page.mouse.click(612, 454);
  await expect(turn).toHaveText("Veil to move");
  await page.clock.fastForward(625);
  expect(await difference(resting, await hand())).toBeGreaterThan(8);
  await page.click("#skip");
  await page.clock.fastForward(32);
  await expect
    .poll(async () => difference(resting, await hand()))
    .toBeLessThan(1);
  await page.click("#journal");
  await page.fill("#notation", "e5");
  await page.press("#notation", "Enter");
  await page.clock.fastForward(625);
  expect(await difference(resting, await hand())).toBeLessThan(1);
  await page.click("#flip");
  await page.clock.fastForward(32);
  await expect
    .poll(async () => difference(dawn, await material()))
    .toBeGreaterThan(10);
  await page.click("#flip");
  await page.clock.fastForward(32);
  await expect
    .poll(async () => difference(dawn, await material()))
    .toBeLessThan(1);
});
