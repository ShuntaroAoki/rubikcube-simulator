import * as THREE from 'three';
import { Cube } from '../domain/cube/Cube';
import { FaceId, faceNormal } from '../domain/cube/Face';
import { MarkStore } from '../domain/marks/MarkStore';
import { MaxPlusOneStrategy } from '../domain/marks/MarkStrategy';
import type { RotationCandidate } from '../domain/rotation/RotationPlan';
import { planFromFaceClick } from '../domain/rotation/RotationPlan';
import { ClickArbiter } from '../input/ClickArbiter';
import { KeyBindings } from '../input/KeyBindings';
import type { FaceHit } from '../input/Picker';
import { Picker } from '../input/Picker';
import { ArrowView } from '../rendering/ArrowView';
import { CubeView, CUBIE_HALF, CUBIE_SPACING } from '../rendering/CubeView';
import { MarkView } from '../rendering/MarkView';
import { RotationAnimator } from '../rendering/RotationAnimator';
import { SceneContext } from '../rendering/SceneContext';
import type { Vec2Lit } from '../types';
import { ClearMarksCommand } from './commands/ClearMarksCommand';
import { ShuffleCommand } from './commands/ShuffleCommand';
import { ToggleMarkCommand } from './commands/ToggleMarkCommand';
import { Screenshot } from './features/Screenshot';
import { Transparency } from './features/Transparency';

const DRAG_THRESHOLD_PX = 4;
const DOUBLE_CLICK_MS = 250;
const PX_PER_QUARTER_TURN = 120;
const SHUFFLE_TURNS = 20;
const SHUFFLE_TURN_DURATION_MS = 70;

interface ArrowSession {
  cubieId: string;
  candidates: readonly RotationCandidate[];
  screenAnchor: Vec2Lit;
  screenDirs: readonly Vec2Lit[];
}

interface DragSession {
  candidate: RotationCandidate;
  screenDir: Vec2Lit;
}

/**
 * Composition root. Wires the three layers and implements the user-interaction state
 * machine — press-to-show-arrows, drag-to-rotate, release-to-clear; double-click to mark.
 * Background drags are routed to OrbitControls by toggling mouseButtons.LEFT in the
 * pointerdown capture phase, before OrbitControls' own handler runs.
 */
export class App {
  private readonly ctx: SceneContext;
  private readonly cube: Cube;
  private readonly cubeView: CubeView;
  private readonly markStore: MarkStore;
  private readonly markView: MarkView;
  private readonly arrowView: ArrowView;
  private readonly animator: RotationAnimator;
  private readonly picker: Picker;
  private readonly clickArbiter: ClickArbiter;
  private readonly toggleMark: ToggleMarkCommand;
  private readonly clearMarks: ClearMarksCommand;
  private readonly shuffle: ShuffleCommand;

  private downPos: Vec2Lit | null = null;
  private dragStarted = false;
  private arrowSession: ArrowSession | null = null;
  private dragSession: DragSession | null = null;
  /** Blocks cube interaction while a scripted rotation (shuffle) is running. */
  private busy = false;

