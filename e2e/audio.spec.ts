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

test("skipping a queen loss cancels its chant and restores the score without moving the music slider", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const start = AudioBufferSourceNode.prototype.start,
      stop = AudioBufferSourceNode.prototype.stop;
    const target = AudioParam.prototype.setTargetAtTime,
      cancel = AudioParam.prototype.cancelScheduledValues;
    const beds = new WeakSet<AudioParam>();
    AudioParam.prototype.setTargetAtTime = function (value, time, speed) {
      if (Math.abs(value - 0.045) < 0.00001) beds.add(this);
      if (beds.has(this) && value === 1 && Math.abs(speed - 0.09) < 0.0001)
        document.body.dataset.restored = "yes";
      return target.call(this, value, time, speed);
    };
    AudioParam.prototype.cancelScheduledValues = function (time) {
      if (beds.has(this)) document.body.dataset.cleared = "yes";
      return cancel.call(this, time);
    };
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.buffer?.duration === 2.32) {
        const samples = this.buffer.getChannelData(0);
        const peak = samples.reduce((v, s) => Math.max(v, Math.abs(s)), 0);
        if (peak > 0.05 && peak < 1) document.body.dataset.chant = "ready";
      }
      return start.apply(this, args);
    };
    AudioBufferSourceNode.prototype.stop = function (...args) {
      if (this.buffer?.duration === 2.32) document.body.dataset.stopped = "yes";
      return stop.apply(this, args);
    };
  });
  await page.goto("/");
  await expect(page.locator("output")).toHaveText("Dawn to move", {
    timeout: 20000,
  });
  await page.click("#sound");
  await page.fill("#music", "31");
  await page.keyboard.press("Escape");
  await page.selectOption("#pace", "Instant");
  for (const move of ["e4", "d5", "exd5", "Qxd5", "Nc3", "Qc4", "Bxc4"]) {
    if (move === "Bxc4") await page.selectOption("#pace", "Epic");
    await page.click("#journal");
    await page.fill("#notation", move);
    await page.press("#notation", "Enter");
  }
  const body = page.locator("body");
  await expect(body).toHaveAttribute("data-chant", "ready");
  await page.click("#skip");
  for (const attr of ["stopped", "cleared", "restored"])
    await expect(body).toHaveAttribute("data-" + attr, "yes");
  await page.click("#sound");
  await expect(page.locator("#music")).toHaveValue("31");
});

test("the first board selection gets a frame before audio opens and plays its cue once", async ({
  page,
}) => {
  await page.addInitScript(() => {
    let frame = false;
    window.addEventListener(
      "click",
      (event) => {
        if (event.target instanceof HTMLCanvasElement)
          requestAnimationFrame(() => {
            frame = true;
          });
      },
      true,
    );
    window.AudioContext = class extends AudioContext {
      constructor(options?: AudioContextOptions) {
        super(options);
        document.body.dataset.device = frame ? "after" : "before";
        this.onstatechange = () => {
          document.body.dataset.audioState = this.state;
        };
        document.body.dataset.audioState = this.state;
      }
    };
    const play = AudioBufferSourceNode.prototype.start;
    let choices = 0;
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (Math.abs((this.buffer?.duration ?? 0) - 0.34) < 0.001)
        document.body.dataset.choices = String(++choices);
      return play.apply(this, args);
    };
  });
  await page.goto("/");
  await expect(page.locator("#general")).toBeEnabled({ timeout: 15000 });
  await page.mouse.click(612, 490);
  const body = page.locator("body");
  await expect(body).toHaveAttribute("data-device", "after");
  await expect(body).toHaveAttribute("data-audio-state", "running");
  await expect(body).toHaveAttribute("data-choices", "1");
  await page.mouse.click(610, 370);
  await expect(page.locator("output")).toHaveText("Veil to move");
  await expect(body).toHaveAttribute("data-choices", "1");
});
