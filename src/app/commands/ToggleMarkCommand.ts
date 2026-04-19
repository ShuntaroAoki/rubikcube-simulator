import type { FaceId } from '../../domain/cube/Face';
import type { MarkStore, StickerId } from '../../domain/marks/MarkStore';
import type { MarkStrategy } from '../../domain/marks/MarkStrategy';
import type { MarkView } from '../../rendering/MarkView';

/**
 * Toggle the mark on a specific sticker. If already marked, the mark is removed.
 * Otherwise the MarkStrategy decides the next character to assign.
 */
export class ToggleMarkCommand {
  constructor(
    private readonly store: MarkStore,
    private readonly strategy: MarkStrategy,
    private readonly view: MarkView,
  ) {}

  execute(cubieId: string, face: FaceId): void {
    const sticker: StickerId = { cubie: cubieId, face };
    if (this.store.has(sticker)) {
      this.store.delete(sticker);
    } else {
      const mark = this.strategy.next(this.store.allMarks());
      if (mark == null) return;
      this.store.set(sticker, mark);
    }
    this.view.refresh();
  }
}