  constructor(container: HTMLElement) {
    this.ctx = new SceneContext(container);

    this.cube = new Cube();
    this.cubeView = new CubeView(this.cube);
    this.ctx.scene.add(this.cubeView.root);

    this.markStore = new MarkStore();
    this.markView = new MarkView(this.markStore, this.cubeView);
    this.arrowView = new ArrowView(this.ctx.scene);
    this.animator = new RotationAnimator(this.cube, this.cubeView);
    this.picker = new Picker(this.ctx.camera, this.cubeView);

    this.toggleMark = new ToggleMarkCommand(this.markStore, new MaxPlusOneStrategy(), this.markView);
    this.clearMarks = new ClearMarksCommand(this.markStore, this.markView);
    this.shuffle = new ShuffleCommand(this.animator);

    this.clickArbiter = new ClickArbiter(
      DOUBLE_CLICK_MS,
      // Single clicks have no dedicated action — arrows are shown/hidden directly on
      // pointerdown/up. The arbiter exists only to detect a pair of clicks as a double.
      () => {},
      ev => this.onDoubleClick(ev),
    );

    const dom = this.ctx.renderer.domElement;
    // Capture-phase: runs before OrbitControls' own pointerdown handler so we can
    // route left-drag to either the cube or the camera based on what was clicked.
    dom.addEventListener('pointerdown', this.onPointerDown, true);
    dom.addEventListener('pointermove', this.onPointerMove);
    dom.addEventListener('pointerup', this.onPointerUp);
    dom.addEventListener('pointercancel', this.onPointerUp);
    dom.addEventListener('contextmenu', e => e.preventDefault());

    const transparency = new Transparency(this.cubeView);
    const screenshot = new Screenshot(this.ctx.renderer, this.ctx.scene, this.ctx.camera);
    const keys = new KeyBindings();
    keys.on('t', () => transparency.toggle());
    keys.on('s', () => screenshot.save());
    keys.on('c', () => { if (!this.busy) this.clearMarks.execute(); });
    keys.on('r', () => { void this.runShuffle(); });
  }

