import * as THREE from 'three';
import type { Cube } from '../domain/cube/Cube';
import type { Axis, SliceIndex } from '../types';
import type { CubeView } from './CubeView';

const AXIS_VECTORS: Record<Axis, THREE.Vector3> = {
  x: new THREE.Vector3(1, 0, 0),
  y: new THREE.Vector3(0, 1, 0),
  z: new THREE.Vector3(0, 0, 1),
};

interface ActiveRotation {
  axis: Axis;
  sliceIndex: SliceIndex;
  group: THREE.Group;
  currentAngle: number;
}

/**
 * Manages live slice rotations. While active, the 9 slice cubies live under a temporary
 * THREE.Group whose rotation is the visual angle. On commit we snap to the nearest 90°,
 * reparent the cubies back to cubeView.root (preserving world transforms), and update the
 * domain Cube's logical state.
 */
export class RotationAnimator {
  private active: ActiveRotation | null = null;

  constructor(
    private readonly cube: Cube,
    private readonly cubeView: CubeView,
  ) {}

  isActive(): boolean {
    return this.active !== null;
  }

  begin(axis: Axis, sliceIndex: SliceIndex): void {
    if (this.active) throw new Error('RotationAnimator: rotation already active');
    const group = new THREE.Group();
    this.cubeView.root.add(group);
    for (const cubie of this.cube.slice(axis, sliceIndex)) {
      const mesh = this.cubeView.getMesh(cubie.initialId);
      if (mesh) group.attach(mesh);
    }
    this.active = { axis, sliceIndex, group, currentAngle: 0 };
  }

  /** Radians around +axis (right-hand rule). */
  setAngle(angle: number): void {
    if (!this.active) return;
    this.active.currentAngle = angle;
    this.active.group.setRotationFromAxisAngle(AXIS_VECTORS[this.active.axis], angle);
  }

  async commit(durationMs: number = 180): Promise<void> {
    if (!this.active) return;
    const quarter = Math.PI / 2;
    const quarterTurns = Math.round(this.active.currentAngle / quarter);
    const targetAngle = quarterTurns * quarter;
    await this.tweenAngle(this.active.currentAngle, targetAngle, durationMs);
    this.finalize(quarterTurns);
  }

  /**
   * Runs a full begin → tween → commit cycle for a scripted rotation (shuffle, solver, …).
   * Unlike the interactive `begin/setAngle/commit` flow, this tweens from 0 to the target
   * so the rotation is actually visible.
   */
  async perform(axis: Axis, sliceIndex: SliceIndex, quarterTurns: number, durationMs: number = 180): Promise<void> {
    if (this.active) throw new Error('RotationAnimator: rotation already active');
    const group = new THREE.Group();
    this.cubeView.root.add(group);
    for (const cubie of this.cube.slice(axis, sliceIndex)) {
      const mesh = this.cubeView.getMesh(cubie.initialId);
      if (mesh) group.attach(mesh);
    }
    this.active = { axis, sliceIndex, group, currentAngle: 0 };
    const target = quarterTurns * (Math.PI / 2);
    await this.tweenAngle(0, target, durationMs);
    this.finalize(quarterTurns);
  }

  private finalize(quarterTurns: number): void {
    if (!this.active) return;
    const { axis, sliceIndex, group } = this.active;
    for (const child of [...group.children]) {
      this.cubeView.root.attach(child);
    }
    this.cubeView.root.remove(group);
    this.cube.applyRotation(axis, sliceIndex, quarterTurns);
    this.cubeView.syncPositions();
    this.active = null;
  }

  private tweenAngle(from: number, to: number, durationMs: number): Promise<void> {
    return new Promise(resolve => {
      const start = performance.now();
      const step = (): void => {
        const t = Math.min(1, (performance.now() - start) / durationMs);
        const eased = 1 - (1 - t) * (1 - t);
        this.setAngle(from + (to - from) * eased);
        if (t < 1) requestAnimationFrame(step);
        else resolve();
      };
      requestAnimationFrame(step);
    });
  }
}
