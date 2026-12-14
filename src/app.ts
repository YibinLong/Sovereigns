import { RemoteSession, createRoom, roomId } from "./session/remote";
import { installRematch } from "./rematch";
import { pace } from "./direction/timing";
import "./style.css";
import { installAudio } from "./audio/mixer";
import { installPreferences } from "./preferences";
import { installLog, label } from "./journal";
import { LocalSession } from "./session/local";
import { type MoveIntent } from "./core/match";
import type { createCourt } from "./world/court";
import { createMap } from "./map";
import { views, type Perspective } from "./views";
import type { Square } from "chess.js";
const status = document.querySelector("output")!;
async function boot() {
  const audio = installAudio();
  const preferences = installPreferences(!!roomId);
  const session = new LocalSession();
  const remote = roomId ? new RemoteSession(roomId, onRoom) : undefined;
  let match = remote?.game ?? session.game;
  let concluded = !!match.result;
  let selected: Square | undefined;
  let court: Awaited<ReturnType<typeof createCourt>> | undefined;
  const arrival = document.querySelector<HTMLElement>("#arrival")!;
  const diagram = document.querySelector<HTMLElement>("#diagram")!;
  const map = createMap(select);
  const tempo = document.querySelector<HTMLSelectElement>("#pace")!;
  const skip = document.querySelector<HTMLButtonElement>("#skip")!;
  const canvas = document.querySelector("canvas")!;
  try {
    tempo.value = pace(localStorage.getItem("sovereigns.tempo"));
  } catch {
    /* Storage may be disabled. */
  }
  tempo.onchange = () => {
    court?.skip();
    try {
      localStorage.setItem("sovereigns.tempo", tempo.value);
    } catch {
      /* Session only. */
    }
  };
  skip.onclick = () => court?.skip();
  canvas.addEventListener("presenting", () => {
    skip.hidden = false;
  });
  canvas.addEventListener("settled", () => {
    skip.hidden = true;
    orientForTurn();
  });
  canvas.addEventListener("interrupted", audio.cancel);
  window.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || document.querySelector("dialog[open]"))
      return;
    if (perspective === "mortal") show("general");
    else court?.skip();
  });
  function render(animate = false) {
    const declaration =
      !animate && !concluded && !!match.result && (!remote || !first);
    concluded = !!match.result;
    if ((animate || declaration) && perspective === "mortal") show("general");
    const ending = document.querySelector<HTMLElement>("#ending")!;
    const reason = match.result?.reason;
    const resigned =
      reason === "resignation" || reason === "no-mating-material";
    ending.hidden = reason !== "checkmate" && !resigned;
    ending.textContent =
      reason === "checkmate" ? "Checkmate" : resigned ? "Resignation" : "";
    status.value = label(match.result, match);
    const notice = document.querySelector<HTMLElement>("#notice")!;
    const message = remote?.notice ?? session.notice;
    notice.hidden = !message;
    notice.textContent = message;
    const mode =
      court &&
      (animate || declaration) &&
      !preferences.reduced &&
      perspective !== "map"
        ? pace(tempo.value)
        : "Instant";
    court?.sync(match, mode, declaration);
    audio.update(match, animate, mode, flip, !remote || !first);
    selected = undefined;
    if (skip.hidden) orientForTurn();
    if (perspective === "map") map.draw(match, flip);
  }
  function submit(intent: MoveIntent) {
    if (remote) {
      remote.send({ kind: "move", move: intent });
      selected = undefined;
      court?.mark(undefined, []);
      if (perspective === "map") map.draw(match, flip);
      return;
    }
    match.play(intent);
    session.persist();
    render(true);
  }
  installLog(
    () => match,
    submit,
    (action) => {
      if (remote) {
        if (action.kind === "agreement")
          remote.send({ kind: remote.state?.offer ? "accept" : "offer" });
        else if (action.kind === "resign") remote.send({ kind: "resign" });
        else remote.send(action);
        return;
      }
      match.declare(action);
      session.persist();
      render();
    },
    () => court?.skip(),
    remote,
  );
  function select(square: Square) {
    if (
      match.result ||
      (remote && (!remote.canSend || remote.seat !== match.turn))
    )
      return;
    const move = selected && match.legal(selected).find((m) => m.to === square);
    if (selected && move) {
      const from = selected;
      function play(promotion?: MoveIntent["promotion"]) {
        submit({
          from,
          to: square,
          promotion,
          id: String(match.ply),
          expectedPly: match.ply,
        });
      }
      if (move.promotion) {
        const dialog = document.querySelector<HTMLDialogElement>("#promotion")!;
        dialog.returnValue = "";
        dialog.onclose = () => {
          if (
            dialog.returnValue &&
            (!remote || (remote.canSend && remote.seat === match.turn))
          )
            play(dialog.returnValue as MoveIntent["promotion"]);
        };
        dialog.showModal();
      } else play();
    } else {
      selected =
        match.piece(square)?.color === match.turn && selected !== square
          ? square
          : undefined;
      if (selected) audio.choose();
      if (perspective === "map") map.draw(match, flip, selected);
      court?.mark(selected, selected ? match.legal(selected) : []);
    }
  }
  const reset = document.querySelector<HTMLDialogElement>("#reset")!;
  document.querySelector<HTMLButtonElement>("#new")!.onclick = () => {
    if (remote) {
      location.assign("/");
      return;
    }
    reset.returnValue = "";
    reset.showModal();
  };
  reset.onclose = () => {
    if (reset.returnValue === "new") {
      session.reset();
      match = session.game;
      render();
    }
  };
  let flip = false;
  const modes = [...views, "map"] as const;
  let perspective: Perspective | "map" = "general";
  function orientForTurn() {
    if (!preferences.alternate || match.result || flip === (match.turn === "b"))
      return;
    flip = match.turn === "b";
    show(perspective);
  }
  preferences.changed = () => {
    court?.skip();
    court?.invalidate();
    orientForTurn();
  };
  function show(next: Perspective | "map") {
    court?.skip();
    perspective = next;
    for (const id of modes)
      document
        .querySelector("#" + id)!
        .setAttribute("aria-pressed", String(id === next));
    document.querySelector<HTMLElement>("#guide")!.hidden = next !== "mortal";
    diagram.hidden = next !== "map";
    arrival.hidden = !!court || next === "map";
    court?.view(next === "map" ? "general" : next, flip);
    if (next === "map") {
      document.querySelector<HTMLElement>("#rim")!.hidden = true;
      canvas.dataset.view = "map";
      map.draw(match, flip, selected);
    }
  }
  document.querySelector<HTMLButtonElement>("#early-map")!.onclick = () =>
    document.querySelector<HTMLButtonElement>("#map")!.click();
  for (const id of modes)
    document.querySelector<HTMLButtonElement>("#" + id)!.onclick = () => {
      show(id);
      if (id === "map") {
        if (!remote) status.value = label(match.result, match);
        diagram.querySelector<HTMLButtonElement>('[tabindex="0"]')?.focus();
      }
    };
  document.querySelector<HTMLButtonElement>("#flip")!.onclick = () => {
    court?.skip();
    flip = !flip;
    show(perspective);
  };
  const challenge = document.querySelector<HTMLButtonElement>("#challenge")!;
  const invitation = document.querySelector<HTMLDialogElement>("#invitation")!;
  const link = document.querySelector<HTMLInputElement>("#link")!;
  const copy = document.querySelector<HTMLButtonElement>("#copy")!;
  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(link.value);
      copy.textContent = "Copied";
    } catch {
      link.select();
      copy.textContent = "Select and copy";
    }
  };
  challenge.onclick = async () => {
    if (remote) {
      if (remote.invitation) invitation.showModal();
      return;
    }
    challenge.disabled = true;
    try {
      await createRoom();
    } catch {
      challenge.disabled = false;
      const notice = document.querySelector<HTMLElement>("#notice")!;
      notice.hidden = false;
      notice.textContent = "Online rooms need the hosted site or local Worker.";
    }
  };
  let first = true;
  let round = 1;
  const rematch = remote && installRematch(remote);
  function onRoom(changed: boolean, animate: boolean) {
    if (!remote) return;
    const state = remote.state;
    const seat = document.querySelector<HTMLElement>("#seat")!;
    const newRound = round !== (state?.round ?? 1);
    round = state?.round ?? 1;
    // Offer updates must not cut short a verdict or close the match log.
    if (changed && (first || newRound || !concluded)) {
      for (const d of document.querySelectorAll<HTMLDialogElement>(
        "dialog[open]:not(#mixer)",
      )) {
        d.returnValue = "";
        d.close();
      }
      match = remote.game;
      if (first || newRound) {
        flip = state?.seat === "b";
        show(perspective);
      }
      render(animate);
      first = false;
    }
    const incoming = state?.offer && state.offer !== remote.seat;
    rematch?.(changed);
    const message =
      remote.notice ||
      (incoming ? "Draw offered. Open Match log to respond." : "");
    const notice = document.querySelector<HTMLElement>("#notice")!;
    notice.textContent = message;
    notice.hidden = !message;
    seat.textContent = state
      ? "You command " +
        (state.seat === "w" ? "Dawn" : "Veil") +
        " · " +
        (!remote.online
          ? "Offline"
          : !state.joined
            ? "Waiting"
            : state.connected
              ? "Connected"
              : "Opponent away")
      : "Online match";
    challenge.hidden = !remote.invitation;
    if (!remote.invitation) invitation.close();
    else if (link.value !== remote.invitation) {
      link.value = remote.invitation;
      invitation.showModal();
    }
    if (!state) status.value = "Online match";
    else if (!state.joined) status.value = "Waiting for Veil";
    else status.value = label(match.result, match);
  }
  if (remote) {
    document.querySelector("#new")!.textContent = "Local match";
    onRoom(false, false);
    void remote.start();
  } else {
    render();
    status.value = "Assembling armies…";
  }
  for (const el of document.querySelectorAll<HTMLElement>(
    "#arrival, .match-actions, footer",
  ))
    el.inert = false;

  // The room, journal and tactical board stay usable while the renderer
  // downloads. A player may even finish a game during shader compilation.
  const cameras = views.map((id) => {
    const button = document.querySelector<HTMLButtonElement>("#" + id)!;
    return { button, title: button.title };
  });
  function controls(reason?: string) {
    for (const { button, title } of cameras) {
      button.disabled = !!reason;
      button.title = reason ?? title;
    }
  }
  let deviceReady = true;
  let readyCourt: typeof court;
  function attach(scene: NonNullable<typeof court>) {
    scene.mark(selected, selected ? match.legal(selected) : []);
    court = scene;
    controls();
    show(perspective);
  }
  function graphics(available: boolean) {
    deviceReady = available;
    if (!available) {
      const interrupted = court;
      court = undefined;
      controls("3D interrupted · continue on Map");
      show("map");
      if (!remote) status.value = label(match.result, match);
      interrupted?.skip();
    } else if (readyCourt) {
      // Stay on Map so a restored device cannot move a square under a click.
      readyCourt.sync(match);
      attach(readyCourt);
    }
  }
  try {
    const { createCourt } = await import("./world/court");
    const scene = await createCourt(
      canvas,
      preferences,
      (s) => {
        if (court && perspective !== "map") select(s);
      },
      graphics,
    );
    const initial = match,
      ply = match.ply,
      finished = !!match.result;
    scene.view("general", flip);
    scene.sync(match);
    await scene.ready();
    readyCourt = scene;
    if (!deviceReady) return;
    if (initial !== match || ply !== match.ply || finished !== !!match.result)
      scene.sync(match);
    attach(scene);
  } catch (error) {
    console.warn("3D board unavailable. Using Map.", error);
    readyCourt = court = undefined;
    controls("3D unavailable · reload to retry");
    show("map");
  }
  if (!remote) status.value = label(match.result, match);
}
boot().catch((error) => {
  console.error(error);
  status.value = "Scene unavailable · reload to retry";
});
