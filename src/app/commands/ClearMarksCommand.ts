import type { MarkStore } from '../../domain/marks/MarkStore';
import type { MarkView } from '../../rendering/MarkView';

export class ClearMarksCommand {
  constructor(
    private readonly store: MarkStore,
    private readonly view: MarkView,
  ) {}

  execute(): void {
    this.store.clear();
    this.view.refresh();
  }
}
