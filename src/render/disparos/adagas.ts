import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { leveza, NIVEIS_DE_FORCA, sorte, type Disparo, type Particulas } from "./particulas";

/* ------------------------------------------------------------------ */
/* A Adaga Mental: o tiro da arcanista que pegou o card.               */
/* Uma adaga imaterial, de vidro violeta, que nasce de um olho arcano,  */
/* voa com ecos de si mesma e uma onda cerebral no rastro, e fica       */
/* fincada no alvo por um instante antes de se desfazer em ondas.       */
/* ------------------------------------------------------------------ */

const ALTURA = 0.85;
/** O meio da adaga, entre o pomo e a ponta: é em volta dele que ela gira. */
const MEIO = 0.07;
/** Da ponta ao meio da adaga. */
const PONTA = 0.24;
/** Giros por segundo no ar. */
const GIRO = 4.5;
/** Quantos ecos seguem a adaga, e a distância entre eles. */
const ECOS = 2;
const PASSO_ECO = 0.16;
/** Quanto tempo a adaga fica fincada no alvo. */
const FINCADA = 0.55;
/** As adagas da coroa são menores, para caber todas em volta da arcanista. */
const NA_COROA = 0.72;
/** Tamanho da adaga: maior que a estrela de antes, para se ler na câmera do jogo. */
const TAM = 1.6;

/** Cada carta de Golpe forte alonga a adaga e abre os ganchos; no máximo ela fica assim maior. */
const CRESCE = 0.45;
/** As peças crescem no shader: os ganchos saem de dentro da lâmina conforme a força, de 0 a 1. */
const FORMA_DA_FORCA = `
  attribute float aForca;
  vec3 comForca(vec3 p, float peca) {
    if (peca > 3.5) { vec3 raiz = vec3(clamp(p.x, -.02, .14), 0., 0.); return mix(raiz, p, smoothstep(.2, 1., aForca)); }
    if (peca < .5 && p.x > 0.) p.x *= 1. + .35 * aForca;
    return p;
  }`;

/** As peças da adaga, para o shader pintar cada uma. 0 lâmina, 1 guarda, 2 cabo, 3 pomo, 4 ganchos. */
function geometriaAdaga() {
  const peca = (g: T.BufferGeometry, n: number) => {
    const ng = g.index ? g.toNonIndexed() : g;
    ng.deleteAttribute("uv");
    ng.setAttribute("aPeca", new T.BufferAttribute(new Float32Array(ng.getAttribute("position").count).fill(n), 1));
    return ng;
  };
  // Lâmina curta e larga de adaga, em folha: larga junto da guarda, afinando até a ponta (em +x).
  const forma = new T.Shape([new T.Vector2(0, -0.06), new T.Vector2(0.09, -0.068), new T.Vector2(0.2, -0.045), new T.Vector2(0.31, 0), new T.Vector2(0.2, 0.045), new T.Vector2(0.09, 0.068), new T.Vector2(0, 0.06)]);
  const lamina = new T.ExtrudeGeometry(forma, { depth: 0.004, bevelEnabled: true, bevelThickness: 0.016, bevelSize: 0.01, bevelSegments: 1, curveSegments: 1 }).translate(0, 0, -0.002);
  // Guarda curta e curvada para a frente, cabo enrolado e um pomo em gema.
  const guarda = mergeGeometries([-1, 1].map((l) => new T.BoxGeometry(0.03, 0.06, 0.04).rotateZ(l * 0.5).translate(-0.006, l * 0.062, 0)).concat([new T.BoxGeometry(0.035, 0.08, 0.045).translate(-0.01, 0, 0)]));
  const cabo = new T.CylinderGeometry(0.022, 0.026, 0.12, 6).rotateZ(Math.PI / 2).translate(-0.09, 0, 0);
  const pomo = new T.OctahedronGeometry(0.036, 0).translate(-0.17, 0, 0);
  // Ganchos virados para trás, na guarda e no meio da lâmina: só aparecem com o Golpe forte.
  const gancho = (x: number, y: number, tam: number) => [-1, 1].map((l) => new T.ConeGeometry(0.026, tam, 4).toNonIndexed().rotateZ(l > 0 ? 0.85 : Math.PI - 0.85).translate(x - tam * 0.3, l * (y + tam * 0.3), 0));
  const ganchos = mergeGeometries([...gancho(0, 0.05, 0.27), ...gancho(0.15, 0.035, 0.19)]);
  // Centrada no meio do comprimento, para girar em torno de si mesma como uma faca arremessada.
  const g = mergeGeometries([peca(lamina, 0), peca(guarda, 1), peca(cabo, 2), peca(pomo, 3), peca(ganchos, 4)]).translate(-MEIO, 0, 0);
  g.computeVertexNormals();
  return g;
}

