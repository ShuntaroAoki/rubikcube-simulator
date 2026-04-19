import type { Axis, SliceIndex, Vec3Lit } from '../../types';
import { axisUnit, FaceId, faceNormal, perpendicularAxes } from '../cube/Face';

export interface RotationCandidate {
  /** Rotation axis (world axis). */
  axis: Axis;
  /** Which slice index on that axis gets rotated. */
  sliceIndex: SliceIndex;
  /** +1 = CCW around +axis (right-hand); -1 = CW. */
  direction: 1 | -1;
  /**
   * Unit vector in world space showing the direction the clicked face center
   * initially moves when this rotation is applied. Used to place/aim arrows
   * and to match user drag direction.
   */
  faceMoveDir: Vec3Lit;
}

/**
 * Given a click on a cube face, return the rotation candidates that actually move this face.
 *
 * The face's own normal-axis rotation spins the face in place (does not translate it) and is
 * excluded. The two perpendicular axes each yield two candidates (±direction), for a total of
 * 4 arrows.
 *
 * @param cubiePos current world-grid position of the clicked cubie
 * @param face     the world-facing direction that was clicked
 */
export function planFromFaceClick(cubiePos: Vec3Lit, face: FaceId): RotationCandidate[] {
  const [u, v] = perpendicularAxes(face);
  const n = faceNormal(face);
  const candidates: RotationCandidate[] = [];
  for (const rotAxis of [u, v] as const) {
    const sliceIndex = cubiePos[rotAxis] as SliceIndex;
    const tangent = cross(axisUnit(rotAxis), n); // right-hand tangent at the face center
    for (const direction of [1, -1] as const) {
      candidates.push({
        axis: rotAxis,
        sliceIndex,
        direction,
        faceMoveDir: {
          x: tangent.x * direction,
          y: tangent.y * direction,
          z: tangent.z * direction,
        },
      });
    }
  }
  return candidates;
}

function cross(a: Vec3Lit, b: Vec3Lit): Vec3Lit {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}
