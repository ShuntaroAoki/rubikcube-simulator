import * as THREE from 'three';
import type { FaceId } from '../domain/cube/Face';
import type { CubeView } from '../rendering/CubeView';

export interface FaceHit {
  /** Cubie's stable initial id. */
  cubieId: string;
  /** Mesh-local face (= the cubie's initial face at this local direction). Used for marks. */
  localFace: FaceId;
  /** World-space hit point. */
  worldPoint: THREE.Vector3;
  /** World-space face normal after applying the mesh's current rotation. */
  worldNormal: THREE.Vector3;
}

/**
 * Raycasts against cubie meshes and reports both the mesh-local face (for mark attachment)
 * and the world-space normal (for identifying the world face for rotation planning).
 */
export class Picker {
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointer = new THREE.Vector2();

  constructor(
    private readonly camera: THREE.Camera,
    private readonly cubeView: CubeView,
  ) {}

  pickFace(clientX: number, clientY: number, dom: HTMLElement): FaceHit | null {
    const rect = dom.getBoundingClientRect();
    this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);

    const hits = this.raycaster.intersectObjects(this.cubeView.allMeshes(), false);
    if (hits.length === 0) return null;
    const hit = hits[0];
    const mesh = hit.object as THREE.Mesh;
    const cubieId = mesh.userData.cubieId as string | undefined;
    if (!cubieId || !hit.face) return null;
    const localFace = this.cubeView.faceFromMaterialIndex(hit.face.materialIndex);
    if (localFace == null) return null;
    const worldNormal = hit.face.normal.clone().transformDirection(mesh.matrixWorld);
    return {
      cubieId,
      localFace,
      worldPoint: hit.point.clone(),
      worldNormal,
    };
  }
}