/** Vidro espectral: claro no miolo, violeta e rosa nas bordas, brilhando de lado (fresnel). */
function materialEspectral(relogio: { value: number }) {
  return new T.ShaderMaterial({
    // Sem força, soma luz como vidro; com o Golpe forte, o alfa sobe e a lâmina vira corpo escuro.
    transparent: true, depthWrite: false, side: T.DoubleSide,
    blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor,
    uniforms: { uT: relogio },
    vertexShader: `
      attribute float aPeca; attribute float aAlfa;
      ${FORMA_DA_FORCA}
      varying float vPeca; varying float vAlfa; varying float vForca; varying vec3 vN; varying vec3 vV; varying vec3 vLocal;
      void main() {
        vPeca = aPeca; vAlfa = aAlfa; vLocal = position; vForca = aForca;
        vec4 mv = modelViewMatrix * instanceMatrix * vec4(comForca(position, aPeca), 1.);
        vN = normalize(normalMatrix * mat3(instanceMatrix) * normal); vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform float uT;
      varying float vPeca; varying float vAlfa; varying float vForca; varying vec3 vN; varying vec3 vV; varying vec3 vLocal;
      void main() {
        float p = floor(vPeca + .5);
        float fres = pow(1. - abs(dot(normalize(vN), vV)), 2.);
        vec3 cor;
        if (p < .5) {
          // Lâmina: um veio branco no meio, que corre da base à ponta, e fio rosa.
          float meio = exp(-pow(vLocal.y / .012, 2.));
          float corre = .6 + .4 * sin(vLocal.x * 30. - uT * 25.);
          cor = mix(vec3(.55, .3, 1.), vec3(1., .45, .85), smoothstep(.02, .05, abs(vLocal.y))) * (.5 + fres * 1.6) + vec3(1.) * meio * corre;
        } else if (p > 3.5) cor = vec3(1., .3, .85) * (.7 + fres * 1.4);
        else if (p < 1.5) cor = vec3(.7, .45, 1.) * (.6 + fres);
        else if (p < 2.5) cor = vec3(.35, .2, .8) * (.5 + fres);
        else cor = vec3(1., .6, .95) * (1.2 + fres);
        // Com o Golpe forte, a lâmina escurece por dentro e o fio acende em magenta.
        float lado = vLocal.x + ${MEIO.toFixed(2)};
        float larga = lado < .09 ? .07 : lado < .2 ? mix(.07, .048, (lado - .09) / .11) : mix(.048, .004, (lado - .2) / .11);
        float fio = p < .5 ? smoothstep(.5, .72, abs(vLocal.y) / larga) : p > 3.5 ? .8 : .15;
        vec3 sombria = mix(vec3(.05, 0., .11), vec3(1., .12, .78), fio);
        cor = mix(cor, sombria, smoothstep(.1, 1., vForca));
        gl_FragColor = vec4(cor * vAlfa, smoothstep(.2, 1., vForca) * .92 * vAlfa);
      }`,
  });
}

