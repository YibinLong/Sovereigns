import { chromium } from "playwright";
import { strict as assert } from "node:assert";

// Fixed legal line generated with chess.js, ending in checkmate at ply 126.
const line =
  `c3 f6 d3 h6 Bxh6 a5 f3 Kf7 Bg5 g6 Bh6 Na6 e3 e5 c4 Nb4 h4 Rh7 Ne2 Ra6 Rg1 c5 Qc2 Ra8 Nd4 d5 Rh1 Bd6 Qc3 Qe8 Nc2 a4 h5 Nxh6 Rg1 Qg8 Kd1 Qf8 b3 Qe7 Ke1 Rh8 e4 Ke6 exd5+ Kd7 bxa4 Rh7 Kd2 Qd8 Qxb4 Ke7 Qb6 Qg8 Qa7 Rg7 hxg6 Qh7 Ne1 Bc7 d4 Rf7 Qxc5+ Bd6 Qb6 Qh8 Be2 e4 Qd8+ Qxd8 c5 Qa5+ Ke3 Ng8 Nd2 Qb6 f4 Qd8 Nef3 Ra7 g4 Bxf4+ Kxe4 Kf8 Rgb1 Kg7 Rh1 Qc7 Nh4 Bxd2 g5 Bh3 Raf1 Kh8 Bd1 Bxf1 d6 Ra8 Bh5 Qd7 Be2 Qd8 Ba6 Qc8 Bc4 Rg7 d5 Qd7 a5 Qd8 Ng2+ Nh6 a4 Qd7 Bb5 Qc8 Bd3 Bc1 gxf6 Rxg6 Ba6 Qg4+ Ke5 Bc4 Rh4 Re8#`.split(
    " ",
  );

const browser = await chromium.launch({ channel: "chrome" });
try {
  const errors = [];
  const seats = await Promise.all(
    [0, 1].map(async () => {
      const page = await browser.newPage({
        viewport: { width: 1152, height: 720 },
        reducedMotion: "reduce",
      });
      page.on("pageerror", (err) => {
        console.error(err.message);
        errors.push(err.message);
      });
      // Time synchronous snapshot processing including the board update.
      await page.addInitScript(() => {
        window.timings = [];
        const socket = WebSocket.prototype;
        const descriptor = Object.getOwnPropertyDescriptor(socket, "onmessage");
        Object.defineProperty(socket, "onmessage", {
          ...descriptor,
          set(handler) {
            descriptor.set.call(this, function (e) {
              const start = performance.now();
              handler.call(this, e);
              const elapsed = performance.now() - start;
              const data = JSON.parse(e.data);
              window.timings.push({ ply: data.record.moves.length, elapsed });
            });
          },
        });
      });
      return page;
    }),
  );
  const [host, guest] = seats;
  await host.goto(process.argv[2] ?? "http://127.0.0.1:8788");
  await host.waitForFunction(
    () => document.querySelector("output").value === "Dawn to move",
  );
  await host.click("#challenge");
  await host.waitForSelector("#link");
  await guest.goto(await host.inputValue("#link"));
  const connected = (p) =>
    p.waitForFunction(() =>
      document.querySelector("#seat").textContent.includes("Connected"),
    );
  await Promise.all(seats.map(connected));
  for (const [i, san] of line.entries()) {
    const page = seats[i % 2];
    await page.evaluate((move) => {
      document.querySelector("#journal").click();
      const input = document.querySelector("#notation");
      input.value = move;
      input.form.requestSubmit();
      if (document.querySelector("#ledger").open)
        throw Error(
          "Could not play " +
            move +
            " " +
            document.querySelector("#move-error").textContent +
            " " +
            document.querySelector("#notice").textContent +
            " " +
            window.timings.at(-1)?.ply,
        );
    }, san);
    await Promise.all(
      seats.map((p) =>
        p.waitForFunction((n) => window.timings.at(-1)?.ply === n, i + 1),
      ),
    );
    if ((i + 1) % 30 === 0) console.log("Reached ply", i + 1);
    if (i === 79) {
      await guest.reload();
      await connected(guest);
      assert.equal(await guest.evaluate(() => window.timings[0].ply), 80);
    }
    // Keep automated input below the room's traffic limit.
    await page.waitForTimeout(140);
  }
  for (const page of seats) {
    assert.equal(await page.locator("output").textContent(), "Veil wins");
    await page.click("#journal");
    assert.deepEqual(
      await page.locator("#moves li span:not(:first-child)").allTextContents(),
      line,
    );
    const samples = await page.evaluate(() =>
      window.timings.filter((t) => t.ply > 100).map((t) => t.elapsed),
    );
    assert.equal(samples.length, 26);
    samples.sort((a, b) => a - b);
    console.log({
      medianMs: (samples[12] + samples[13]) / 2,
      p95Ms: samples[24],
    });
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
