import { type Camera, InstancedBufferGeometry, InstancedMesh, Mesh, type Scene, type WebGLRenderer } from "three";

/**
 * Prepares every shader now, by drawing the scene once with everything visible. Compiling is not enough:
 * the GPU only finishes preparing each shader on its first real draw, and without this the boss arrival
 * freezes.
 */
export function warmUp(renderer: WebGLRenderer, scene: Scene, camera: Camera): void {
  renderer.compile(scene, camera);
  const undo: (() => void)[] = [];
  scene.traverse((object) => {
    const { visible, frustumCulled } = object;
    object.visible = true;
    object.frustumCulled = false;
    undo.push(() => {
      object.visible = visible;
      object.frustumCulled = frustumCulled;
    });
    if (object instanceof InstancedMesh && object.count === 0) {
      object.count = 1;
      undo.push(() => {
        object.count = 0;
      });
    }
    const { geometry } = object instanceof Mesh ? object : { geometry: null };
    if (geometry instanceof InstancedBufferGeometry && geometry.instanceCount === 0) {
      geometry.instanceCount = 1;
      undo.push(() => {
        geometry.instanceCount = 0;
      });
    }
  });
  renderer.render(scene, camera);
  for (const restore of undo) restore();
}
