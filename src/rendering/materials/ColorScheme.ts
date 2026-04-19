import { FaceId } from '../../domain/cube/Face';

export const FACE_COLORS: Record<FaceId, number> = {
  [FaceId.PX]: 0xb71c1c, // red
  [FaceId.NX]: 0xef6c00, // orange
  [FaceId.PY]: 0xf5f5f5, // white
  [FaceId.NY]: 0xfdd835, // yellow
  [FaceId.PZ]: 0x2e7d32, // green
  [FaceId.NZ]: 0x1565c0, // blue
};

export const INTERIOR_COLOR = 0x111111;
