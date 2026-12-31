import { AdditiveBlending, BufferAttribute, BufferGeometry, Group, Mesh, NormalBlending, PlaneGeometry, Points, ShaderMaterial, type Vector3 } from "three";
import { ARENA_HALF_SIZE } from "../calculo/arena";
import type { Limpeza } from "./chao";

/*
 * O ar da arena. Na Tormenta: cinzas finas que caem, brasas que sobem piscando e uma névoa rubra rasteira,
 * em camadas, que escorre devagar pelo chão. Tudo vive numa caixa em volta do herói (as partículas
 * dão a volta quando saem dela) e some onde a onda de limpeza já passou; ali, flutua pólen dourado.
 */

/** A caixa em volta do herói onde há partículas: largura, altura e fundo, em casas. */
const CAIXA = { x: 44, y: 7, z: 36 };

const COMUM = `
uniform float uT, uDe, uPara; uniform vec3 uOnda, uFoco;
float limpoEm(vec2 xz) { return mix(uDe, uPara, 1. - smoothstep(uOnda.z - 1.5, uOnda.z, length(xz - uOnda.xy))); }
`;

function sementes(n: number) {
  const g = new BufferGeometry(), a = new Float32Array(n * 4);
  let s = 1;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < n * 4; i++) a[i] = r();
  g.setAttribute("position", new BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute("aSemente", new BufferAttribute(a, 4));
  return g;
}

function particulas(n: number, u: Limpeza & { uFoco: { value: Vector3 } }, brasa: boolean, polen = false) {
  const m = new ShaderMaterial({
    transparent: true, depthWrite: false, blending: brasa || polen ? AdditiveBlending : NormalBlending,
    uniforms: { uT: u.uT, uDe: u.uDe, uPara: u.uPara, uOnda: u.uOnda, uFoco: u.uFoco },
    vertexShader: COMUM + `
      attribute vec4 aSemente; varying float vForca; varying float vPisca;
      const vec3 CAIXA = vec3(${CAIXA.x.toFixed(1)}, ${CAIXA.y.toFixed(1)}, ${CAIXA.z.toFixed(1)});
      void main() {
        vec4 s = aSemente; float t = uT * (.6 + .8 * s.w);
        ${polen
          ? "vec3 anda = vec3(sin(t * .4 + s.x * 30.) * 1.5 + t * .2, sin(t * .6 + s.y * 9.) * .6, cos(t * .35 + s.z * 20.) * 1.5);"
          : brasa
          ? "vec3 anda = vec3(sin(t * 1.7 + s.x * 30.) * .6 + t * .3, t * (.7 + s.y), cos(t * 1.3 + s.z * 20.) * .6);"
          : "vec3 anda = vec3(sin(t * .7 + s.x * 30.) * 1.4 + t * .55, -t * (.25 + .3 * s.y), cos(t * .5 + s.z * 20.) * 1.2 + t * .15);"}
        // Cada partícula dá a volta na caixa em volta do herói, então nunca acaba.
        vec3 p = mod(s.xyz * CAIXA + anda - (uFoco - CAIXA * .5), CAIXA) + uFoco - CAIXA * .5;
        p.y = mod(s.y * CAIXA.y + anda.y, CAIXA.y);
        vec4 vista = modelViewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * vista;
        // Somem perto das bordas da caixa, para a volta não aparecer, e onde a arena já foi limpa.
        vec3 b = abs(p - uFoco - vec3(0., CAIXA.y * .5, 0.)) / (CAIXA * .5);
        vForca = (1. - smoothstep(.75, 1., max(b.x, b.z))) * smoothstep(0., .1, p.y / CAIXA.y) * (1. - smoothstep(.85, 1., p.y / CAIXA.y));
        vForca *= ${polen ? "limpoEm(p.xz) * smoothstep(3.5, 0., p.y)" : "(1. - limpoEm(p.xz))"} * step(max(abs(p.x), abs(p.z)), ${(ARENA_HALF_SIZE + 0.5).toFixed(1)});
        vPisca = .5 + .5 * sin(uT * (6. + s.w * 10.) + s.x * 50.);
        gl_PointSize = ${polen ? "(.4 + .6 * s.w) * (.7 + vPisca * .5)" : brasa ? "(.5 + .8 * s.w) * (.6 + vPisca * .6)" : "(.4 + .6 * s.w)"} * 140. / -vista.z;
      }`,
    fragmentShader: `
      varying float vForca; varying float vPisca;
      void main() {
        vec2 c = gl_PointCoord - .5; float d = length(c);
        if (d > .5 || vForca < .01) discard;
        ${polen
          ? "float a = smoothstep(.5, 0., d); gl_FragColor = vec4(vec3(1., .9, .55) * a * (.4 + .6 * vPisca) * vForca * .9, 1.);"
          : brasa
          ? "float a = smoothstep(.5, 0., d); gl_FragColor = vec4(mix(vec3(1., .25, .05), vec3(1., .75, .35), a) * a * (.5 + vPisca) * vForca * 1.4, 1.);"
          : "float a = smoothstep(.5, .1, d) * .45; gl_FragColor = vec4(vec3(.62, .55, .55), a * vForca);"}
      }`,
  });
  const pts = new Points(sementes(n), m);
  pts.frustumCulled = false;
  return pts;
}

