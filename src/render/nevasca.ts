import {
  CanvasTexture, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, NormalBlending, PlaneGeometry, ShaderMaterial,
  type Scene,
} from "three";
import { PULSO } from "../calculo/pulso";
import type { MundoLeitura } from "../mundo/mundo";
import type { Particulas } from "./disparos/particulas";
import { haNevasca } from "./gelo-shader";

const sorte = (a: number, b: number): number => a + Math.random() * (b - a);

const RUIDO = `
  float h1(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + vec2(1, 1)), f.x), f.y); }
  float fbm(vec2 p) { float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a * vn(p); p *= 2.03; a *= .5; } return s; }`;

/** Quantos tufos fazem a nuvem e quantos flocos voam de uma vez. */
const TUFOS = 190;
const FLOCOS = 900;

interface Tufo { a: number; r: number; y: number; w: number; tam: number; alfa: number; giro: number; vg: number; alto: number }
interface Floco { x: number; y: number; z: number; vx: number; vy: number; vz: number; g: number; vida: number; idade: number; tam: number; giro: number; vg: number }
interface Solto { x: number; y: number; z: number; vx?: number; vy?: number; vz?: number; gravidade?: number; vida: number; tam: number }

/**
 * A nevasca do Pulso Glacial em volta da arcanista: uma nuvem transparente de neve que gira, flocos
 * levados pelo vento e geada no chão. Cada rajada acelera o giro e solta neve; quem descongela
 * solta flocos.
 */