  start(): void {
    const loop = (): void => {
      this.ctx.render();
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  private async runShuffle(): Promise<void> {
    if (this.busy || this.animator.isActive()) return;
    this.clearArrows();
    this.busy = true;
    try {
      await this.shuffle.execute(SHUFFLE_TURNS, SHUFFLE_TURN_DURATION_MS);
    } finally {
      this.busy = false;
    }
  }

  // ────────── pointer state machine ──────────

  private onPointerDown = (ev: PointerEvent): void => {
    if (ev.button !== 0) return;
    if (this.busy || this.animator.isActive()) {
      this.setCameraLeft(null);
      return;
    }
    const hit = this.picker.pickFace(ev.clientX, ev.clientY, this.ctx.renderer.domElement);
    if (hit) {
      // Face hit → cube interaction. Disable left-drag camera so OrbitControls ignores it.
      this.setCameraLeft(null);
      this.showArrowsFor(hit);
      this.downPos = { x: ev.clientX, y: ev.clientY };
      this.dragStarted = false;
    } else {
      // Background → let OrbitControls rotate the camera on this drag.
      this.setCameraLeft(THREE.MOUSE.ROTATE);
      this.downPos = null;
      this.dragStarted = false;
    }
  };

  private onPointerMove = (ev: PointerEvent): void => {
    if (!this.downPos) return;
    const delta = { x: ev.clientX - this.downPos.x, y: ev.clientY - this.downPos.y };
    if (!this.dragStarted) {
      if (Math.hypot(delta.x, delta.y) < DRAG_THRESHOLD_PX) return;
      this.dragStarted = true;
      if (this.arrowSession) this.beginArrowDrag(delta);
    }
    if (this.dragSession) this.updateArrowDrag(delta);
  };

  private onPointerUp = (ev: PointerEvent): void => {
    if (ev.button !== 0) return;
    const hadDragSession = this.dragSession !== null;
    const hadArrowSession = this.arrowSession !== null;
    const wasDragged = this.dragStarted;
    const hadDown = this.downPos !== null;
    this.downPos = null;
    this.dragStarted = false;

    if (hadDragSession) {
      this.commitArrowDrag();
      return;
    }
    // Spec: release clears the arrows that were shown on press.
    if (hadArrowSession) this.clearArrows();
    if (!hadDown || wasDragged) return;
    // Genuine face click without drag — feed arbiter so a second click within the window
    // toggles a mark.
    this.clickArbiter.submit(ev as unknown as MouseEvent);
  };

  // ────────── actions ──────────

  private showArrowsFor(hit: FaceHit): void {
    const cubie = this.cube.findByInitialId(hit.cubieId);
    if (!cubie) return;
    const worldFace = worldNormalToFace(hit.worldNormal);
    if (worldFace == null) return;

    const candidates = planFromFaceClick(cubie.position, worldFace);
    const n = faceNormal(worldFace);
    const anchorWorld = new THREE.Vector3(
      cubie.position.x * CUBIE_SPACING + n.x * CUBIE_HALF,
      cubie.position.y * CUBIE_SPACING + n.y * CUBIE_HALF,
      cubie.position.z * CUBIE_SPACING + n.z * CUBIE_HALF,
    );

    this.arrowView.show(anchorWorld, candidates);

    const screenAnchor = this.projectToScreen(anchorWorld);
    const screenDirs: Vec2Lit[] = candidates.map(c => {
      const tip = this.projectToScreen(new THREE.Vector3(
        anchorWorld.x + c.faceMoveDir.x * 0.5,
        anchorWorld.y + c.faceMoveDir.y * 0.5,
        anchorWorld.z + c.faceMoveDir.z * 0.5,
      ));
      const vx = tip.x - screenAnchor.x;
      const vy = tip.y - screenAnchor.y;
      const len = Math.hypot(vx, vy) || 1;
      return { x: vx / len, y: vy / len };
    });

    this.arrowSession = { cubieId: hit.cubieId, candidates, screenAnchor, screenDirs };
  }

  private onDoubleClick(ev: MouseEvent): void {
    if (this.busy || this.animator.isActive()) return;
    this.clearArrows();
    const hit = this.picker.pickFace(ev.clientX, ev.clientY, this.ctx.renderer.domElement);
    if (!hit) return;
    this.toggleMark.execute(hit.cubieId, hit.localFace);
  }

  private beginArrowDrag(delta: Vec2Lit): void {
    if (!this.arrowSession) return;
    const idx = pickBestCandidate(this.arrowSession.screenDirs, delta);
    const candidate = this.arrowSession.candidates[idx];
    const screenDir = this.arrowSession.screenDirs[idx];
    this.animator.begin(candidate.axis, candidate.sliceIndex);
    this.dragSession = { candidate, screenDir };
    this.arrowView.clear();
  }

  private updateArrowDrag(delta: Vec2Lit): void {
    if (!this.dragSession) return;
    const { screenDir, candidate } = this.dragSession;
    const dot = delta.x * screenDir.x + delta.y * screenDir.y;
    const angle = (dot / PX_PER_QUARTER_TURN) * (Math.PI / 2) * candidate.direction;
    this.animator.setAngle(angle);
  }

  private commitArrowDrag(): void {
    this.dragSession = null;
    this.arrowSession = null;
    void this.animator.commit();
  }

  // ────────── helpers ──────────

  private setCameraLeft(action: THREE.MOUSE | null): void {
    (this.ctx.controls.mouseButtons as { LEFT: THREE.MOUSE | null }).LEFT = action;
  }

  private projectToScreen(world: THREE.Vector3): Vec2Lit {
    const v = world.clone().project(this.ctx.camera);
    const rect = this.ctx.renderer.domElement.getBoundingClientRect();
    return {
      x: (v.x + 1) * 0.5 * rect.width,
      y: (-v.y + 1) * 0.5 * rect.height,
    };
  }

  private clearArrows(): void {
    this.arrowView.clear();
    this.arrowSession = null;
  }
}

function pickBestCandidate(screenDirs: readonly Vec2Lit[], delta: Vec2Lit): number {
  let bestIdx = 0;
  let bestDot = -Infinity;
  for (let i = 0; i < screenDirs.length; i++) {
    const d = delta.x * screenDirs[i].x + delta.y * screenDirs[i].y;
    if (d > bestDot) {
      bestDot = d;
      bestIdx = i;
    }
  }
  return bestIdx;
}

function worldNormalToFace(n: THREE.Vector3): FaceId | null {
  const ax = Math.abs(n.x);
  const ay = Math.abs(n.y);
  const az = Math.abs(n.z);
  if (ax >= ay && ax >= az) return n.x > 0 ? FaceId.PX : FaceId.NX;
  if (ay >= ax && ay >= az) return n.y > 0 ? FaceId.PY : FaceId.NY;
  return n.z > 0 ? FaceId.PZ : FaceId.NZ;
}