/** Uma camada da névoa: ruído que escorre, mais denso perto do chão, preso ao herói. */
function nevoa(altura: number, forca: number, u: Limpeza & { uFoco: { value: Vector3 } }) {
  const m = new ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uT: u.uT, uDe: u.uDe, uPara: u.uPara, uOnda: u.uOnda, uFoco: u.uFoco },
    vertexShader: `
      uniform vec3 uFoco; varying vec3 vMundo;
      void main() {
        vec3 p = position + vec3(uFoco.x, ${altura.toFixed(2)}, uFoco.z);
        vMundo = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
      }`,
    fragmentShader: COMUM + `
      varying vec3 vMundo;
      float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
        return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      float fbm(vec2 p) { float v = 0., a = .5; for (int i = 0; i < 4; i++) { v += a * n(p); p = p * 2.03 + 7.1; a *= .5; } return v; }
      void main() {
        vec2 q = vMundo.xz * .12;
        float d = fbm(q + vec2(uT * .05, uT * .02) + ${(altura * 7).toFixed(2)}) * fbm(q * 1.7 - vec2(uT * .03, -uT * .04));
        d = smoothstep(.08, .4, d);
        // Some nas bordas da camada e onde a arena já foi limpa.
        vec2 b = abs(vMundo.xz - uFoco.xz) / vec2(30., 26.);
        d *= 1. - smoothstep(.6, 1., max(b.x, b.y));
        d *= 1. - limpoEm(vMundo.xz);
        // Abre uma clareira em volta do herói, onde a luta acontece.
        d *= smoothstep(4., 11., length(vMundo.xz - uFoco.xz));
        // Só dentro da arena.
        d *= step(max(abs(vMundo.x), abs(vMundo.z)), ${ARENA_HALF_SIZE.toFixed(1)});
        gl_FragColor = vec4(vec3(.42, .12, .14), d * ${forca.toFixed(2)});
      }`,
  });
  const mesh = new Mesh(new PlaneGeometry(60, 52).rotateX(-Math.PI / 2), m);
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  return mesh;
}

/** O ar inteiro. "foco" é a posição do herói, que a caixa de partículas e a névoa acompanham. */
export function criarAr(limpeza: Limpeza, foco: Vector3): Group {
  const u = { ...limpeza, uFoco: { value: foco } };
  const grupo = new Group();
  grupo.add(nevoa(0.08, 0.55, u), particulas(700, u, false), particulas(160, u, true), particulas(260, u, false, true));
  return grupo;
}
