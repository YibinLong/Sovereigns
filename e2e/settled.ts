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
// Compare mean channel differences. Single-level rounding at antialiased
// edges can change the PNG even with an identical hand pose.
export function difference(
  page: Page,
  a: Buffer,
  b: Buffer,
  metric: "mean" | "max" = "mean",
) {
  return page.evaluate(
    async ({ images, metric }) => {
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
      if (metric === "max")
        return left.reduce(
          (max, v, i) => Math.max(max, Math.abs(v - right[i])),
          0,
        );
      return (
        left.reduce((sum, v, i) => sum + Math.abs(v - right[i]), 0) /
        left.length
      );
    },
    { metric, images: [a.toString("base64"), b.toString("base64")] },
  );
}
