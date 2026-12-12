import "./style.css";
import { Match, type MoveIntent } from "./core/match";
import { createCourt } from "./world/court";
import type { Square } from "chess.js";
const status = document.querySelector("output")!;
async function boot() {
  let match = new Match();
  let selected: Square | undefined;
  const court = await createCourt(document.querySelector("canvas")!, select);
  function render() {
    const result = match.result;
    status.value = result
      ? result.reason === "checkmate"
        ? (result.winner === "w" ? "Dawn" : "Veil") + " wins"
        : "Draw · " + result.reason
      : (match.turn === "w" ? "Dawn" : "Veil") +
        " to move" +
        (match.check ? " · Check" : "");
    court.sync(match);
    selected = undefined;
  }
  function select(square: Square) {
    if (match.result) return;
    const move = selected && match.legal(selected).find((m) => m.to === square);
    if (selected && move) {
      const from = selected;
      function play(promotion?: MoveIntent["promotion"]) {
        match.play({
          from,
          to: square,
          promotion,
          id: String(match.ply),
          expectedPly: match.ply,
        });
        render();
      }
      if (move.promotion) {
        const dialog = document.querySelector<HTMLDialogElement>("#promotion")!;
        dialog.returnValue = "";
        dialog.onclose = () => {
          if (dialog.returnValue)
            play(dialog.returnValue as MoveIntent["promotion"]);
        };
        dialog.showModal();
      } else play();
    } else {
      selected =
        match.piece(square)?.color === match.turn && selected !== square
          ? square
          : undefined;
      court.mark(
        selected,
        selected ? match.legal(selected).map((m) => m.to) : [],
      );
    }
  }
  const reset = document.querySelector<HTMLDialogElement>("#reset")!;
  document.querySelector<HTMLButtonElement>("#new")!.onclick = () => {
    reset.returnValue = "";
    reset.showModal();
  };
  reset.onclose = () => {
    if (reset.returnValue === "new") {
      match = new Match();
      render();
    }
  };
  let flip = false,
    throne = false;
  for (const id of ["flip", "general", "throne"]) {
    const button = document.querySelector<HTMLButtonElement>("#" + id)!;
    button.onclick = () => {
      if (id === "flip") flip = !flip;
      else throne = id === "throne";
      document
        .querySelector("#general")!
        .setAttribute("aria-pressed", String(!throne));
      document
        .querySelector("#throne")!
        .setAttribute("aria-pressed", String(throne));
      court.view(throne, flip);
    };
  }
  render();
}
boot().catch((error) => {
  console.error(error);
  status.value = "Scene unavailable · reload to retry";
});
