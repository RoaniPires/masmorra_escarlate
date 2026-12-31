import * as T from "three";

/*
 * A nuvem da Tormenta que a água-viva solta: tufos de fumaça rubra, baixos e ralos, que
 * rolam devagar em volta dela. Os tufos se juntam mais na borda, que mostra até onde o
 * veneno alcança. De tempos em tempos ela estoura e se espalha de novo. Relâmpagos finos
 * estalam lá dentro.
 */

const TUFOS = 28;

const VERT = `
attribute vec2 aTufo; varying vec2 vUv; varying vec2 vTufo;
void main() {
  vUv = uv; vTufo = aTufo;
  vec4 c = modelViewMatrix * instanceMatrix * vec4(0., 0., 0., 1.);
  c.xy += position.xy * length(instanceMatrix[0].xyz);
  gl_Position = projectionMatrix * c;
}`;

const FRAG = `
uniform float uTime; varying vec2 vUv; varying vec2 vTufo;
float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 4; i++) { s += a * n(p); p = p * 2.03 + 1.7; a *= .5; } return s; }
void main() {
  vec2 p = vUv * 2. - 1.; float semente = vTufo.y * 37.;
  // Um tufo de fumaça: redondo por dentro, com a borda em couve-flor que se mexe devagar.
  float d = fbm(p * 2.2 + semente + vec2(uTime * .12, -uTime * .08));
  float r = length(p) + (d - .5) * .7;
  float tufo = 1. - smoothstep(.35, 1., r);
  if (tufo <= .01) discard;
  // Mais clara em cima (luz do céu) e escura embaixo.
  vec3 cor = mix(vec3(.16, .01, .04), vec3(.55, .07, .12), clamp(.5 + p.y * .6 + (d - .5), 0., 1.));
  gl_FragColor = vec4(cor, tufo * vTufo.x);
}`;

interface Tufo { a: number; r: number; y: number; tam: number; fase: number; giro: number }
interface Nuvem { tufos: Tufo[]; raios: T.LineSegments; idade: number; proximo: number; estalo: number }

const sorte = (a: number, b: number) => a + Math.random() * (b - a);

export function criarNuvens(cena: T.Scene, quantas: number, relogio: { value: number }) {
  const total = quantas * TUFOS, dados = new T.InstancedBufferAttribute(new Float32Array(total * 2), 2);
  const g = new T.PlaneGeometry(1, 1); g.setAttribute("aTufo", dados);
  const malha = new T.InstancedMesh(g, new T.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, uniforms: { uTime: relogio } }), total);
  malha.frustumCulled = false; malha.renderOrder = 2; malha.count = 0; cena.add(malha);

  const nuvens: Nuvem[] = [];
  for (let i = 0; i < quantas; i++) {
    // Mais tufos perto da borda, para o alcance ficar legível.
    const tufos = Array.from({ length: TUFOS }, (_x, k) => ({
      a: sorte(0, 6.28), r: k < 16 ? sorte(0.75, 0.92) : sorte(0.15, 0.65), y: sorte(0.15, 0.4),
      tam: sorte(0.75, 1.05), fase: sorte(0, 6.28), giro: sorte(0.05, 0.15) * (Math.random() < 0.5 ? -1 : 1),
    }));
    const lg = new T.BufferGeometry(); lg.setAttribute("position", new T.BufferAttribute(new Float32Array(2 * 5 * 2 * 3), 3));
    const raios = new T.LineSegments(lg, new T.LineBasicMaterial({ color: "#ff4a5a", transparent: true, blending: T.AdditiveBlending, depthWrite: false }));
    raios.visible = false; raios.renderOrder = 3; cena.add(raios);
    nuvens.push({ tufos, raios, idade: 1, proximo: sorte(0, 1.5), estalo: 0 });
  }

  /** Relâmpagos curtos e finos, dentro da fumaça. */
  function relampejar(n: Nuvem, alcance: number) {
    const pos = n.raios.geometry.getAttribute("position") as T.BufferAttribute;
    let k = 0;
    for (let b = 0; b < 2; b++) {
      const vivo = Math.random() < 0.6;
      let a = sorte(0, 6.28), r = sorte(0.2, 0.8) * alcance, y = sorte(0.15, 0.45);
      let x = Math.cos(a) * r, z = Math.sin(a) * r;
      for (let s = 0; s < 5; s++) {
        a += sorte(-0.35, 0.35) / Math.max(0.3, r); r = Math.min(alcance * 0.9, Math.max(0.1, r + sorte(-0.1, 0.1)));
        const nx = Math.cos(a) * r, nz = Math.sin(a) * r, ny = Math.max(0.05, y + sorte(-0.07, 0.07));
        pos.setXYZ(k++, vivo ? x : 0, vivo ? y : -9, vivo ? z : 0); pos.setXYZ(k++, vivo ? nx : 0, vivo ? ny : -9, vivo ? nz : 0);
        x = nx; z = nz; y = ny;
      }
    }
    pos.needsUpdate = true; n.raios.geometry.computeBoundingSphere();
  }

  const m4 = new T.Matrix4(), q = new T.Quaternion(), v = new T.Vector3(), s = new T.Vector3();
  let usados = 0;
  return {
    comecar() { usados = 0; },
    /** Desenha a nuvem i em volta da água-viva; `forca` 0 apaga. Devolve true no quadro em que ela estoura. */
    desenhar(i: number, x: number, z: number, alcance: number, forca: number, dt: number) {
      const n = nuvens[i]; if (!n) return false;
      n.idade = Math.min(1, n.idade + dt / 4.2); n.proximo -= dt;
      let estourou = false;
      if (n.proximo <= 0) { n.idade = 0; n.proximo = 4.2; estourou = true; }
      const t = relogio.value, abre = 0.35 + 0.65 * Math.min(1, n.idade / 0.15) ** 0.5;
      // Mais densa logo depois do estouro; depois rala, sem sumir.
      const densa = 0.3 + 0.18 * (1 - Math.min(1, n.idade / 0.5));
      for (const tf of n.tufos) {
        tf.a += tf.giro * dt;
        const r = tf.r * alcance * abre;
        v.set(x + Math.cos(tf.a) * r, tf.y * (0.6 + 0.4 * alcance / 2.2) + 0.04 * Math.sin(t * 0.8 + tf.fase), z + Math.sin(tf.a) * r);
        s.setScalar(tf.tam * alcance * 0.62 * (0.9 + 0.1 * Math.sin(t * 0.6 + tf.fase)) * (0.5 + 0.5 * abre));
        malha.setMatrixAt(usados, m4.compose(v, q, s));
        dados.setXY(usados, densa * forca, tf.fase / 6.28);
        usados++;
      }
      n.estalo -= dt;
      if (n.estalo <= 0) { n.estalo = sorte(0.07, 0.18); relampejar(n, alcance); n.raios.visible = forca > 0.3 && Math.random() < (n.idade < 0.25 ? 0.8 : 0.2); }
      (n.raios.material as T.LineBasicMaterial).opacity = 0.45 * forca * sorte(0.5, 1);
      n.raios.position.set(x, 0, z);
      return estourou;
    },
    terminar() { malha.count = usados; malha.instanceMatrix.needsUpdate = true; dados.needsUpdate = true; },
    apagarDe(i: number) { const n = nuvens[i]; if (n) n.raios.visible = false; },
  };
}
