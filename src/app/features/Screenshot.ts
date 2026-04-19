import type * as THREE from 'three';

/** Renders the current frame and triggers a browser download with a timestamped name. */
export class Screenshot {
  constructor(
    private readonly renderer: THREE.WebGLRenderer,
    private readonly scene: THREE.Scene,
    private readonly camera: THREE.Camera,
  ) {}

  save(): void {
    // Re-render in the same tick so the framebuffer is guaranteed to be current.
    this.renderer.render(this.scene, this.camera);
    const dataUrl = this.renderer.domElement.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `rubik_${timestamp()}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }
}

function timestamp(): string {
  const d = new Date();
  const pad = (n: number): string => String(n).padStart(2, '0');
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
}
