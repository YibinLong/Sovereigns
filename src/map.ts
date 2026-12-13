import { SQUARES, type Square, type PieceSymbol } from "chess.js";
import type { Match } from "./core/match";
import { coordinates, squareAt } from "./world/grid";
import { royalState } from "./direction/royal";
import "./map.css";

const names = {
  p: "pawn",
  r: "rook",
  n: "knight",
  b: "bishop",
  k: "king",
  q: "queen",
};
// Shared plinth, distinct heraldic silhouettes. Only these literal paths enter SVG.
const emblems: Record<PieceSymbol, string> = {
  p: "M16 36Q22 32 21 24A8 8 0 1 1 29 24Q28 32 34 36ZM20 25H30",
  r: "M13 36L16 31V21L11 17V8H17V13H22V8H28V13H33V8H39V17L34 21V31L37 36ZM12 17H38M16 21H34M16 31H34",
  b: "M12 36Q22 30 18 27Q9 20 25 6Q41 20 32 27Q28 30 38 36ZM18 27H32M19 31H31M20 12L26 20",
  q: "M16 36L9 12L19 22L25 6L31 22L41 12L34 36ZM15 31Q25 27 35 31M14 27Q25 23 36 27M7 11a2 2 0 1 0 4 0a2 2 0 1 0 -4 0M39 11a2 2 0 1 0 4 0a2 2 0 1 0 -4 0M23 6a2 2 0 1 0 4 0a2 2 0 1 0 -4 0",
  k: "M23 17V11H18V7H23V3H27V7H32V11H27V17ZM16 36C15 29 4 20 12 15Q16 12 25 18Q34 12 38 15C46 20 35 29 34 36ZM14 30Q25 26 36 30M25 18V28M15 33Q25 29 35 33",
  n: "M12 36Q13 30 23 22L20 20L12 26L7 22L16 10L16 5L23 9Q39 9 39 36ZM20 14L18 16M12 21L11 22M25 11Q34 16 34 32",
};
function emblem(role: PieceSymbol) {
  return (
    '<svg viewBox="0 0 50 50" aria-hidden="true"><path d="' +
    emblems[role] +
    '"/><path d="M12 36H38L41 43H9ZM11 40H39"/></svg>'
  );
}
export function createMap(select: (s: Square) => void) {
  const board = document.querySelector<HTMLElement>("#diagram")!;
  let flip = false;
  const cells = new Map<Square, HTMLButtonElement>();
  function focus(square: Square) {
    for (const [s, el] of cells) el.tabIndex = s === square ? 0 : -1;
  }
  for (const square of SQUARES) {
    const el = document.createElement("button");
    el.dataset.square = square;
    el.onclick = () => select(square);
    el.onfocus = () => focus(square);
    el.onkeydown = (e) => {
      const { x, z } = coordinates(square);
      const sign = flip ? -1 : 1;
      const dx = Number(e.key === "ArrowRight") - Number(e.key === "ArrowLeft");
      const dz = Number(e.key === "ArrowDown") - Number(e.key === "ArrowUp");
      if (!dx && !dz) return;
      e.preventDefault();
      const target = squareAt(x + dx * sign, z + dz * sign);
      if (target) cells.get(target)!.focus();
    };
    cells.set(square, el);
    board.append(el);
  }
  focus("e2");
  function draw(game: Match, reversed: boolean, selected?: Square) {
    flip = reversed;
    const last = game.history.at(-1)?.move;
    const royal = royalState(game);
    const moves = selected ? game.legal(selected) : [];
    for (const [square, el] of cells) {
      const { x, z } = coordinates(square);
      const col = flip ? 3.5 - x : x + 3.5,
        row = flip ? 3.5 - z : z + 3.5;
      el.style.gridColumn = String(col + 1);
      el.style.gridRow = String(row + 1);
      el.dataset.file = row === 7 ? square[0] : "";
      el.dataset.rank = col === 0 ? square[1] : "";
      const piece = game.piece(square);
      const key = piece ? piece.color + piece.type : "";
      if (el.dataset.unit !== key) {
        el.dataset.unit = key;
        el.innerHTML = piece ? emblem(piece.type) : "";
      }
      const move = moves.find((m) => m.to === square);
      const danger = royal && "king" in royal && royal.king === square;
      const active = square === selected;
      const recent =
        square === last?.from
          ? "origin"
          : square === last?.to
            ? "destination"
            : "";
      el.className = [
        (row + col) % 2 ? "dark" : "light",
        piece?.color,
        recent,
        danger ? "danger" : "",
        active ? "chosen" : "",
        move ? (move.captured ? "take" : "legal") : "",
      ].join(" ");
      el.setAttribute("aria-pressed", String(active));
      el.setAttribute(
        "aria-label",
        [
          square,
          piece
            ? (piece.color === "w" ? "Dawn " : "Veil ") + names[piece.type]
            : "empty",
          recent,
          danger ? "king threatened" : "",
          move ? (move.captured ? "capture" : "legal move") : "",
        ]
          .filter(Boolean)
          .join(", "),
      );
    }
  }
  return { draw };
}
