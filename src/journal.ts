import type { RemoteSession } from "./session/remote";
import { Chess, type Color } from "chess.js";
import {
  Match,
  type MoveIntent,
  type Declaration,
  type Result,
} from "./core/match";

const drawLabels = {
  stalemate: "stalemate",
  "insufficient-material": "insufficient material",
  "no-mating-material": "no mating material",
  fivefold: "fivefold repetition",
  "75-move": "75-move rule",
  threefold: "threefold repetition",
  "50-move": "50-move rule",
  agreement: "by agreement",
};
const side = (color: Color) => (color === "w" ? "Dawn" : "Veil");
export function label(result: Result | undefined, game: Match) {
  if (!result)
    return side(game.turn) + " to move" + (game.check ? " · Check" : "");
  if ("winner" in result) return side(result.winner) + " wins";
  return "Draw · " + drawLabels[result.reason];
}

function parseMove(text: string, game: Match): MoveIntent {
  const board = new Chess(game.fen);
  const token = text.trim().replaceAll("0", "O");
  const move = board
    .moves({ verbose: true })
    .find(
      (m) =>
        m.lan === token.toLowerCase() ||
        m.san.replace(/[+#]$/, "") === token.replace(/[+#]$/, ""),
    );
  if (!move)
    throw new Error("Enter a legal move such as Nf3, e2e4, O-O or e7e8q.");
  return {
    from: move.from,
    to: move.to,
    promotion: move.promotion as MoveIntent["promotion"],
    id: String(game.ply),
    expectedPly: game.ply,
  };
}
export function installLog(
  current: () => Match,
  play: (m: MoveIntent) => void,
  declare: (action: Declaration) => void,
  skip: () => void,
  remote?: RemoteSession,
) {
  const dialog = document.querySelector<HTMLDialogElement>("#ledger")!;
  const decision = document.querySelector<HTMLDialogElement>("#decision")!;
  const moves = document.querySelector<HTMLOListElement>("#moves")!;
  const input = document.querySelector<HTMLInputElement>("#notation")!;
  const error = document.querySelector<HTMLElement>("#move-error")!;
  const claim = document.querySelector<HTMLButtonElement>("#claim")!;
  const button = (id: string) =>
    document.querySelector<HTMLButtonElement>("#" + id)!;
  function failed(e: unknown) {
    error.hidden = false;
    error.textContent =
      e instanceof Error ? e.message : "Unable to complete this action.";
  }
  function confirm(title: string, action: Declaration) {
    const game = current(),
      ply = game.ply;
    decision.querySelector("h2")!.textContent = title;
    decision.returnValue = "";
    decision.onclose = () => {
      if (decision.returnValue !== "yes") return;
      if (current() !== game || game.ply !== ply) {
        failed(new Error("Position changed. Reopen the match log."));
        return;
      }
      try {
        declare(action);
        dialog.close();
      } catch (e) {
        failed(e);
      }
    };
    decision.showModal();
  }
  function open() {
    skip();
    const game = current(),
      result = game.result;
    document.querySelector("#summary")!.textContent =
      label(result, game) +
      (result && "winner" in result ? " · " + result.reason : "");
    moves.replaceChildren();
    for (const e of game.history) {
      if (e.ply % 2) {
        const row = document.createElement("li");
        row.className = "columns";
        const num = document.createElement("span");
        num.textContent = String((e.ply + 1) / 2);
        row.append(num);
        moves.append(row);
      }
      const san = document.createElement("span");
      san.textContent = e.san;
      san.title = e.move.from + " → " + e.move.to;
      moves.lastElementChild!.append(san);
    }
    input.value = "";
    error.hidden = true;
    document.querySelector<HTMLElement>("#commands")!.hidden = !!result;
    document.querySelector<HTMLElement>("#claim-tools")!.hidden = !(
      game.canClaimDraw || game.canAnnounceDraw
    );
    claim.textContent = game.canClaimDraw ? "Claim draw" : "Claim with move";
    document.querySelector("#claim-help")!.textContent = game.canClaimDraw
      ? "This position qualifies for a draw."
      : "To claim repetition or the 50-move rule, enter your intended move above.";
    if (remote) {
      const canMove = remote.canSend && remote.seat === game.turn;
      document.querySelector<HTMLElement>("#entry")!.hidden = !canMove;
      if (!canMove)
        document.querySelector<HTMLElement>("#claim-tools")!.hidden = true;
      const offer = remote.state?.offer;
      button("agree").textContent =
        offer === remote.seat
          ? "Offered"
          : offer
            ? "Accept draw"
            : "Offer draw";
      button("agree").disabled = !remote.canSend || offer === remote.seat;
      button("resign").disabled = !remote.canSend;
      button("decline").hidden = !offer || offer === remote.seat;
    }
    dialog.showModal();
    moves.scrollTop = moves.scrollHeight;
    if (!result) input.focus();
  }
  button("journal").onclick = open;
  document.querySelector<HTMLFormElement>("#entry")!.onsubmit = (event) => {
    event.preventDefault();
    try {
      play(parseMove(input.value, current()));
      dialog.close();
    } catch (e) {
      failed(e);
    }
  };
  button("resign").onclick = () => {
    const by = remote?.seat ?? current().turn;
    const result = current().resignation(by);
    confirm(
      "winner" in result
        ? side(by) + " resigns?"
        : "Resign for a draw? " +
            side(by === "w" ? "b" : "w") +
            " lacks mating material.",
      { kind: "resign", by },
    );
  };
  button("agree").onclick = () =>
    confirm(
      remote
        ? remote.state?.offer
          ? "Accept the draw?"
          : "Offer a draw?"
        : "Both players agree to a draw?",
      { kind: "agreement" },
    );
  button("decline").onclick = () => {
    try {
      remote?.send({ kind: "decline" });
      dialog.close();
    } catch (e) {
      failed(e);
    }
  };
  claim.onclick = () => {
    try {
      const game = current();
      const action: Declaration = {
        kind: "claim",
        intended: game.canClaimDraw ? undefined : parseMove(input.value, game),
      };
      // Validate before asking to end the game.
      Match.restore(game.save()).declare(action);
      confirm("Claim a draw?", action);
    } catch (e) {
      failed(e);
    }
  };
}
