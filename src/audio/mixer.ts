import type { Match } from "../core/match";
import type { Pace } from "../direction/timing";
import { dynamics, cues, loss, type Cue } from "./cues";
import type { Sound } from "./cues";

function prepareEffects() {
  const bank = new Map<Sound, AudioBuffer>();
  try {
    const worker = new Worker(new URL("./sounds.ts", import.meta.url), {
      type: "module",
    });
    worker.onmessage = ({
      data,
    }: {
      data: { name: Sound; rate: number; samples: Float32Array<ArrayBuffer> };
    }) => {
      const buffer = new AudioBuffer({
        numberOfChannels: 1,
        length: data.samples.length,
        sampleRate: data.rate,
      });
      buffer.copyToChannel(data.samples, 0);
      bank.set(data.name, buffer);
    };
  } catch {
    /* Music can still play without a worker. */
  }
  return bank;
}

function setup(ctx: AudioContext, bank: Map<Sound, AudioBuffer>) {
  const master = ctx.createGain();
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -7;
  limiter.knee.value = 6;
  master.connect(limiter).connect(ctx.destination);
  function bus(parent: GainNode) {
    const node = ctx.createGain();
    node.gain.value = 0;
    node.connect(parent);
    return node;
  }
  const music = bus(master),
    effects = bus(master),
    bed = bus(music),
    valley = bus(bed),
    siege = bus(bed);
  bed.gain.value = 1;
  let chant: GainNode | undefined;
  let ducking = false;
  const pending = new Map<AudioBufferSourceNode, number>();
  async function load(name: string) {
    const r = await fetch("/audio/" + name + ".mp3");
    if (!r.ok) throw Error(name);
    return ctx.decodeAudioData(await r.arrayBuffer());
  }
  // The stems share a downbeat, even when one takes longer to download.
  void Promise.allSettled([load("vespers"), load("siege")]).then((results) => {
    const start = ctx.currentTime + 0.06;
    results.forEach((result, i) => {
      if (result.status === "rejected") return;
      const source = ctx.createBufferSource();
      source.buffer = result.value;
      source.loop = true;
      source.loopEnd = Math.min(90, result.value.duration);
      source.connect(i ? siege : valley);
      source.start(start);
    });
  });
  function play({ sound, gain, time }: Cue, pan = 0, target = effects) {
    const buffer = bank.get(sound);
    if (!buffer) return;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const volume = ctx.createGain();
    volume.gain.value = gain;
    const position = ctx.createStereoPanner();
    position.pan.value = pan;
    source.connect(volume).connect(position).connect(target);
    const start = ctx.currentTime + time;
    source.onended = () => pending.delete(source);
    pending.set(source, start);
    source.start(start);
    return volume;
  }
  function ramp(node: GainNode, value: number, speed = 0.02) {
    node.gain.setTargetAtTime(value, ctx.currentTime, speed);
  }
  return {
    ctx,
    play,
    mix(muted: boolean, score: number, fx: number) {
      ramp(master, muted ? 0 : 1);
      ramp(music, score);
      ramp(effects, fx);
    },
    mood(levels: ReturnType<typeof dynamics>) {
      ramp(valley, levels.valley, 0.55);
      ramp(siege, levels.siege, 0.65);
    },
    mourn(event: NonNullable<ReturnType<typeof loss>>, pan: number) {
      // Keep both stems running in phase. Only their common gain falls,
      // leaving the music slider and the contact sound independent.
      const at = ctx.currentTime + event.impact;
      ducking = true;
      bed.gain.setTargetAtTime(event.depth, at, 0.045);
      bed.gain.setTargetAtTime(1, at + event.hold, 0.32);
      if (event.chant) chant = play(event.chant, pan * 0.36, music);
    },
    cancel() {
      if (ducking) {
        bed.gain.cancelScheduledValues(ctx.currentTime);
        ramp(bed, 1, 0.09);
        ducking = false;
      }
      if (chant) ramp(chant, 0, 0.045);
      chant = undefined;
      for (const [source, start] of pending)
        if (start > ctx.currentTime) source.stop();
    },
  };
}

