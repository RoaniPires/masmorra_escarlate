import { type BufferGeometry, InstancedBufferAttribute, InstancedMesh, type Material, Matrix4, Quaternion, type Scene, Vector3 } from "three";

const UP = new Vector3(0, 1, 0);

/** A single creature drawn with a creature shader, which receives its state in "aState". */
export function createFigure(scene: Scene, geometry: BufferGeometry, material: Material, shadow?: Material) {
  const state = new InstancedBufferAttribute(new Float32Array(4), 4);
  geometry.setAttribute("aState", state);
  const mesh = new InstancedMesh(geometry, material, 1);
  if (shadow) {
    mesh.customDepthMaterial = shadow;
    mesh.castShadow = mesh.receiveShadow = true;
  }
  mesh.frustumCulled = false;
  mesh.count = 0;
  scene.add(mesh);
  const matrix = new Matrix4(), spot = new Vector3(), rotation = new Quaternion(), size = new Vector3(1, 1, 1);

  return {
    draw(x: number, y: number, z: number, heading: number, values: [number, number, number, number]): void {
      mesh.count = 1;
      mesh.setMatrixAt(0, matrix.compose(spot.set(x, y, z), rotation.setFromAxisAngle(UP, heading), size));
      mesh.instanceMatrix.needsUpdate = true;
      state.set(values);
      state.needsUpdate = true;
    },
    hide(): void {
      mesh.count = 0;
    },
  };
}