export function criarNevasca(cena: Scene, brilho: Particulas, fumaca: Particulas): (mundo: MundoLeitura, dt: number) => void {
  const quadrado = new PlaneGeometry(1, 1);
  const instancias = (n: number, atributos: Record<string, InstancedBufferAttribute>): InstancedBufferGeometry => {
    const g = new InstancedBufferGeometry();
    g.index = quadrado.index;
    g.setAttribute("position", quadrado.getAttribute("position"));
    g.setAttribute("uv", quadrado.getAttribute("uv"));
    for (const [nome, a] of Object.entries(atributos)) g.setAttribute(nome, a);
    g.instanceCount = n;
    return g;
  };

  // A nuvem: tufos macios, esticados no sentido do vento para o giro aparecer.
  const tCentro = new InstancedBufferAttribute(new Float32Array(TUFOS * 3), 3);
  const tRumo = new InstancedBufferAttribute(new Float32Array(TUFOS * 3), 3);
  const tInfo = new InstancedBufferAttribute(new Float32Array(TUFOS * 4), 4);
  const tufoGeo = instancias(TUFOS, { aCentro: tCentro, aRumo: tRumo, aInfo: tInfo });
  const uForca = { value: 0 };
  const tufoMat = new ShaderMaterial({
    transparent: true, depthWrite: false, blending: NormalBlending,
    uniforms: { uTex: { value: texturaDeNuvem() }, uForca },
    vertexShader: `attribute vec3 aCentro, aRumo; attribute vec4 aInfo; varying vec2 vUv; varying vec2 vI;
      void main() { vUv = uv; vI = aInfo.yw; vec4 mv = modelViewMatrix * vec4(aCentro, 1.);
        vec2 d = (modelViewMatrix * vec4(aCentro + aRumo, 1.)).xy - mv.xy; d = length(d) > 0. ? normalize(d) : vec2(1., 0.);
        vec2 n = vec2(-d.y, d.x);
        mv.xy += (d * position.x * 1.9 + n * position.y * .8) * aInfo.x; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform sampler2D uTex; uniform float uForca; varying vec2 vUv; varying vec2 vI;
      void main() { float d = texture2D(uTex, vUv).a;
        // luz de cima: o alto do tufo é branco, a base puxa para um azul frio
        float luz = smoothstep(.0, .9, vUv.y) * .6 + vI.y * .4;
        vec3 cor = mix(vec3(.46, .58, .72), vec3(1.), luz);
        cor = mix(cor, vec3(.75, .95, 1.), uForca * .35);
        gl_FragColor = vec4(cor, smoothstep(.05, .6, d) * vI.x); }`,
  });
  const tufos = new Mesh(tufoGeo, tufoMat);
  tufos.frustumCulled = false;
  tufos.renderOrder = 3;
  const listaTufo: Tufo[] = Array.from({ length: TUFOS }, () => ({
    a: Math.random() * 6.28, r: Math.sqrt(Math.random()) * 0.95 + 0.12, y: sorte(0.1, 1.9), w: sorte(0.9, 1.5),
    tam: sorte(0.8, 1.7), alfa: sorte(0.35, 0.7), giro: Math.random() * 6, vg: sorte(-0.8, 0.8), alto: Math.random(),
  }));

  // Geada no chão, com a borda irregular: sem anel marcado.
  const chaoMat = new ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uR: { value: PULSO.raio } },
    vertexShader: `varying vec2 vP; void main() { vP = position.xy * 7.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: RUIDO + `varying vec2 vP; uniform float uR;
      void main() {
        float r = length(vP) / uR;
        float n = fbm(vP * .9 + 5.), m = fbm(vP * 3.1);
        float borda = 1. - smoothstep(.72, 1.05, r + (n - .5) * .5);
        float neve = smoothstep(.35, .7, fbm(vP * 1.6 + 2.)) * .6 + .25;
        float cristal = smoothstep(.62, .8, m) * .25;
        vec3 cor = mix(vec3(.70, .82, .90), vec3(.97, .99, 1.), neve + cristal);
        gl_FragColor = vec4(cor, borda * (.35 + neve * .5) * .25);
      }`,
  });
  const chao = new Mesh(new PlaneGeometry(14, 14), chaoMat);
  chao.rotation.x = -Math.PI / 2;
  chao.renderOrder = 1;

  // Flocos de seis braços, finos e pequenos, que giram levados pelo vento.
  const fPos = new InstancedBufferAttribute(new Float32Array(FLOCOS * 3), 3);
  const fInfo = new InstancedBufferAttribute(new Float32Array(FLOCOS * 3), 3);
  const flocoGeo = instancias(0, { aPos: fPos, aInfo: fInfo });
  const flocoMat = new ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: `attribute vec3 aPos, aInfo; varying vec2 vUv; varying float vA;
      void main() { vUv = uv; vA = aInfo.y;
        vec4 mv = modelViewMatrix * vec4(aPos, 1.);
        float c = cos(aInfo.z), s = sin(aInfo.z); mv.xy += mat2(c, s, -s, c) * position.xy * aInfo.x;
        gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec2 vUv; varying float vA;
      float segm(vec2 p, vec2 a, vec2 b) { vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0., 1.); return length(pa - ba * h); }
      void main() { vec2 q = (vUv - .5) * 2.; float r = length(q);
        float ang = atan(q.y, q.x), setor = 1.0471976;
        float aa = mod(ang + setor * .5, setor) - setor * .5;
        vec2 p = vec2(cos(aa), abs(sin(aa))) * r;
        float d = segm(p, vec2(0.), vec2(.85, 0.)) - .035;
        d = min(d, segm(p, vec2(.45, 0.), vec2(.62, .14)) - .025);
        d = min(d, r - .08);
        float corpo = smoothstep(.02, -.02, d), halo = exp(-max(d, 0.) * 14.) * .15;
        float a = clamp(corpo * .95 + halo, 0., 1.) * vA;
        if (a < .01) discard;
        vec3 cor = mix(vec3(.55, .85, 1.), vec3(1.), corpo * (1. - r * .45));
        gl_FragColor = vec4(cor, a); }`,
  });
  const flocos = new Mesh(flocoGeo, flocoMat);
  flocos.frustumCulled = false;
  flocos.renderOrder = 5;
  const lista: Floco[] = [];
  const soltar = (f: Solto): void => {
    if (lista.length >= FLOCOS) return;
    lista.push({
      x: f.x, y: f.y, z: f.z, vx: f.vx ?? 0, vy: f.vy ?? 0, vz: f.vz ?? 0, g: f.gravidade ?? 0,
      vida: f.vida, idade: 0, tam: f.tam * 2.4, giro: Math.random() * 6, vg: sorte(-3, 3),
    });
  };
  const moverFlocos = (dt: number): void => {
    for (let i = lista.length - 1; i >= 0; i--) {
      const f = lista[i];
      if (!f) continue;
      f.idade += dt;
      if (f.idade >= f.vida) lista.splice(i, 1);
    }
    let k = 0;
    for (const f of lista) {
      f.vy += f.g * dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.z += f.vz * dt;
      f.giro += f.vg * dt;
      const u = f.idade / f.vida;
      fPos.setXYZ(k, f.x, f.y, f.z);
      fInfo.setXYZ(k, f.tam, Math.min(1, u * 6) * (1 - u * u), f.giro);
      k += 1;
    }
    flocoGeo.instanceCount = k;
    fPos.needsUpdate = true;
    fInfo.needsUpdate = true;
  };

  cena.add(tufos, chao, flocos);

  /** Quem estava congelado no quadro anterior, e onde: ao soltar, ele sacode a neve. */
  const congelados = new Map<object, { x: number; z: number; raio: number }>();
  let forca = 0;

  function rajada(x: number, z: number): void {
    forca = 1;
    // Um lampejo frio no cajado.
    brilho.soltar({ x, y: 1.25, z, vida: 0.25, tam: [0.7, 0.2], cor: ["#bff4ff", "#5ad1e6"], alfa: [0.5, 0] });
    for (let i = 0; i < 20; i++) {
      const a = Math.random() * 6.28, d = sorte(0.3, PULSO.raio * 0.8), v = sorte(3, 7);
      soltar({
        x: x + Math.cos(a) * d, y: sorte(0.2, 1.8), z: z + Math.sin(a) * d,
        vx: Math.cos(a) * v * 0.5 - Math.sin(a) * v, vz: Math.sin(a) * v * 0.5 + Math.cos(a) * v, vy: sorte(-0.3, 0.6),
        vida: sorte(0.3, 0.55), tam: sorte(0.07, 0.12),
      });
    }
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * 6.28 + sorte(0, 0.3), d = PULSO.raio * sorte(0.35, 0.8);
      fumaca.soltar({
        x: x + Math.cos(a) * d, y: sorte(0.3, 0.9), z: z + Math.sin(a) * d,
        vx: -Math.sin(a) * 4 + Math.cos(a) * 2.5, vz: Math.cos(a) * 4 + Math.sin(a) * 2.5,
        vida: sorte(0.6, 0.9), tam: [1, 2.8], cor: ["#f4fdff", "#9fcfdc"], alfa: [0.3, 0],
      });
    }
  }

  function sacudir(x: number, z: number, raio: number): void {
    for (let i = 0; i < 14; i++) {
      const a = Math.random() * Math.PI * 2, v = sorte(1, 2.5);
      soltar({ x, y: sorte(0.3, 1) * raio * 2, z, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: sorte(0.5, 2.5), gravidade: -5, vida: sorte(0.4, 0.8), tam: sorte(0.08, 0.14) });
    }
    for (let i = 0; i < 3; i++) {
      fumaca.soltar({
        x: x + sorte(-0.2, 0.2), y: raio * sorte(0.8, 1.8), z: z + sorte(-0.2, 0.2), vx: sorte(-0.6, 0.6), vz: sorte(-0.6, 0.6), vy: 0.4,
        vida: sorte(0.7, 1.1), tam: [raio * 1.8, raio * 3.4], cor: ["#f0fbff", "#a9d6e2"], alfa: [0.45, 0],
      });
    }
  }

  return (mundo, dt) => {
    moverFlocos(dt);
    const ativa = haNevasca(mundo);
    const [jogador] = mundo.with("jogador", "posicao");
    tufos.visible = ativa && jogador !== undefined;
    chao.visible = tufos.visible;
    if (!jogador || !ativa) {
      congelados.clear();
      return;
    }
    const { x: px, z: pz } = jogador.posicao;
    const R = PULSO.raio;

    for (const { evento, posicao } of mundo.with("evento", "posicao")) if (evento.tipo === "pulso") rajada(posicao.x, posicao.z);
    forca = Math.max(0, forca - dt * 2.2);
    const pico = forca * forca;

    // Neve solta o tempo todo, girando.
    for (let i = 0; i < 2; i++) {
      const a = Math.random() * 6.28, d = sorte(0.5, R * 1.05), v = 2.5 + pico * 5;
      soltar({ x: px + Math.cos(a) * d, y: sorte(0.1, 2), z: pz + Math.sin(a) * d, vx: -Math.sin(a) * v, vz: Math.cos(a) * v, vy: -0.3, vida: sorte(0.5, 0.8), tam: sorte(0.05, 0.09) });
    }

    uForca.value = pico;
    chao.position.set(px, 0.02, pz);
    const vel = 1 + pico * 2.2;
    listaTufo.forEach((f, i) => {
      f.a += (dt * f.w * vel) / Math.max(0.45, f.r);
      f.giro += dt * f.vg;
      const r = f.r * R * (1 + pico * 0.08);
      const x = Math.cos(f.a) * r, z = Math.sin(f.a) * r;
      // Olho calmo no meio, para ver a arcanista, e borda que se desfaz.
      const olho = Math.min(1, Math.max(0, (Math.hypot(x, z) - 0.7) / 0.9));
      const borda = Math.min(1, Math.max(0, (1.12 - f.r) * 3));
      tCentro.setXYZ(i, px + x, f.y, pz + z);
      tRumo.setXYZ(i, -Math.sin(f.a), 0, Math.cos(f.a));
      tInfo.setXYZW(i, f.tam * (1 + pico * 0.15), 0.22 * f.alfa * olho * borda * (1 + pico * 0.3), f.giro, f.alto);
    });
    tCentro.needsUpdate = true;
    tRumo.needsUpdate = true;
    tInfo.needsUpdate = true;

    const agora = new Set<object>();
    for (const entidade of mundo.with("paralisado", "posicao", "raio")) {
      agora.add(entidade);
      congelados.set(entidade, { x: entidade.posicao.x, z: entidade.posicao.z, raio: entidade.raio });
    }
    for (const [quem, { x, z, raio }] of congelados) {
      if (agora.has(quem)) continue;
      congelados.delete(quem);
      sacudir(x, z, raio);
    }
  };
}

/** Uma mancha macia de neve, desenhada uma vez, que vira cada tufo da nuvem. */
function texturaDeNuvem(): CanvasTexture {
  const tela = document.createElement("canvas");
  tela.width = tela.height = 128;
  const g = tela.getContext("2d");
  if (g) {
    for (let i = 0; i < 26; i++) {
      const x = 64 + sorte(-26, 26), y = 64 + sorte(-26, 26), r = sorte(16, 38);
      const gradiente = g.createRadialGradient(x, y, 0, x, y, r);
      gradiente.addColorStop(0, "rgba(255,255,255,.35)");
      gradiente.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = gradiente;
      g.fillRect(0, 0, 128, 128);
    }
  }
  return new CanvasTexture(tela);
}
