import type { CubeView } from '../../rendering/CubeView';

/** Toggles cube transparency so the user can see through to the back cubies. */
export class Transparency {
  private enabled = false;

  constructor(
    private readonly cubeView: CubeView,
    private readonly opacityWhenOn = 0.35,
  ) {}

  toggle(): void {
    this.enabled = !this.enabled;
    this.cubeView.setOpacity(this.enabled ? this.opacityWhenOn : 1.0);
  }
}
