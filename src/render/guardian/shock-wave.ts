import { AdditiveBlending, Mesh, MeshBasicMaterial, RingGeometry, type Scene } from "three";

export type ShockWave = ReturnType<typeof createShockWave>;

/** Red ring that opens along the floor when the Guardian spits, roars or bursts. */
export function createShockWave(scene: Scene) {
  const material = new MeshBasicMaterial({ color: "#ff3a2a", transparent: true, blending: AdditiveBlending, depthWrite: false });
  const mesh = new Mesh(new RingGeometry(0.82, 1, 56).rotateX(-Math.PI / 2), material);
  mesh.visible = false;
  scene.add(mesh);
  let t = 1;
  return {
    release(x: number, z: number): void {
      t = 0;
      mesh.position.set(x, 0.06, z);
    },
    draw(dt: number): void {
      t = Math.min(1, t + dt * 2);
      mesh.visible = t < 1;
      mesh.scale.setScalar(1 + (1 - (1 - t) ** 2) * 6);
      material.opacity = (1 - t) * 0.8;
    },
  };
}
