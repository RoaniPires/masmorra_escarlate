import { BoxGeometry, ConeGeometry, DoubleSide, InstancedBufferAttribute, InstancedMesh, OctahedronGeometry, ShaderMaterial, type BufferGeometry, type Scene } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

/** Cut jewel: a long upright diamond, with its waist above the middle. */
export function jewelGeometry(): BufferGeometry {
  const g = new OctahedronGeometry(1, 0);
  g.deleteAttribute("uv");
  g.scale(0.42, 1, 0.42);
  g.computeVertexNormals();
  return g;
}
/** Small upright dagger: four-sided blade, guard and grip. */
export function smallDaggerGeometry(): BufferGeometry {
  const blade = new ConeGeometry(0.2, 1.25, 4).scale(1, 1, 0.45).translate(0, 0.45, 0);
  const guard = new BoxGeometry(0.62, 0.1, 0.14).translate(0, -0.2, 0);
  const grip = new BoxGeometry(0.11, 0.42, 0.11).translate(0, -0.44, 0);
  const g = mergeGeometries([blade, guard, grip].map((p) => {
    const n = p.toNonIndexed();
    n.deleteAttribute("uv");
    return n;
  }));
  g.computeVertexNormals();
  return g;
}

/** A batch of cut pieces: each face catches the light its own way, and the edge lights up. */
export function createBatch(scene: Scene, geometry: BufferGeometry, count: number) {
  const colors = [0, 1, 2].map(() => new InstancedBufferAttribute(new Float32Array(count * 3), 3));
  ["aShade", "aColor", "aLight"].forEach((n, i) => geometry.setAttribute(n, colors[i] as InstancedBufferAttribute));
  const material = new ShaderMaterial({
    vertexShader: `attribute vec3 aShade, aColor, aLight; varying vec3 vShade, vColor, vLight, vNormal, vView;
      void main() { vShade = aShade; vColor = aColor; vLight = aLight;
        vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.);
        vNormal = normalize(mat3(modelViewMatrix) * mat3(instanceMatrix) * normal); vView = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec3 vShade, vColor, vLight, vNormal, vView;
      void main() {
        vec3 n = normalize(vNormal); if (dot(n, vView) < 0.) n = -n;
        float l = dot(n, normalize(vec3(-.55, .75, .35))) * .5 + .5;
        float glint = pow(max(dot(reflect(-normalize(vec3(-.3, .8, .5)), n), vView), 0.), 10.);
        vec3 c = mix(vShade, vColor, smoothstep(.12, .5, l));
        c = mix(c, vLight, clamp(smoothstep(.55, .9, l) * .85 + glint, 0., 1.));
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }`,
    side: DoubleSide,
  });
  const mesh = new InstancedMesh(geometry, material, count);
  mesh.frustumCulled = false;
  mesh.count = 0;
  scene.add(mesh);
  return { mesh, colors };
}
