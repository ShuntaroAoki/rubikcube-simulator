import * as THREE from 'three';
import type { RotationCandidate } from '../domain/rotation/RotationPlan';
import type { Vec3Lit } from '../types';

export interface ArrowHandle {
  readonly candidate: RotationCandidate;
  /** World-space start point (anchor on the face). */
  readonly anchor: Vec3Lit;
  /** Unit direction of the arrow in world space. */
  readonly dir: Vec3Lit;
}

/**
 * Shows/hides rotation direction arrows around a clicked face. Arrows are simple 3D
 * cylinder+cone shapes that always render on top (depthTest off) so the user can see them
 * even when they'd otherwise be occluded.
 */
export class ArrowView {
  readonly root: THREE.Group;
  private handles: ArrowHandle[] = [];
  private meshes: THREE.Object3D[] = [];

  constructor(parent: THREE.Object3D) {
    this.root = new THREE.Group();
    parent.add(this.root);
  }

  show(anchor: Vec3Lit, candidates: RotationCandidate[]): void {
    this.clear();
    for (const c of candidates) {
      const mesh = buildArrowMesh(c.faceMoveDir);
      const start: Vec3Lit = {
        x: anchor.x + c.faceMoveDir.x * 0.08,
        y: anchor.y + c.faceMoveDir.y * 0.08,
        z: anchor.z + c.faceMoveDir.z * 0.08,
      };
      mesh.position.set(start.x, start.y, start.z);
      this.root.add(mesh);
      this.meshes.push(mesh);
      this.handles.push({ candidate: c, anchor: start, dir: c.faceMoveDir });
    }
  }

  clear(): void {
    for (const m of this.meshes) {
      disposeObject(m);
      this.root.remove(m);
    }
    this.meshes = [];
    this.handles = [];
  }

  isVisible(): boolean {
    return this.handles.length > 0;
  }

  current(): readonly ArrowHandle[] {
    return this.handles;
  }
}

function buildArrowMesh(dir: Vec3Lit): THREE.Object3D {
  const shaftLen = 0.5;
  const headLen = 0.18;
  const shaftRadius = 0.035;
  const headRadius = 0.1;

  const material = new THREE.MeshBasicMaterial({
    color: 0xffee55,
    depthTest: false,
    transparent: true,
    opacity: 0.95,
  });

  const group = new THREE.Group();
  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(shaftRadius, shaftRadius, shaftLen, 12),
    material,
  );
  shaft.position.y = shaftLen / 2;
  const head = new THREE.Mesh(
    new THREE.ConeGeometry(headRadius, headLen, 16),
    material,
  );
  head.position.y = shaftLen + headLen / 2;

  group.add(shaft);
  group.add(head);

  const target = new THREE.Vector3(dir.x, dir.y, dir.z).normalize();
  group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), target);

  group.renderOrder = 999;
  shaft.renderOrder = 999;
  head.renderOrder = 999;

  return group;
}

function disposeObject(obj: THREE.Object3D): void {
  obj.traverse(o => {
    if (o instanceof THREE.Mesh) {
      o.geometry.dispose();
      const m = o.material as THREE.Material | THREE.Material[];
      if (Array.isArray(m)) m.forEach(mm => mm.dispose());
      else m.dispose();
    }
  });
}
