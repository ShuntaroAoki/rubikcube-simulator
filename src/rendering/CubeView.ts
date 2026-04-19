import * as THREE from 'three';
import type { Cube } from '../domain/cube/Cube';
import type { Cubie } from '../domain/cube/Cubie';
import { FaceId } from '../domain/cube/Face';
import { FACE_COLORS, INTERIOR_COLOR } from './materials/ColorScheme';

export const CUBIE_SIZE = 0.95;
export const CUBIE_SPACING = 1.0;
export const CUBIE_HALF = CUBIE_SIZE / 2;

/** BoxGeometry material index order is +X, -X, +Y, -Y, +Z, -Z — aligned with FaceId values. */
const MATERIAL_FACE_ORDER: readonly FaceId[] = [
  FaceId.PX, FaceId.NX, FaceId.PY, FaceId.NY, FaceId.PZ, FaceId.NZ,
];

/**
 * Renders 27 small cubes. Each mesh keeps its orientation through slice rotations (the animator
 * reparents the meshes while preserving world transforms), so mesh-local face directions
 * correspond to each cubie's initial face identities — which is exactly what we key marks by.
 */
export class CubeView {
  readonly root: THREE.Group;
  readonly meshes: Map<string, THREE.Mesh> = new Map();
  private readonly materialsByMesh: Map<THREE.Mesh, THREE.MeshStandardMaterial[]> = new Map();

  constructor(private readonly cube: Cube) {
    this.root = new THREE.Group();
    for (const cubie of cube.cubies) {
      const mesh = this.buildCubieMesh(cubie);
      this.meshes.set(cubie.initialId, mesh);
      this.root.add(mesh);
    }
    this.syncPositions();
  }

  private buildCubieMesh(cubie: Cubie): THREE.Mesh {
    const geometry = new THREE.BoxGeometry(CUBIE_SIZE, CUBIE_SIZE, CUBIE_SIZE);
    const materials = MATERIAL_FACE_ORDER.map(face => {
      const visible = isSurfaceFace(cubie, face);
      return new THREE.MeshStandardMaterial({
        color: visible ? FACE_COLORS[face] : INTERIOR_COLOR,
        roughness: 0.7,
        metalness: 0.0,
      });
    });
    const mesh = new THREE.Mesh(geometry, materials);
    mesh.userData.cubieId = cubie.initialId;
    this.materialsByMesh.set(mesh, materials);
    return mesh;
  }

  /** Snap each mesh's position to the logical grid position. Rotation is preserved. */
  syncPositions(): void {
    for (const cubie of this.cube.cubies) {
      const mesh = this.meshes.get(cubie.initialId);
      if (!mesh) continue;
      mesh.position.set(
        cubie.position.x * CUBIE_SPACING,
        cubie.position.y * CUBIE_SPACING,
        cubie.position.z * CUBIE_SPACING,
      );
    }
  }

  getMesh(cubieId: string): THREE.Mesh | undefined {
    return this.meshes.get(cubieId);
  }

  allMeshes(): THREE.Mesh[] {
    return Array.from(this.meshes.values());
  }

  setOpacity(opacity: number): void {
    const transparent = opacity < 1;
    for (const materials of this.materialsByMesh.values()) {
      for (const m of materials) {
        m.transparent = transparent;
        m.opacity = opacity;
        m.depthWrite = !transparent;
        m.needsUpdate = true;
      }
    }
  }

  /** Map a BoxGeometry material index back to the mesh-local FaceId. */
  faceFromMaterialIndex(index: number): FaceId | null {
    return MATERIAL_FACE_ORDER[index] ?? null;
  }
}

function isSurfaceFace(cubie: Cubie, face: FaceId): boolean {
  switch (face) {
    case FaceId.PX: return cubie.initialPos.x === 1;
    case FaceId.NX: return cubie.initialPos.x === -1;
    case FaceId.PY: return cubie.initialPos.y === 1;
    case FaceId.NY: return cubie.initialPos.y === -1;
    case FaceId.PZ: return cubie.initialPos.z === 1;
    case FaceId.NZ: return cubie.initialPos.z === -1;
  }
}
