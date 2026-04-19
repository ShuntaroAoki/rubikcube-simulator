export type KeyHandler = (ev: KeyboardEvent) => void;

/** Simple key-down dispatcher. Matches on `ev.key` (case-insensitive). */
export class KeyBindings {
  private readonly handlers = new Map<string, KeyHandler>();

  constructor(target: EventTarget = window) {
    target.addEventListener('keydown', this.onKey as EventListener);
  }

  on(key: string, handler: KeyHandler): void {
    this.handlers.set(key.toLowerCase(), handler);
  }

  private onKey = (ev: KeyboardEvent): void => {
    const h = this.handlers.get(ev.key.toLowerCase());
    if (h) h(ev);
  };
}
