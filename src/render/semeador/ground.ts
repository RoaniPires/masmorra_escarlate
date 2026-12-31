import * as T from "three";
import { relief, noise } from "../noise";

/* The blob in the air, the warning on the floor where it will fall and the puddle it leaves. */

const hex = (h: string) => new T.Color(h);

export function createBlob() {
  const g = new T.IcosahedronGeometry(0.2, 3);
  const pos = g.getAttribute("position"), p = new T.Vector3(), colors = new Float32Array(pos.count * 3), c = new T.Color();
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    const k = 1 + relief(p.x * 9, p.y * 9, p.z * 9, 3) * 0.35;
    pos.setXYZ(i, p.x * k, p.y * k, p.z * k);
    const crack = (1 - Math.abs(noise(p.x * 14, p.y * 14, p.z * 14))) ** 10;
    c.lerpColors(hex("#1a0306"), hex("#ff4a1e"), crack).toArray(colors, i * 3);
  }
  g.setAttribute("color", new T.BufferAttribute(colors, 3));
  g.computeVertexNormals();
  return new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, emissive: "#ff2a10", emissiveIntensity: 0.6 }));
}

/** The circle that warns where the blob will fall: a closing ring. */
export function createWarning(radius: number) {
  const progress = { value: 0 };
  const m = new T.ShaderMaterial({
    uniforms: { uProgress: progress, uTime: { value: 0 } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: `uniform float uProgress, uTime; varying vec2 vUv;
      void main(){
        float d = length(vUv - .5) * 2.;
        float edge = smoothstep(.9, .95, d) * (1. - smoothstep(.97, 1., d));
        float closing = 1. - uProgress, ring = exp(-pow((d - closing) / .04, 2.)) * step(.02, closing);
        float inside = (1. - smoothstep(.9, .97, d)) * (.10 + .15 * uProgress + .08 * sin(uTime * 18.) * uProgress);
        float a = edge * .9 + ring * .8 + inside;
        gl_FragColor = vec4(vec3(1., .12, .05) * a, a);
        #include <colorspace_fragment>
      }`,
  });
  const g = new T.PlaneGeometry(radius * 2, radius * 2); g.rotateX(-Math.PI / 2);
  const mesh = new T.Mesh(g, m); mesh.renderOrder = 2;
  return { mesh, progress, clock: m.uniforms["uTime"] as { value: number } };
}

/** The puddle of red matter: uneven edge, bubbles, glowing veins, and it fades little by little. */
export function createPuddle(radius: number) {
  const life = { value: 0 }, time = { value: 0 };
  const m = new T.ShaderMaterial({
    uniforms: { uLife: life, uTime: time }, transparent: true, depthWrite: false,
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: `uniform float uLife, uTime; varying vec2 vUv;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
      void main(){
        vec2 q = (vUv - .5) * 2.; float d = length(q), a = atan(q.y, q.x);
        // Spreads fast when it falls and shrinks at the end.
        float size = smoothstep(0., .08, uLife) * (1. - smoothstep(.75, 1., uLife) * .9);
        float edge = .78 + .14 * noise(vec2(a * 2.5, uTime * .3)) + .08 * sin(a * 7. + uTime);
        float inside = 1. - smoothstep(edge * size - .05, edge * size, d);
        float veins = pow(1. - abs(noise(q * 4. + vec2(uTime * .2, -uTime * .15)) * 2. - 1.), 10.);
        float bubble = smoothstep(.75, .95, noise(q * 7. + uTime * .7));
        vec3 color = mix(vec3(.12, .005, .01), vec3(.45, .02, .03), noise(q * 3. - uTime * .1));
        color += vec3(1., .18, .05) * (veins * .9 + bubble * .6) * (.7 + .3 * sin(uTime * 4.));
        color += vec3(.9, .1, .03) * smoothstep(edge * size - .12, edge * size, d) * inside * .8;
        gl_FragColor = vec4(color, inside * .92);
        #include <colorspace_fragment>
      }`,
  });
  const g = new T.PlaneGeometry(radius * 2, radius * 2); g.rotateX(-Math.PI / 2);
  const mesh = new T.Mesh(g, m); mesh.renderOrder = 1; mesh.position.y = 0.02;
  return { mesh, life, time };
}
