export type Axis = 'x' | 'y' | 'z';
export type SliceIndex = -1 | 0 | 1;
export type CubieId = string;

export interface Vec3Lit {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface Vec2Lit {
  readonly x: number;
  readonly y: number;
}

export function cubieIdOf(pos: Vec3Lit): CubieId {
  return `${pos.x},${pos.y},${pos.z}`;
}
