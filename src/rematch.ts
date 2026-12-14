import type { RemoteSession } from "./session/remote";

export function installRematch(remote: RemoteSession) {
  const open = document.querySelector<HTMLButtonElement>("#rematch")!;
  const dialog = document.querySelector<HTMLDialogElement>("#replay-offer")!;
  const respond = document.querySelector<HTMLButtonElement>("#respond")!;
  const refuse = document.querySelector<HTMLButtonElement>("#refuse")!;
  open.onclick = () => dialog.showModal();
  function send(kind: "rematch" | "playAgain" | "declineRematch" | "withdraw") {
    try {
      remote.send({ kind });
      open.disabled = true;
      dialog.close();
    } catch {
      dialog.close();
      const notice = document.querySelector<HTMLElement>("#notice")!;
      notice.textContent = "Waiting for the room. Try again once connected.";
      notice.hidden = false;
    }
  }
  refuse.onclick = () => send("declineRematch");
  return (changed: boolean) => {
    if (changed) dialog.close();
    open.hidden = !remote.game.result;
    open.disabled = respond.disabled = refuse.disabled = !remote.canSend;
    if (open.hidden) return;
    const offered = remote.state?.rematch;
    const mine = offered === remote.seat;
    const incoming = !!offered && !mine;
    const next = remote.seat === "w" ? "Veil" : "Dawn";
    open.textContent = incoming ? "Rematch?" : mine ? "Offer sent" : "Rematch";
    open.classList.toggle("incoming", incoming);
    open.title = incoming
      ? "Respond to rematch offer"
      : mine
        ? "Review or withdraw rematch offer"
        : "Offer a rematch";
    dialog.querySelector("h2")!.textContent = incoming
      ? "Accept a rematch?"
      : mine
        ? "Rematch offered"
        : "Offer a rematch?";
    dialog.querySelector("p")!.textContent =
      `If both players agree, you’ll command ${next} and a new match will replace this game’s log.`;
    refuse.hidden = !incoming;
    respond.textContent = incoming ? "Accept" : mine ? "Withdraw" : "Offer";
    respond.onclick = () =>
      send(incoming ? "playAgain" : mine ? "withdraw" : "rematch");
  };
}
