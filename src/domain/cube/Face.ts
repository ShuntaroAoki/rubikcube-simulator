import type { Axis, Vec3Lit } from '../../types';

export enum FaceId {
  PX = 0,
  NX = 1,
  PY = 2,
  NY = 3,
  PZ = 4,
  NZ = 5,
}

export const ALL_FACES: readonly FaceId[] = [
  FaceId.PX, FaceId.NX, FaceId.PY, FaceId.NY, FaceId.PZ, FaceId.NZ,
];

export function faceNormal(f: FaceId): Vec3Lit {
  switch (f) {
    case FaceId.PX: return { x: 1, y: 0, z: 0 };
    case FaceId.NX: return { x: -1, y: 0, z: 0 };
    case FaceId.PY: return { x: 0, y: 1, z: 0 };
    case FaceId.NY: return { x: 0, y: -1, z: 0 };
    case FaceId.PZ: return { x: 0, y: 0, z: 1 };
    case FaceId.NZ: return { x: 0, y: 0, z: -1 };
  }
}

export function faceAxis(f: FaceId): Axis {
  switch (f) {
    case FaceId.PX:
    case FaceId.NX: return 'x';
    case FaceId.PY:
    case FaceId.NY: return 'y';
    case FaceId.PZ:
    case FaceId.NZ: return 'z';
  }
}

export function faceSign(f: FaceId): 1 | -1 {
  switch (f) {
    case FaceId.PX:
    case FaceId.PY:
    case FaceId.PZ: return 1;
    case FaceId.NX:
    case FaceId.NY:
    case FaceId.NZ: return -1;
  }
}

export function perpendicularAxes(f: FaceId): [Axis, Axis] {
  switch (faceAxis(f)) {
    case 'x': return ['y', 'z'];
    case 'y': return ['x', 'z'];
    case 'z': return ['x', 'y'];
  }
}

export function axisUnit(a: Axis): Vec3Lit {
  switch (a) {
    case 'x': return { x: 1, y: 0, z: 0 };
    case 'y': return { x: 0, y: 1, z: 0 };
    case 'z': return { x: 0, y: 0, z: 1 };
  }
}
