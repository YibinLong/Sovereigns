import { test, expect } from "@playwright/test";

test("keyboard moves, captures and selection transfer between Map and General", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("output")).toHaveText("Dawn to move", {
    timeout: 20000,
  });
  const cell = (s: string) => page.locator('[data-square="' + s + '"]');
  await page.click("#map");
  await expect(cell("e2")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(cell("e4")).toHaveAccessibleName(/legal move/);
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Enter");
  await expect(cell("e4")).toHaveAccessibleName("e4, Dawn pawn, destination");
  await page.click("#flip");
  await cell("d7").click();
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Enter");
  await expect(cell("d5")).toHaveAccessibleName("d5, Veil pawn, destination");
  await cell("e4").click();
  await expect(cell("d5")).toHaveAccessibleName(/capture/);
  await page.click("#general");
  await expect(page.locator("#rim")).toBeVisible();
  await page.selectOption("#pace", "Instant");
  await page.mouse.click(610, 370);
  await expect(page.locator("output")).toHaveText("Veil to move");
  await page.reload();
  await expect(page.locator("output")).toHaveText("Veil to move", {
    timeout: 15000,
  });
  await page.click("#map");
  await expect(cell("d5")).toHaveAccessibleName("d5, Dawn pawn, destination");
  await expect(cell("e4")).toHaveAccessibleName("e4, empty, origin");
});

test("coordinates follow camera movement and can be hidden", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("output")).toHaveText("Dawn to move", {
    timeout: 20000,
  });
  const rim = page.locator("#rim");
  const files = rim.locator("span");
  await expect(files).toHaveCount(16);
  const point = (i: number) =>
    files
      .nth(i)
      .evaluate((el) => ({
        x: el.getBoundingClientRect().left,
        y: el.getBoundingClientRect().top,
      }));
  expect((await point(0)).x).toBeLessThan((await point(7)).x);
  await page.click("#flip");
  await expect.poll(async () => (await point(0)).x).toBeGreaterThan(730);
  await page.mouse.move(250, 330);
  await page.mouse.down();
  await page.mouse.move(515, 405);
  await page.mouse.up();
  await expect
    .poll(async () => Math.abs((await point(0)).y - (await point(7)).y))
    .toBeGreaterThan(150);
  await page.setViewportSize({ width: 1600, height: 900 });
  await expect.poll(async () => (await point(0)).x).toBeGreaterThan(1000);
  await page.click("#sound");
  await page.check("#unmarked");
  await page.keyboard.press("Escape");
  await expect(rim).toBeHidden();
  await page.reload();
  await expect(page.locator("output")).toHaveText("Dawn to move", {
    timeout: 15000,
  });
  await expect(rim).toBeHidden();
});

test("Map supports a complete match when court art is unavailable", async ({
  page,
}) => {
  await page.route("**/court.glb", (route) => route.abort());
  await page.goto("/");
  await expect(page.locator("#diagram")).toBeVisible({ timeout: 15000 });
  await expect(page.locator("#general")).toBeDisabled();
  for (const square of ["f2", "f3", "e7", "e5", "g2", "g4", "d8", "h4"])
    await page.click('[data-square="' + square + '"]');
  await expect(page.locator("output")).toHaveText("Veil wins");
  await expect(page.locator(".danger")).toHaveAccessibleName(/e1, Dawn king/);
  await page.click("#new");
  await page.click("#reset [value=new]");
  await expect(page.locator("output")).toHaveText("Dawn to move");
  await expect(page.locator("#diagram .destination")).toHaveCount(0);
});
