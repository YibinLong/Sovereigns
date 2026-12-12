import { Match } from "../core/match";
import { DEFAULT_POSITION } from "chess.js";

const slot = "sovereigns.local.v1";
type Store = Pick<Storage, "getItem" | "setItem">;

export class LocalSession {
  game = new Match();
  notice = "";
  #last: string | null = null;
  #corrupt = false;
  constructor(private readonly store: () => Store = () => localStorage) {
    try {
      this.#last = this.store().getItem(slot);
    } catch {
      this.notice =
        "Storage unavailable. This match will last until you close or reload the page.";
      return;
    }
    if (this.#last === null) return;
    try {
      const record = JSON.parse(this.#last);
      if (record.initialFen !== DEFAULT_POSITION)
        throw new Error("Unexpected starting position");
      this.game = Match.restore(record);
    } catch {
      this.#corrupt = true;
      this.notice =
        "Could not restore the previous match. Starting a fresh board.";
    }
  }
  persist() {
    try {
      const storage = this.store();
      if (storage.getItem(slot) !== this.#last) {
        this.notice =
          "Another tab changed this match. Local changes are unsaved. Reload to open the saved match.";
        return;
      }
      if (this.#corrupt) {
        storage.setItem(slot + ".recovery", this.#last!);
        this.#corrupt = false;
      }
      const data = JSON.stringify(this.game.save());
      storage.setItem(slot, data);
      this.#last = data;
      this.notice = "";
    } catch {
      this.notice =
        "Could not save this match. You can still play until you reload.";
    }
  }
  reset() {
    this.game = new Match();
    this.persist();
  }
}
