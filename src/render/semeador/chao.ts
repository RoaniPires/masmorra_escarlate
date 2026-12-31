import * as T from "three";
import { relief, noise } from "../noise";

/* A bolota no ar, o aviso no chão de onde ela vai cair e a poça que ela deixa. */

const C = (h: string) => new T.Color(h);

export function criarBolota() {
  const g = new T.IcosahedronGeometry(0.2, 3);
  const pos = g.getAttribute("position"), p = new T.Vector3(), cores = new Float32Array(pos.count * 3), c = new T.Color();
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    const k = 1 + relief(p.x * 9, p.y * 9, p.z * 9, 3) * 0.35;
    pos.setXYZ(i, p.x * k, p.y * k, p.z * k);
    const racha = (1 - Math.abs(noise(p.x * 14, p.y * 14, p.z * 14))) ** 10;
    c.lerpColors(C("#1a0306"), C("#ff4a1e"), racha).toArray(cores, i * 3);
  }
  g.setAttribute("color", new T.BufferAttribute(cores, 3));
  g.computeVertexNormals();
  return new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, emissive: "#ff2a10", emissiveIntensity: 0.6 }));
}

/** O círculo que avisa onde a bolota vai cair: um anel que vai se fechando. */
export function criarAviso(raio: number) {
  const progresso = { value: 0 };
  const m = new T.ShaderMaterial({
    uniforms: { uP: progresso, uTime: { value: 0 } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: `uniform float uP, uTime; varying vec2 vUv;
      void main(){
        float d = length(vUv - .5) * 2.;
        float borda = smoothstep(.9, .95, d) * (1. - smoothstep(.97, 1., d));
        float fecha = 1. - uP, anel = exp(-pow((d - fecha) / .04, 2.)) * step(.02, fecha);
        float dentro = (1. - smoothstep(.9, .97, d)) * (.10 + .15 * uP + .08 * sin(uTime * 18.) * uP);
        float a = borda * .9 + anel * .8 + dentro;
        gl_FragColor = vec4(vec3(1., .12, .05) * a, a);
        #include <colorspace_fragment>
      }`,
  });
  const g = new T.PlaneGeometry(raio * 2, raio * 2); g.rotateX(-Math.PI / 2);
  const malha = new T.Mesh(g, m); malha.renderOrder = 2;
  return { malha, progresso, relogio: m.uniforms["uTime"] as { value: number } };
}

/** A poça de matéria vermelha: borda irregular, borbulha, veias acesas, e some aos poucos. */
export function criarPoca(raio: number) {
  const vida = { value: 0 }, tempo = { value: 0 };
  const m = new T.ShaderMaterial({
    uniforms: { uV: vida, uTime: tempo }, transparent: true, depthWrite: false,
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: `uniform float uV, uTime; varying vec2 vUv;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
      void main(){
        vec2 q = (vUv - .5) * 2.; float d = length(q), a = atan(q.y, q.x);
        // Espalha rápido ao cair e encolhe no fim.
        float tam = smoothstep(0., .08, uV) * (1. - smoothstep(.75, 1., uV) * .9);
        float borda = .78 + .14 * n(vec2(a * 2.5, uTime * .3)) + .08 * sin(a * 7. + uTime);
        float dentro = 1. - smoothstep(borda * tam - .05, borda * tam, d);
        float veias = pow(1. - abs(n(q * 4. + vec2(uTime * .2, -uTime * .15)) * 2. - 1.), 10.);
        float bolha = smoothstep(.75, .95, n(q * 7. + uTime * .7));
        vec3 cor = mix(vec3(.12, .005, .01), vec3(.45, .02, .03), n(q * 3. - uTime * .1));
        cor += vec3(1., .18, .05) * (veias * .9 + bolha * .6) * (.7 + .3 * sin(uTime * 4.));
        cor += vec3(.9, .1, .03) * smoothstep(borda * tam - .12, borda * tam, d) * dentro * .8;
        gl_FragColor = vec4(cor, dentro * .92);
        #include <colorspace_fragment>
      }`,
  });
  const g = new T.PlaneGeometry(raio * 2, raio * 2); g.rotateX(-Math.PI / 2);
  const malha = new T.Mesh(g, m); malha.renderOrder = 1; malha.position.y = 0.02;
  return { malha, vida, tempo };
}
