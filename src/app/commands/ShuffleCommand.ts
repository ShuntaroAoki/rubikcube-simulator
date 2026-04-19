import type { RotationAnimator } from '../../rendering/RotationAnimator';
import type { Axis, SliceIndex } from '../../types';

const AXES: readonly Axis[] = ['x', 'y', 'z'];
const SLICES: readonly SliceIndex[] = [-1, 0, 1];

/**
 * Performs `turns` randomized quarter-turn rotations sequentially. The caller is
 * responsible for blocking user input while this runs (see `App.runShuffle`).
 */
export class ShuffleCommand {
  constructor(private readonly animator: RotationAnimator) {}

  async execute(turns: number, perTurnMs: number): Promise<void> {
    let lastAxis: Axis | null = null;
    for (let i = 0; i < turns; i++) {
      // Avoid repeating the same axis back-to-back to keep the shuffle visually active.
      let axis = AXES[Math.floor(Math.random() * AXES.length)];
      if (lastAxis && axis === lastAxis) {
        axis = AXES[(AXES.indexOf(axis) + 1) % AXES.length];
      }
      const slice = SLICES[Math.floor(Math.random() * SLICES.length)];
      const direction = Math.random() < 0.5 ? 1 : -1;
      await this.animator.perform(axis, slice, direction, perTurnMs);
      lastAxis = axis;
    }
  }
}
