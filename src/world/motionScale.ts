// Only sample consecutive frames of an action. Idle Throne scenery is
// deliberately capped at 25 Hz and must never influence this decision.
export class MotionScale {
  private last?: number;
  private slow = 0;
  private severe = 0;
  private fastMs = 0;
  private level = 0;
  private cooldown = 0;

  sample(now: number, remaining: number, hidden: boolean) {
    const gap = this.last === undefined ? 0 : now - this.last;
    this.last = hidden ? undefined : now;
    if (!gap || hidden || gap > 750 || remaining < 450 || now < this.cooldown) {
      this.clearWindow();
      return this.factor;
    }

    this.slow = Math.max(0, this.slow + (gap > 22 ? 1 : -1));
    this.severe = gap > 55 ? this.severe + 1 : 0;
    this.fastMs = gap < 19 ? this.fastMs + gap : 0;
    if (this.level < 2 && (this.severe >= 3 || this.slow >= 8)) {
      this.level = this.severe >= 3 ? 2 : this.level + 1;
    } else if (this.level > 0 && this.fastMs >= 950) {
      this.level--;
    } else return this.factor;

    // Exclude graphics buffer reallocation and allow the new size to settle.
    this.cooldown = now + 300;
    this.clearWindow();
    return this.factor;
  }

  private clearWindow() {
    this.slow = this.severe = this.fastMs = 0;
  }

  private get factor() {
    return this.level === 0 ? 1 : this.level === 1 ? 1.25 : 1.6;
  }
}
