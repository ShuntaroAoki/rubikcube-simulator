/**
 * Decides the next mark character to assign. Swap implementations via App composition
 * without touching the rest of the code.
 */
export interface MarkStrategy {
  /** Return the next mark given currently-existing marks. Return null when no more can be assigned. */
  next(existing: ReadonlyArray<string>): string | null;
}

/**
 * Assigns A, B, C, ... by taking (max existing char code) + 1. When no marks exist, returns 'A'.
 * Returns null once 'Z' has been used.
 */
export class MaxPlusOneStrategy implements MarkStrategy {
  next(existing: ReadonlyArray<string>): string | null {
    if (existing.length === 0) return 'A';
    let maxCode = -1;
    for (const m of existing) {
      if (m.length !== 1) continue;
      const code = m.charCodeAt(0);
      if (code > maxCode) maxCode = code;
    }
    if (maxCode < 0) return 'A';
    const nextCode = maxCode + 1;
    if (nextCode > 'Z'.charCodeAt(0)) return null;
    return String.fromCharCode(nextCode);
  }
}
