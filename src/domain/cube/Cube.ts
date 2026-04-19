import type { Axis, SliceIndex, Vec3Lit } from '../../types';
import { Cubie } from './Cubie';

/**
 * A 3x3x3 Rubik's cube logical state. Tracks which cubie is at which grid position.
 * Rotations update grid positions only; mesh orientation is handled by the renderer.
 */
export class Cube {
  readonly cubies: readonly Cubie[];

  constructor() {
    const cubies: Cubie[] = [];
    for (let x = -1; x <= 1; x++) {
      for (let y = -1; y <= 1; y++) {
        for (let z = -1; z <= 1; z++) {
          cubies.push(new Cubie({ x, y, z }));
        }
      }
    }
    this.cubies = cubies;
  }

  /** Returns the 9 cubies whose current position lies on the given slice. */
  slice(axis: Axis, index: SliceIndex): Cubie[] {
    return this.cubies.filter(c => c.position[axis] === index);
  }

  findByInitialId(id: string): Cubie | undefined {
    return this.cubies.find(c => c.initialId === id);
  }

  /**
   * Rotate a slice by `quarterTurns` × 90° around +axis (right-hand rule).
   * Updates each affected cubie's logical position.
   */
  applyRotation(axis: Axis, index: SliceIndex, quarterTurns: number): void {
    const n = ((quarterTurns % 4) + 4) % 4;
    if (n === 0) return;
    for (const c of this.slice(axis, index)) {
      c.position = rotatePos(c.position, axis, n);
    }
  }
}

function rotatePos(p: Vec3Lit, axis: Axis, quarterTurns: number): Vec3Lit {
  let { x, y, z } = p;
  for (let i = 0; i < quarterTurns; i++) {
    switch (axis) {
      case 'x': { const ny = -z; const nz = y; y = ny; z = nz; break; }
      case 'y': { const nx = z; const nz = -x; x = nx; z = nz; break; }
      case 'z': { const nx = -y; const ny = x; x = nx; y = ny; break; }
    }
  }
  return { x, y, z };
}
