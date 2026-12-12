import { test, expect } from "@playwright/test";

test("score starts on demand, skipped contact is silent and mixer settings persist", async ({
  page,
}) => {
  const requests: string[] = [];
  page.on("request", (r) => {
    if (r.url().endsWith(".mp3")) requests.push(r.url());
  });
  await page.addInitScript(() => {
    const proto = AudioBufferSourceNode.prototype;
    const start = proto.start,
      stop = proto.stop;
    const loops: number[] = [];
    proto.start = function (...args) {
      if (this.loop && this.buffer?.duration === 90) {
        loops.push(args[0] ?? 0);
        document.body.dataset.aligned = String(
          loops.length === 2 && loops[0] === loops[1],
        );
      }
      return start.apply(this, args);
    };
    proto.stop = function (...args) {
      if (this.buffer?.duration === 1.88)
        document.body.dataset.cancelled = "yes";
      return stop.apply(this, args);
    };
  });
  await page.goto("/");
  await expect(page.locator("output")).toHaveText("Dawn to move", {
    timeout: 20000,
  });
  expect(requests).toHaveLength(0);
  await page.selectOption("#pace", "Instant");
  await page.mouse.click(612, 490);
  await expect(page.locator("body")).toHaveAttribute("data-aligned", "true");
  await page.mouse.click(610, 370);
  await page.mouse.click(545, 220);
  await page.mouse.click(543, 317);
  await page.selectOption("#pace", "Epic");
  await page.mouse.click(610, 370);
  await page.mouse.click(543, 317);
  await page.click("#skip");
  await expect(page.locator("body")).toHaveAttribute("data-cancelled", "yes");
  await page.click("#sound");
  await page.fill("#music", "18");
  await page.fill("#effects", "72");
  await page.click("#mute");
  await page.reload();
  await page.click("#sound");
  await expect(page.locator("#mute")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#music")).toHaveValue("18");
  await expect(page.locator("#effects")).toHaveValue("72");
  expect(requests).toHaveLength(2);
});

test("an unavailable score does not block play", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route("**/audio/*.mp3", (r) => r.abort());
  await page.goto("/");
  await expect(page.locator("output")).toHaveText("Dawn to move", {
    timeout: 20000,
  });
  await page.mouse.click(612, 490);
  await page.mouse.click(610, 370);
  await expect(page.locator("output")).toHaveText("Veil to move");
  await page.waitForSelector("#skip", { state: "hidden" });
  expect(errors).toEqual([]);
});
