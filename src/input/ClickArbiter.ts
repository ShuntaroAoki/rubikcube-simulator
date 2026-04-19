const POSITION_THRESHOLD_PX = 8;

/**
 * Discriminates single vs. double clicks eagerly: `onSingle` fires immediately on the first
 * click so the UI feels responsive. A second click within `delayMs` at roughly the same
 * screen position fires `onDouble` (and does NOT also fire single). The single's visual side
 * effects (e.g. showing arrows) must be reversible in `onDouble` if needed.
 */
export class ClickArbiter {
  private lastClick: { time: number; x: number; y: number } | null = null;

  constructor(
    private readonly delayMs: number,
    private readonly onSingle: (ev: MouseEvent) => void,
    private readonly onDouble: (ev: MouseEvent) => void,
  ) {}

  submit(ev: MouseEvent): void {
    const now = performance.now();
    const previous = this.lastClick;
    const isDouble =
      previous !== null &&
      now - previous.time < this.delayMs &&
      Math.hypot(ev.clientX - previous.x, ev.clientY - previous.y) < POSITION_THRESHOLD_PX;

    if (isDouble) {
      this.lastClick = null;
      this.onDouble(ev);
    } else {
      this.lastClick = { time: now, x: ev.clientX, y: ev.clientY };
      this.onSingle(ev);
    }
  }
}
