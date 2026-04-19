import type { CubieId, Vec3Lit } from '../../types';
import { cubieIdOf } from '../../types';

/**
 * A single small cube (1/27). Holds its immutable initial identity and its current logical
 * grid position. Orientation is NOT tracked in the domain; the rendering layer handles it
 * implicitly via mesh world transforms, while marks are indexed by initial identity so they
 * stay attached to the physical sticker regardless of rotations.
 */
export class Cubie {
  readonly initialId: CubieId;
  readonly initialPos: Readonly<Vec3Lit>;
  position: Vec3Lit;

  constructor(initialPos: Vec3Lit) {
    this.initialPos = { ...initialPos };
    this.initialId = cubieIdOf(initialPos);
    this.position = { ...initialPos };
  }
}