export function installAudio() {
  const bank = prepareEffects();
  const music = document.querySelector<HTMLInputElement>("#music")!;
  const effects = document.querySelector<HTMLInputElement>("#effects")!;
  const mute = document.querySelector<HTMLButtonElement>("#mute")!;
  const key = "sovereigns.audio";
  let audio: ReturnType<typeof setup> | undefined;
  let pendingChoice = false;
  const choice = { sound: "choose", gain: 0.55, time: 0 } as const;
  let levels = dynamics(0, 0, false, false);
  let muted = false;
  let ended: boolean | undefined;
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? "{}");
    if (Number.isFinite(saved.music)) music.valueAsNumber = saved.music;
    if (Number.isFinite(saved.effects)) effects.valueAsNumber = saved.effects;
    muted = saved.muted === true;
  } catch {
    /* Defaults for blocked storage. */
  }
  function mix() {
    mute.setAttribute("aria-pressed", String(muted));
    mute.textContent = muted ? "Unmute" : "Mute all";
    audio?.mix(
      muted || document.hidden,
      music.valueAsNumber / 100,
      effects.valueAsNumber / 100,
    );
  }
  function unlock() {
    if (muted || document.hidden) return;
    try {
      if (!audio) {
        audio = setup(new AudioContext(), bank);
        audio.mood(levels);
        mix();
        if (pendingChoice) audio.play(choice);
        pendingChoice = false;
      }
      if (audio.ctx.state === "suspended")
        void audio.ctx.resume().catch(() => {});
    } catch {
      music.disabled = effects.disabled = mute.disabled = true;
      mute.textContent = "No audio";
      window.removeEventListener("pointerdown", pointer);
      window.removeEventListener("click", afterClick);
      window.removeEventListener("keydown", unlock);
    }
  }
  // Opening the device can block several frames. Give the first selection
  // a paint before starting audio, unless another order is already arriving.
  function pointer(event: PointerEvent) {
    if (audio || pendingChoice || !(event.target instanceof HTMLCanvasElement))
      unlock();
  }
  function afterClick(event: MouseEvent) {
    if (!audio && !muted && event.target instanceof HTMLCanvasElement)
      requestAnimationFrame(() =>
        requestAnimationFrame(() => setTimeout(unlock, 0)),
      );
  }
  function save() {
    mix();
    try {
      localStorage.setItem(
        key,
        JSON.stringify({
          muted,
          music: music.valueAsNumber,
          effects: effects.valueAsNumber,
        }),
      );
    } catch {
      /* Session only. */
    }
  }
  mix();
  window.addEventListener("pointerdown", pointer);
  window.addEventListener("click", afterClick);
  window.addEventListener("keydown", unlock);
  document.addEventListener("visibilitychange", mix);
  music.oninput = effects.oninput = save;
  mute.onclick = () => {
    muted = !muted;
    unlock();
    save();
  };
  return {
    choose() {
      if (audio) audio.play(choice);
      else pendingChoice = !muted;
    },
    cancel: () => audio?.cancel(),
    update(
      game: Match,
      animate: boolean,
      mode: Pace,
      flip: boolean,
      live: boolean,
    ) {
      pendingChoice = false;
      const history = game.history;
      const last = history.at(-1);
      const result = game.result;
      levels = dynamics(
        game.ply,
        history.filter((e) => e.capture).length,
        game.check,
        !!result,
      );
      audio?.mood(levels);
      if (!game.ply && !result) audio?.cancel();
      if (animate && last) {
        audio?.cancel();
        const pan =
          (last.move.to.charCodeAt(0) - 100.5) * 0.13 * (flip ? -1 : 1);
        for (const cue of cues(last, mode)) audio?.play(cue, pan);
        const response = loss(last, mode);
        if (response) audio?.mourn(response, pan);
      } else if (live && ended === false && result) {
        audio?.cancel();
        audio?.play({
          sound: "winner" in result ? "victory" : "truce",
          gain: 1,
          time: 0,
        });
      }
      ended = !!result;
    },
  };
}