/** O contorno escuro, para a adaga se ler sobre qualquer chão (mesmo jeito chibi do herói). */
function materialContorno() {
  const m = new T.MeshBasicMaterial({ color: "#1a0838", side: T.BackSide, transparent: true, opacity: 0.95, depthWrite: false });
  m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\nattribute float aPeca;${FORMA_DA_FORCA}`).replace("#include <begin_vertex>", "vec3 transformed = comForca(position, aPeca) + normal * (.014 + .012 * aForca);"); };
  m.customProgramCacheKey = () => "contorno-adaga";
  return m;
}

interface Voo { giro: number; lado: number; rastro: number; x: number; z: number; vx: number; vz: number; t: number; onda: number; forca: number }
interface Fincada { x: number; z: number; rumo: number; t: number; giro: number; pulso: number; forca: number }

export function criarAdagas(cena: T.Scene, brilho: Particulas) {
  const MAX = 96 * (ECOS + 1) + 64;
  const forma = geometriaAdaga();
  const alfa = new T.InstancedBufferAttribute(new Float32Array(MAX), 1);
  forma.setAttribute("aAlfa", alfa);
  const forcaDoCorpo = new T.InstancedBufferAttribute(new Float32Array(MAX), 1);
  forma.setAttribute("aForca", forcaDoCorpo);
  const formaDoContorno = forma.clone();
  const forcaDoContorno = new T.InstancedBufferAttribute(new Float32Array(128), 1);
  formaDoContorno.setAttribute("aForca", forcaDoContorno);
  formaDoContorno.deleteAttribute("aAlfa");
  const relogio = { value: 0 };
  const espectral = materialEspectral(relogio);
  const corpo = new T.InstancedMesh(forma, espectral, MAX);
  const contorno = new T.InstancedMesh(formaDoContorno, materialContorno(), 128);
  for (const m of [contorno, corpo]) { m.frustumCulled = false; m.count = 0; cena.add(m); }
  corpo.renderOrder = 4;

  // A onda que corre pelo chão no acerto: um anel deitado que se abre e some.
  const MAX_ONDAS = 24;
  const alfaOnda = new T.InstancedBufferAttribute(new Float32Array(MAX_ONDAS), 1);
  const formaOnda = new T.RingGeometry(0.85, 1, 48).rotateX(-Math.PI / 2);
  formaOnda.setAttribute("aAlfa", alfaOnda);
  const anel = new T.InstancedMesh(formaOnda, new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: "attribute float aAlfa; varying float vA; varying vec2 vUv; void main() { vA = aAlfa; vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }",
    fragmentShader: "varying float vA; varying vec2 vUv; void main() { gl_FragColor = vec4(mix(vec3(.55, .25, 1.), vec3(1., .55, .9), vUv.x) * vA, 1.); }",
  }), MAX_ONDAS);
  anel.frustumCulled = false; anel.count = 0; cena.add(anel);
  let ondas: { x: number; z: number; t: number }[] = [];

  const voando = new Map<object, Voo>();
  let fincadas: Fincada[] = [];
  const m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), pos = new T.Vector3(), esc = new T.Vector3();
  let t = 0;

  /** O lançamento: só um lampejo pequeno na frente da arcanista, para a adaga aparecer limpa. */
  function lancar(x: number, z: number, vx: number, vz: number) {
    const n = Math.hypot(vx, vz) || 1;
    brilho.soltar({ x: x + (vx / n) * 0.45, y: ALTURA + 0.1, z: z + (vz / n) * 0.45, vida: 0.1, tam: [0.6, 0.2], cor: ["#ffe6ff", "#a86bff"], alfa: [0.7, 0], forma: 1 });
  }

  /** Acertou: a adaga fica fincada e a mente do alvo racha: clarão, ondas, um olho que se abre e se fecha
   * sobre a cabeça, uma onda no chão e estilhaços de luz. */
  function acertar(v: Voo, leve: number) {
    const rumo = Math.atan2(v.vz, v.vx), n = Math.hypot(v.vx, v.vz) || 1;
    fincadas.push({ x: v.x - (v.vx / n) * (PONTA * TAM - 0.22), z: v.z - (v.vz / n) * (PONTA * TAM - 0.22), rumo, t: 0, giro: 0, pulso: 0, forca: v.forca });
    const { x, z } = v, y = ALTURA + 0.1;
    brilho.soltar({ x, y, z, vida: 0.14, tam: [2.4, 0.8], cor: ["#ffffff", "#ff8ae6"], alfa: [leve, 0] });
    brilho.soltar({ x, y, z, vida: 0.2, tam: [0.4, 2.2], cor: ["#ffffff", "#c06bff"], alfa: [leve, 0], forma: 1, giro: rumo });
    for (let k = 0; k < 4; k++) brilho.soltar({ x, y: y + 0.05, z, vida: 0.3 + k * 0.12, tam: [0.2 + k * 0.15, 1.8 + k * 0.6], cor: [k % 2 ? "#ff8ae6" : "#e0c4ff", "#5a2acc"], alfa: [(1 - k * 0.18) * leve, 0], forma: 2 });
    // O olho da mente, sobre a cabeça do alvo.
    brilho.soltar({ x, y: 2.1, z, vida: 0.5, tam: [0.4, 1.1], cor: ["#ffd6ff", "#8a4cff"], alfa: [leve, 0], forma: 2 });
    brilho.soltar({ x, y: 2.1, z, vida: 0.45, tam: [0.9, 0.2], cor: ["#ffffff", "#ff8ae6"], alfa: [leve, 0], forma: 1, vgiro: 6 });
    // Estilhaços que voam para trás e para os lados, e fragmentos que sobem devagar.
    for (let i = 0; i < 16 * leve; i++) {
      const a = rumo + Math.PI + sorte(-1.6, 1.6), s = sorte(2.5, 6);
      brilho.soltar({ x, y, z, vx: Math.cos(a) * s, vy: sorte(0.5, 3), vz: Math.sin(a) * s, gravidade: -6, vida: sorte(0.3, 0.6), tam: [sorte(0.18, 0.3), 0.03], cor: ["#ffffff", i % 3 ? "#a86bff" : "#ff8ae6"], alfa: [leve, 0], forma: 1, vgiro: sorte(-10, 10) });
    }
    for (let i = 0; i < 8 * leve; i++) brilho.soltar({ x: x + sorte(-0.3, 0.3), y: y + sorte(-0.2, 0.3), z: z + sorte(-0.3, 0.3), vx: sorte(-0.4, 0.4), vy: sorte(0.8, 1.8), vz: sorte(-0.4, 0.4), vida: sorte(0.5, 0.8), tam: [0.22, 0.04], cor: ["#f0d8ff", "#6a2cff"], alfa: [0.9, 0] });
    if (leve === 1 || ondas.length < 4) ondas.push({ x, z, t: 0 });
  }

  return (lista: Disparo[], dt: number, calado = false) => {
    t += dt; relogio.value = t;
    const sumidos = new Set(voando.keys());
    const leve = leveza(lista.length);
    let i = 0, c = 0;
    const desenhar = (x: number, y: number, z: number, rumo: number, giro: number, inclina: number, tam: number, a: number, comContorno: boolean, forca: number) => {
      m4.compose(pos.set(x, y, z), q.setFromEuler(e.set(giro, -rumo, inclina, "YZX")), esc.setScalar(tam * (1 + CRESCE * forca)));
      if (i < MAX) { corpo.setMatrixAt(i, m4); alfa.setX(i, a); forcaDoCorpo.setX(i, forca); i++; }
      if (comContorno && c < 128) { contorno.setMatrixAt(c, m4); forcaDoContorno.setX(c, forca); c++; }
    };

    for (const d of lista) {
      sumidos.delete(d.id);
      let v = voando.get(d.id);
      if (!v) { v = { giro: sorte(0, 6), lado: 1, rastro: 0, x: d.x, z: d.z, vx: d.vx, vz: d.vz, t: 0, onda: sorte(0, 6), forca: d.forca / NIVEIS_DE_FORCA }; voando.set(d.id, v); if (!calado) lancar(d.x, d.z, d.vx, d.vz); }
      v.x = d.x; v.z = d.z; v.vx = d.vx; v.vz = d.vz; v.t += dt; v.giro += dt * GIRO * Math.PI * 2 * v.lado;
      const rumo = Math.atan2(d.vz, d.vx), n = Math.hypot(d.vx, d.vz) || 1, ux = d.vx / n, uz = d.vz / n;
      // Nasce crescendo: nos primeiros 0,08 s a lâmina se forma.
      const forma1 = Math.min(1, v.t / 0.08);
      if (d.coroa) v.giro = 0;
      const y = ALTURA + 0.1 + Math.sin(t * 9 + v.onda) * 0.03;
      // Gira de pé, de ponta a cabo, como uma faca arremessada; os ecos são as posições de um instante atrás.
      desenhar(d.x, y, d.z, rumo, 0, -v.giro, TAM * forma1 * (d.coroa ? NA_COROA : 1), 1, true, v.forca);
      for (let k = 1; k <= ECOS && !d.coroa; k++) {
        const atras = PASSO_ECO * k * Math.min(1, v.t / (0.03 * k + 0.02));
        desenhar(d.x - ux * atras, y, d.z - uz * atras, rumo, 0, -(v.giro - k * 0.6), TAM * (1 - k * 0.1) * forma1, (0.28 / k) * leve, false, v.forca);
      }
      // Só um halo fraco e um rastro discreto, para a adaga aparecer.
      brilho.fixa({ x: d.x, y, z: d.z, vida: 1, tam: [0.9, 0.9], cor: [v.forca > 0.6 ? "#c01cff" : "#7a3cff", "#7a3cff"], alfa: [(0.22 - v.forca * 0.1) * leve, 0.22] });
      v.rastro -= dt;
      if (v.rastro < 0) {
        v.rastro = 0.03 / leve;
        brilho.soltar({ x: d.x - ux * 0.2, y, z: d.z - uz * 0.2, vida: 0.18, tam: [0.12, 0.03], cor: ["#e8c8ff", "#6a2cff"], alfa: [0.6, 0] });
      }
    }
    for (const id of sumidos) { const v = voando.get(id); if (v && !calado) acertar(v, leve); voando.delete(id); }

    // As fincadas: presas no alvo, levemente inclinadas, tremem e se desfazem.
    fincadas = fincadas.filter((f) => (f.t += dt) < FINCADA);
    for (const f of fincadas) {
      const k = f.t / FINCADA, treme = Math.sin(f.t * 70) * 0.04 * (1 - k);
      desenhar(f.x, ALTURA + 0.05, f.z, f.rumo + treme, 0, -0.3, TAM * (1 - k * 0.35), (1 - k) ** 1.5, k < 0.5, f.forca);
      f.pulso -= dt;
      if (f.pulso < 0) { f.pulso = 0.12; brilho.soltar({ x: f.x, y: ALTURA + 0.15, z: f.z, vida: 0.25, tam: [0.3, 1.1], cor: ["#ff8ae6", "#5a2acc"], alfa: [0.7 * (1 - k), 0], forma: 2 }); }
      if (Math.random() < 0.7) brilho.soltar({ x: f.x + sorte(-0.15, 0.15), y: ALTURA + sorte(0, 0.3), z: f.z + sorte(-0.15, 0.15), vy: sorte(0.6, 1.4), vida: 0.35, tam: [0.12, 0.02], cor: ["#e8c8ff", "#7a3cff"], alfa: [0.9, 0], forma: 1 });
    }
    ondas = ondas.filter((o) => (o.t += dt) < 0.5);
    ondas.forEach((o, j) => {
      const k = o.t / 0.5;
      anel.setMatrixAt(j, m4.compose(pos.set(o.x, 0.04, o.z), q.identity(), esc.set(0.4 + k * 2.6, 1, 0.4 + k * 2.6)));
      alfaOnda.setX(j, (1 - k) ** 2 * 1.2);
    });
    anel.count = Math.min(ondas.length, MAX_ONDAS); anel.instanceMatrix.needsUpdate = alfaOnda.needsUpdate = true;
    corpo.count = i; contorno.count = c;
    corpo.instanceMatrix.needsUpdate = contorno.instanceMatrix.needsUpdate = alfa.needsUpdate = forcaDoCorpo.needsUpdate = forcaDoContorno.needsUpdate = true;
  };
}
