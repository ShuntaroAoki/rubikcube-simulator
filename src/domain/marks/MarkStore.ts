import type { CubieId } from '../../types';
import type { FaceId } from '../cube/Face';

/** Identifies a physical sticker via the cubie's initial position + its initial face direction. */
export interface StickerId {
  readonly cubie: CubieId;
  readonly face: FaceId;
}

export interface MarkEntry {
  readonly sticker: StickerId;
  readonly mark: string;
}

export function stickerKey(id: StickerId): string {
  return `${id.cubie}:${id.face}`;
}

export class MarkStore {
  private readonly entries = new Map<string, MarkEntry>();

  has(id: StickerId): boolean {
    return this.entries.has(stickerKey(id));
  }

  get(id: StickerId): string | undefined {
    return this.entries.get(stickerKey(id))?.mark;
  }

  set(id: StickerId, mark: string): void {
    this.entries.set(stickerKey(id), { sticker: id, mark });
  }

  delete(id: StickerId): boolean {
    return this.entries.delete(stickerKey(id));
  }

  clear(): void {
    this.entries.clear();
  }

  all(): MarkEntry[] {
    return Array.from(this.entries.values());
  }

  allMarks(): string[] {
    return this.all().map(e => e.mark);
  }
}
