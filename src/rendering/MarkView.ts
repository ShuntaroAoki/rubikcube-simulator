import * as THREE from 'three';
import { FaceId, faceNormal } from '../domain/cube/Face';
import { MarkStore, stickerKey, type StickerId } from '../domain/marks/MarkStore';
import { CUBIE_HALF, CubeView } from './CubeView';

const MARK_SIZE = 0.6;
const MARK_OFFSET = CUBIE_HALF + 0.01;

/**
 * Renders marks as small textured planes attached as children of each cubie's mesh.
 * Because they are children, marks travel with the cubie through rotations automatically.
 */
export class MarkView {
  private readonly markMeshes = new Map<string, THREE.Mesh>();

  constructor(
    private readonly store: MarkStore,
    private readonly cubeView: CubeView,
  ) {}

  refresh(): void {
    const live = new Set<string>();
    for (const entry of this.store.all()) {
      const key = stickerKey(entry.sticker);
      live.add(key);
      const existing = this.markMeshes.get(key);
      if (existing) {
        updateMarkTexture(existing, entry.mark);
      } else {
        const mesh = this.buildMarkMesh(entry.sticker, entry.mark);
        if (mesh) this.markMeshes.set(key, mesh);
      }
    }
    for (const [key, mesh] of this.markMeshes) {
      if (live.has(key)) continue;
      mesh.parent?.remove(mesh);
      disposeMarkMesh(mesh);
      this.markMeshes.delete(key);
    }
  }

  private buildMarkMesh(sticker: StickerId, mark: string): THREE.Mesh | null {
    const parent = this.cubeView.getMesh(sticker.cubie);
    if (!parent) return null;
    const geometry = new THREE.PlaneGeometry(MARK_SIZE, MARK_SIZE);
    const material = new THREE.MeshBasicMaterial({
      map: makeMarkTexture(mark),
      transparent: true,
      depthTest: true,
    });
    const mesh = new THREE.Mesh(geometry, material);
    const n = faceNormal(sticker.face);
    mesh.position.set(n.x * MARK_OFFSET, n.y * MARK_OFFSET, n.z * MARK_OFFSET);
    orientPlaneToFace(mesh, sticker.face);
    parent.add(mesh);
    return mesh;
  }
}

function orientPlaneToFace(mesh: THREE.Mesh, face: FaceId): void {
  switch (face) {
    case FaceId.PX: mesh.rotation.set(0, Math.PI / 2, 0); break;
    case FaceId.NX: mesh.rotation.set(0, -Math.PI / 2, 0); break;
    case FaceId.PY: mesh.rotation.set(-Math.PI / 2, 0, 0); break;
    case FaceId.NY: mesh.rotation.set(Math.PI / 2, 0, 0); break;
    case FaceId.PZ: mesh.rotation.set(0, 0, 0); break;
    case FaceId.NZ: mesh.rotation.set(0, Math.PI, 0); break;
  }
}

function makeMarkTexture(mark: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 128, 128);
    ctx.fillStyle = '#000';
    ctx.font = 'bold 96px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(mark, 64, 70);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

function updateMarkTexture(mesh: THREE.Mesh, mark: string): void {
  const material = mesh.material as THREE.MeshBasicMaterial;
  material.map?.dispose();
  material.map = makeMarkTexture(mark);
  material.needsUpdate = true;
}

function disposeMarkMesh(mesh: THREE.Mesh): void {
  mesh.geometry.dispose();
  const material = mesh.material as THREE.MeshBasicMaterial;
  material.map?.dispose();
  material.dispose();
}
