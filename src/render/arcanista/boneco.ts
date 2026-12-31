import * as T from "three";
import { cabeloDeAnime, caminhoDaFranja, desenharRosto, esculpirCabeca, type Expressao, FRANJA, larguraDaFranja, peleDeAnime } from "./cabeca";

/*
 * A Arcanista, heroína do jogo. Desenhada para a câmera de cima: o que mais se vê é a capa, o cabelo
 * comprido e a aba do chapéu, então é ali que estão os bordados e as runas. Os materiais são os
 * mesmos dos monstros (pano, couro, metal), para ela pertencer ao mesmo mundo.
 */

const V = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
const direcao = (az: number, el: number) => V(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
const suave = (a: number, b: number, x: number) => T.MathUtils.smoothstep(x, a, b);

/** Um tubo que afina ao longo de uma curva; com "fora", fica achatado como mecha de cabelo. */
function tubo(pts: T.Vector3[], larg: (t: number) => number, partes = 14, lados = 8, fora?: (c: T.Vector3) => T.Vector3, achata = 1, tinta?: (t: number, c: T.Color) => void) {
  const curva = new T.CatmullRomCurve3(pts); const g = new T.TubeGeometry(curva, partes, 1, lados, false);
  const pos = g.getAttribute("position"), cores = new Float32Array(pos.count * 3), c = V(0, 0, 0), o = V(0, 0, 0), cor = new T.Color();
  for (let k = 0; k < pos.count; k++) {
    const t = Math.floor(k / (lados + 1)) / partes; curva.getPointAt(t, c); o.fromBufferAttribute(pos, k).sub(c);
    if (fora) { const f = fora(c).normalize(); o.addScaledVector(f, o.dot(f) * (achata - 1)); }
    o.multiplyScalar(larg(t)).add(c); pos.setXYZ(k, o.x, o.y, o.z);
    if (tinta) { tinta(t, cor); cor.toArray(cores, k * 3); }
  }
  if (tinta) g.setAttribute("color", new T.BufferAttribute(cores, 3));
  g.computeVertexNormals(); return g;
}
function em<O extends T.Object3D>(o: O, x: number, y: number, z: number): O {
  o.position.set(x, y, z);
  return o;
}

const AZUL = "#2445ad", AZUL_FUNDO = "#131f5a", OURO = "#e0a640", MARFIM = "#e9dcc3", COURO = "#54331f", FORRO = "#2a93ad", CRISTAL = "#5ff2ff";

/** O círculo de runas que acende no chão a cada conjuração. */
function desenharRunas(): T.CanvasTexture {
  const tela = document.createElement("canvas"); tela.width = tela.height = 256;
  const g2 = tela.getContext("2d");
  if (g2) {
  g2.strokeStyle = "#fff"; g2.lineCap = "round";
  g2.lineWidth = 6; g2.beginPath(); g2.arc(128, 128, 120, 0, 7); g2.stroke(); g2.lineWidth = 3; g2.beginPath(); g2.arc(128, 128, 96, 0, 7); g2.stroke();
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; g2.save(); g2.translate(128 + Math.cos(a) * 108, 128 + Math.sin(a) * 108); g2.rotate(a); g2.beginPath(); g2.moveTo(-5, -6); g2.lineTo(0, 6); g2.lineTo(5, -6); if (i % 3 === 0) { g2.moveTo(-6, 0); g2.lineTo(6, 0); } g2.stroke(); g2.restore(); }
  g2.beginPath(); for (let i = 0; i <= 5; i++) { const a = (i * 2 / 5) * Math.PI * 2 - Math.PI / 2; g2.lineTo(128 + Math.cos(a) * 92, 128 + Math.sin(a) * 92); } g2.stroke();
  }
  return new T.CanvasTexture(tela);
}

/** Pinceladas de pano: manchas compridas e fios, para nenhum tecido ficar liso. */
function pincelar(g: CanvasRenderingContext2D, lado: number, n: number, sorte: () => number) {
  for (let i = 0; i < n; i++) {
    const x = sorte() * lado, y = sorte() * lado, c = 30 + sorte() * 120;
    g.strokeStyle = sorte() > 0.5 ? `rgba(120,160,255,${0.03 + sorte() * 0.07})` : `rgba(4,8,40,${0.04 + sorte() * 0.1})`;
    g.lineWidth = 1 + sorte() * 7; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + (sorte() - 0.5) * 20, y + c / 2, x + (sorte() - 0.5) * 12, y + c); g.stroke();
  }
}
function sortear(semente: number) { let s = semente; return () => ((s = (s * 16807) % 2147483647) / 2147483647); }
function folha(lado: number) {
  const tela = document.createElement("canvas"); tela.width = tela.height = lado;
  const g = tela.getContext("2d"); if (!g) throw new Error("O navegador não desenha em canvas.");
  g.lineCap = g.lineJoin = "round"; return { tela, g };
}
function textura(tela: HTMLCanvasElement) { const t = new T.CanvasTexture(tela); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; }
function estrela(g: CanvasRenderingContext2D, x: number, y: number, r: number, pontas: number, dentro = 0.3, giro = 0) {
  g.beginPath(); for (let i = 0; i < pontas * 2; i++) { const a = giro + (i / (pontas * 2)) * Math.PI * 2 - Math.PI / 2, k = i % 2 ? r * dentro : r; g.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k); } g.closePath();
}
function runa(g: CanvasRenderingContext2D, x: number, y: number, r: number, giro: number, qual: number) {
  g.save(); g.translate(x, y); g.rotate(giro); g.beginPath(); g.moveTo(0, -r); g.lineTo(0, r);
  if (qual % 3 === 0) { g.moveTo(-r * 0.6, -r * 0.4); g.lineTo(0, 0); g.lineTo(r * 0.6, -r * 0.4); }
  if (qual % 3 === 1) { g.moveTo(0, -r); g.lineTo(r * 0.7, -r * 0.3); g.lineTo(0, r * 0.3); }
  if (qual % 3 === 2) { g.moveTo(-r * 0.6, r * 0.5); g.lineTo(r * 0.6, -r * 0.5); }
  g.stroke(); g.restore();
}

/** A capa: noite azul, barra bordada em ouro e a estrela arcana nas costas. Volta a cor e o que brilha. */
function pintarCapa() {
  const L = 768, sorte = sortear(9), { tela, g } = folha(L), { tela: luz, g: l } = folha(L);
  const ceu = g.createLinearGradient(0, 0, 0, L); ceu.addColorStop(0, "#3159c8"); ceu.addColorStop(0.45, AZUL); ceu.addColorStop(1, AZUL_FUNDO);
  g.fillStyle = ceu; g.fillRect(0, 0, L, L); pincelar(g, L, 420, sorte);
  l.fillStyle = "#000"; l.fillRect(0, 0, L, L);
  // Barra bordada: duas linhas de ouro e losangos entre elas.
  g.strokeStyle = OURO; g.lineWidth = 34; g.strokeRect(26, -60, L - 52, L - 14); g.lineWidth = 7; g.strokeRect(74, -60, L - 148, L - 64);
  g.fillStyle = "#1a2c7c"; for (let k = 0; k <= 16; k++) { g.save(); g.translate(48 + (k / 16) * (L - 96), L - 74); g.rotate(Math.PI / 4); g.fillRect(-8, -8, 16, 16); g.restore(); }
  // Estrelas miúdas salpicadas.
  for (let i = 0; i < 26; i++) { const x = 100 + sorte() * (L - 200), y = sorte() * (L - 150), r = 5 + sorte() * 8; for (const c of [g, l]) { c.fillStyle = c === g ? "#dfeaff" : "#4d86a8"; estrela(c, x, y, r, 4, 0.25); c.fill(); } }
  // A estrela arcana, em ouro, com o anel de runas que brilha.
  const x = L / 2, y = L * 0.56;
  g.strokeStyle = OURO; g.lineWidth = 10; g.beginPath(); g.arc(x, y, 150, 0, 7); g.stroke();
  g.fillStyle = OURO; estrela(g, x, y, 132, 8, 0.34); g.fill(); g.fillStyle = "#fbe3a0"; estrela(g, x, y, 122, 4, 0.2); g.fill();
  for (const c of [g, l]) {
    c.strokeStyle = c === g ? "#8ff4ff" : "#35c8e6"; c.lineWidth = 8;
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; runa(c, x + Math.cos(a) * 184, y + Math.sin(a) * 184, 19, a + Math.PI / 2, i); }
    c.fillStyle = c === g ? "#d8fdff" : "#4fe6ff"; c.beginPath(); c.arc(x, y, 26, 0, 7); c.fill();
  }
  // A barra em ondas largas, como renda.
  g.globalCompositeOperation = "destination-out"; g.beginPath(); g.moveTo(0, L); for (let i = 0; i <= 120; i++) g.lineTo((i / 120) * L, L - 6 - 20 * (1 - Math.abs(Math.sin((i / 120) * Math.PI * 12)))); g.lineTo(L, L); g.fill();
  return { cor: textura(tela), luz: textura(luz) };
}

/** A aba vista de cima: anel de runas aceso, costura e debrum de ouro. */
function pintarAba() {
  const L = 512, M = L / 2, sorte = sortear(21), { tela, g } = folha(L), { tela: luz, g: l } = folha(L);
  const f = g.createRadialGradient(M, M, 60, M, M, M); f.addColorStop(0, "#132260"); f.addColorStop(0.55, AZUL); f.addColorStop(1, "#335bc9");
  g.fillStyle = f; g.fillRect(0, 0, L, L); l.fillStyle = "#000"; l.fillRect(0, 0, L, L);
  for (let i = 0; i < 260; i++) { const a = sorte() * 7, r = 80 + sorte() * 170; g.strokeStyle = sorte() > 0.5 ? "rgba(130,170,255,.09)" : "rgba(4,8,40,.13)"; g.lineWidth = 1 + sorte() * 5; g.beginPath(); g.arc(M, M, r, a, a + 0.2 + sorte() * 0.5); g.stroke(); }
  g.strokeStyle = OURO; g.lineWidth = 32; g.beginPath(); g.arc(M, M, M - 16, 0, 7); g.stroke();
  g.strokeStyle = "#f7d27a"; g.lineWidth = 4; g.setLineDash([9, 9]); g.beginPath(); g.arc(M, M, M - 44, 0, 7); g.stroke(); g.setLineDash([]);
  for (const c of [g, l]) { c.strokeStyle = c === g ? "#9df6ff" : "#2fb4d2"; c.lineWidth = 9; for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; runa(c, M + Math.cos(a) * 178, M + Math.sin(a) * 178, 22, a + Math.PI / 2, i); } }
  return { cor: textura(tela), luz: textura(luz) };
}

/** O pano da ponta do chapéu: estrelas de ouro, uma costura em espiral e um remendo. */
function pintarPonta() {
  const L = 512, sorte = sortear(33), { tela, g } = folha(L);
  const f = g.createLinearGradient(0, 0, 0, L); f.addColorStop(0, "#3c66d6"); f.addColorStop(0.5, AZUL); f.addColorStop(1, AZUL_FUNDO); g.fillStyle = f; g.fillRect(0, 0, L, L); pincelar(g, L, 300, sorte);
  g.strokeStyle = OURO; g.lineWidth = 7; for (const k of [-1, 0, 1, 2]) { g.beginPath(); g.moveTo(0, L * (0.5 + k * 0.42)); g.lineTo(L, L * (0.08 + k * 0.42)); g.stroke(); }
  for (let i = 0; i < 14; i++) { g.fillStyle = i % 3 ? "#f3cf78" : "#dff6ff"; estrela(g, sorte() * L, 60 + sorte() * (L - 90), 12 + sorte() * 16, i % 3 ? 5 : 4, i % 3 ? 0.42 : 0.2); g.fill(); }
  return textura(tela);
}

const RUIDO = `varying vec3 vLoc;
float sH(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float sN(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(sH(i), sH(i + vec3(1,0,0)), f.x), mix(sH(i + vec3(0,1,0)), sH(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(sH(i + vec3(0,0,1)), sH(i + vec3(1,0,1)), f.x), mix(sH(i + vec3(0,1,1)), sH(i + vec3(1,1,1)), f.x), f.y), f.z); }
`;

/** Um pano que se mexe: "por" diz onde fica cada ponto (u e v de 0 a 1), e "chao" é a altura de onde ele não passa. */
function pano(larg: number, alt: number, por: (u: number, v: number, p: T.Vector3) => void, chao = () => -9) {
  const g = new T.PlaneGeometry(1, 1, larg, alt), pos = g.getAttribute("position") as T.BufferAttribute, uv = g.getAttribute("uv"), p = V(0, 0, 0);
  pos.setUsage(T.DynamicDrawUsage);
  const mover = () => { const piso = chao(); for (let i = 0; i < pos.count; i++) { por(uv.getX(i), 1 - uv.getY(i), p); p.y = Math.max(p.y, piso); pos.setXYZ(i, p.x, p.y, p.z); } pos.needsUpdate = true; g.computeVertexNormals(); };
  mover(); return { g, mover };
}

/** Monta a Arcanista. "animar" avança as animações conforme "estado". */
export function montarBoneco(ambiente: T.Texture) {
  const materiais: { m: T.MeshStandardMaterial; base: T.Color; forca: number }[] = [];
  type Tipo = "pano" | "couro" | "metal";
  const RUG: Record<Tipo, number> = { pano: 0.88, couro: 0.6, metal: 0.34 };
  function mat(tipo: Tipo, cor: string, extra: T.MeshStandardMaterialParameters = {}, forro?: string) {
    const m = new T.MeshStandardMaterial({ color: cor, roughness: RUG[tipo], metalness: tipo === "metal" ? 0.75 : 0, envMap: ambiente, envMapIntensity: tipo === "metal" ? 2.4 : 0.7, ...extra });
    m.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vLoc;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvLoc = position;");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\n" + RUIDO)
        .replace("#include <color_fragment>", `#include <color_fragment>
          float gr_ = ${tipo === "pano" ? "sN(vLoc * vec3(38., 14., 38.)) * .6 + sN(vLoc * 95.) * .4" : "sN(vLoc * 42.)"};
          diffuseColor.rgb *= .72 + .5 * gr_;
          ${forro ? `if (!gl_FrontFacing) diffuseColor.rgb = vec3(${new T.Color(forro).toArray().map((x) => x.toFixed(3)).join(",")}) * (.7 + .5 * gr_);` : ""}`)
        .replace("#include <opaque_fragment>", `
          // Um pouco de luz própria e um fio azulado no contorno: ela nunca some no escuro.
          float fio_ = pow(1. - clamp(abs(dot(normal, normalize(vViewPosition))), 0., 1.), 3.);
          outgoingLight *= ${tipo === "metal" ? ".9" : ".78"};
          outgoingLight += diffuseColor.rgb * .08 + vec3(.35, .6, 1.) * fio_ * .28;
          #include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => `arcanista-${tipo}-${forro ?? ""}`;
    materiais.push({ m, base: m.emissive.clone(), forca: m.emissiveIntensity }); return m;
  }
  const liso = (cor: string, extra: T.MeshBasicMaterialParameters = {}) => new T.MeshBasicMaterial({ color: cor, ...extra });
  const peca = (g: T.BufferGeometry, m: T.Material) => { const malha = new T.Mesh(g, m); malha.castShadow = true; return malha; };
  const ouro = mat("metal", OURO), couro = mat("couro", COURO), azul = mat("pano", AZUL), fundo = mat("pano", AZUL_FUNDO), marfim = mat("pano", MARFIM), clarao = { value: 0 }, pele = peleDeAnime(clarao);
  const brasa = liso(CRISTAL);

  const raiz = new T.Group();
  // Tudo o que sai do chão quando ela voa: inclina e sobe em volta do quadril.
  const todo = new T.Group(); raiz.add(todo);
  const corpo = em(new T.Group(), 0, 0.5, 0); todo.add(corpo);
  // O tronco gira na cintura, solto do quadril: num passo, ombros e quadril viram para lados opostos.
  const cintura = em(new T.Group(), 0, 0.09, 0), tronco = em(new T.Group(), 0, -0.09, 0); cintura.add(tronco); corpo.add(cintura);

  // Pernas: coxa, canela e pé, para dobrar no joelho e no tornozelo. Botas de couro com biqueira de ouro.
  const COXA = 0.3, CANELA = 0.3, SOLA = 0.055;
  const pernas = [-1, 1].map((l) => {
    const coxa = em(new T.Group(), 0.07 * l, 0.5, 0), canela = em(new T.Group(), 0, -COXA, 0), pe = em(new T.Group(), 0, -CANELA, 0); coxa.add(canela); canela.add(pe); todo.add(coxa);
    coxa.add(em(peca(new T.CylinderGeometry(0.064, 0.05, COXA, 14), marfim), 0, -COXA / 2, 0));
    canela.add(peca(new T.SphereGeometry(0.052, 14, 10), couro));
    const cano = [[0.034, -CANELA], [0.035, -0.24], [0.05, -0.13], [0.054, -0.06], [0.064, 0.015], [0.066, 0.03]].map(([x = 0, y = 0]) => new T.Vector2(x, y));
    canela.add(peca(new T.LatheGeometry(cano, 18), couro));
    const aro = em(peca(new T.TorusGeometry(0.065, 0.009, 6, 20), ouro), 0, 0.03, 0); aro.rotation.x = Math.PI / 2; canela.add(aro);
    const joelheira = em(peca(new T.SphereGeometry(0.036, 12, 8), ouro), 0, 0.0, 0.043); joelheira.scale.set(0.9, 1.2, 0.5); canela.add(joelheira);
    const peito = em(peca(new T.SphereGeometry(0.05, 16, 10), couro), 0, -0.018, 0.045); peito.scale.set(0.86, 0.72, 1.7); pe.add(peito);
    const salto = em(peca(new T.CylinderGeometry(0.03, 0.026, 0.045, 10), couro), 0, -0.033, -0.022); pe.add(salto);
    const bico = em(peca(new T.SphereGeometry(0.03, 12, 8), ouro), 0, -0.024, 0.108); bico.scale.set(1, 0.8, 1); pe.add(bico);
    return { coxa, canela, pe, lado: l };
  });

  // Corpete justo, com frente de marfim e cordões de ouro.
  const perfil = [[0.13, 0], [0.118, 0.06], [0.105, 0.12], [0.125, 0.22], [0.135, 0.29], [0.1, 0.36], [0.05, 0.4]].map(([r = 0, y = 0]) => new T.Vector2(r, y));
  const corpete = peca(new T.LatheGeometry(perfil, 28), fundo); corpete.scale.z = 0.82; tronco.add(corpete);
  const peito = peca(new T.LatheGeometry(perfil.slice(1, 6).map((p) => new T.Vector2(p.x + 0.006, p.y)), 10, -0.42, 0.84), marfim); peito.scale.z = 0.84; tronco.add(peito);
  const noPeito = (x: number, y: number) => { const r = 0.013 + T.MathUtils.lerp(y < 0.12 ? 0.118 : 0.105, y < 0.12 ? 0.105 : 0.125, y < 0.12 ? (y - 0.06) / 0.06 : (y - 0.12) / 0.1); return V(x, y, Math.sqrt(Math.max(0, r * r - x * x)) * 0.84); };
  for (let i = 0; i < 4; i++) for (const l of [-1, 1]) { const y = 0.075 + i * 0.045; tronco.add(peca(tubo([noPeito(-0.034 * l, y), noPeito(0, y + 0.0225), noPeito(0.034 * l, y + 0.045)], () => 0.0052, 8, 6), ouro)); }
  const cinto = em(peca(new T.TorusGeometry(0.128, 0.021, 8, 28), couro), 0, 0.045, 0); cinto.rotation.x = Math.PI / 2; cinto.scale.y = 0.84; corpo.add(cinto);
  const fivela = em(peca(new T.TorusGeometry(0.03, 0.009, 6, 4), ouro), 0, 0.045, 0.125); fivela.rotation.z = Math.PI / 4; corpo.add(fivela);
  const bolsa = em(peca(new T.SphereGeometry(0.05, 12, 10), couro), 0.14, -0.01, 0.03); bolsa.scale.set(0.8, 1, 0.9); corpo.add(bolsa);
  const frasco = em(new T.Mesh(new T.SphereGeometry(0.028, 12, 10), liso("#c46bff")), -0.14, 0, 0.06); corpo.add(frasco);
  corpo.add(em(peca(new T.CylinderGeometry(0.011, 0.013, 0.035, 8), marfim), -0.14, 0.035, 0.06));

  let t = 0, passo = 0, piscar = 2, anda = 0, vira = 0, corre = 0, giroAntes = 0, sopro = 0, pisa = 0, voo = 0;

  /** Uma mola: persegue o alvo, passa um pouco dele e volta. É o que faz cabelo e pano chegarem depois do corpo. */
  const mola = (forca: number, freio: number) => { let x = 0, v = 0; return (alvo: number, dt: number) => { v += ((alvo - x) * forca - v * freio) * dt; x += v * dt; return x; }; };
  const molaCapa = mola(70, 7), molaCabelo = mola(85, 7), molaLado = mola(75, 6.5), molaCabeca = mola(140, 13), molaTronco = mola(110, 13), molaVoo = mola(55, 11);
  let capaV = 0, cabeloV = 0, ladoV = 0;

  /** Quanto a coxa daquele lado está à frente (positivo) ou atrás: empurra a saia. */
  const empurra = (lado: number) => { const f = Math.sin(passo) * pisa; return Math.max(0, lado > 0 ? -f : f) * Math.min(1, Math.abs(lado) * 2 + 0.3); };

  // A saia: aberta na frente, em pregas, mais comprida atrás.
  const pintura = pintarCapa();
  const saiaM = mat("pano", "#ffffff", { map: pintura.cor, side: T.DoubleSide, alphaTest: 0.5 }, "#8c7f9e");
  const saia = pano(48, 9, (u, v, p) => {
    const a = 0.42 + u * (Math.PI * 2 - 0.84), tras = (1 - Math.cos(a)) / 2, prega = Math.sin(u * 58) * 0.055 * v;
    const r = (0.125 + 0.17 * v ** 0.8) * (1 + prega) + Math.sin(t * 3 + u * 9 + passo) * (0.012 + 0.02 * anda) * v;
    p.set(Math.sin(a) * r + ladoV * v * 0.09, 0.05 - v * (0.36 + 0.15 * tras), Math.cos(a) * r * 0.92 - v * v * (0.05 * capaV + 0.035 * Math.sin(passo * 2 - v * 2.5) * anda + 0.1 * voo) + empurra(Math.sin(a)) * v * (Math.cos(a) > 0 ? 0.24 : 0.1));
    // Sentada no cajado, a frente da saia acompanha as coxas.
    const colo = voo * Math.max(0, Math.cos(a) + 0.35) * v; p.z += colo * 0.3; p.y += colo * 0.26;
  }, () => 0.03 - corpo.position.y - 0.4 * voo);
  const saiaMalha = peca(saia.g, saiaM); saiaMalha.frustumCulled = false; corpo.add(saiaMalha);

  // A capa: presa nos ombros, com a estrela arcana nas costas. É o que mais se vê de cima.
  const capaM = mat("pano", "#ffffff", { map: pintura.cor, emissive: "#ffffff", emissiveMap: pintura.luz, emissiveIntensity: 0.9, side: T.DoubleSide, alphaTest: 0.5 }, FORRO);
  const capa = pano(44, 20, (u, v, p) => {
    const w = u * 2 - 1, a = Math.PI + w * (1.5 - 0.25 * v), solta = v * v;
    const r = 0.155 + 0.05 * suave(0, 0.12, v) + 0.24 * v + 0.05 * v * Math.sin(w * 11 + Math.sin(w * 4)) + 0.03 * v * Math.sin(t * 2.2 - v * 4 + w * 3);
    // A onda nasce nos ombros e viaja até a barra; o voo vem da mola, então a capa sobe e cai com atraso.
    const onda = (Math.sin(passo * 2 - v * 5) * 0.045 + Math.sin(passo - v * 3.5 + w * 2.5) * 0.055) * v * anda, lado = Math.sin(passo - v * 4) * 0.07 * v * anda;
    p.set(Math.sin(a) * r * (1 + (0.12 * anda + 0.1 * voo) * v) + ladoV * solta * 0.42 + lado, 0.375 - 0.03 * Math.abs(w) - v * 0.94 + solta * 0.3 * Math.max(0, capaV) + onda, Math.cos(a) * r * 0.9 - solta * (0.06 + 0.4 * capaV + 0.12 * sopro));
  }, () => 0.03 - corpo.position.y - 0.4 * voo);
  const capaMalha = peca(capa.g, capaM); capaMalha.frustumCulled = false; tronco.add(capaMalha);

  // Gola alta, broche e a ombreira de ouro em três placas, de um lado só.
  const gola = peca(new T.LatheGeometry([[0.085, 0.36], [0.115, 0.41], [0.15, 0.47], [0.158, 0.475]].map(([r = 0, y = 0]) => new T.Vector2(r, y)), 24, 0.75, Math.PI * 2 - 1.5), mat("pano", AZUL, { side: T.DoubleSide }, FORRO)); tronco.add(gola);
  const debrum = peca(new T.TorusGeometry(0.157, 0.009, 6, 28, Math.PI * 2 - 1.5), ouro); debrum.rotation.set(Math.PI / 2, 0, Math.PI / 2 + 0.75); debrum.position.y = 0.475; tronco.add(debrum);
  tronco.add(em(peca(new T.TorusGeometry(0.03, 0.01, 6, 16), ouro), 0, 0.345, 0.125)); tronco.add(em(new T.Mesh(new T.OctahedronGeometry(0.026, 0), brasa), 0, 0.345, 0.13));
  const prata = mat("metal", "#aebbdc");
  for (let i = 0; i < 3; i++) {
    const placa = new T.Group(), r = 0.1 - i * 0.012, casco = peca(new T.SphereGeometry(r, 18, 8, 0, Math.PI * 2, 0, Math.PI * 0.4), prata), aro = peca(new T.TorusGeometry(r * 0.955, 0.0075, 6, 26), ouro);
    aro.rotation.x = Math.PI / 2; aro.position.y = r * 0.3; placa.add(casco, aro); placa.scale.set(1, 0.7, 1.15); placa.position.set(0.145 + i * 0.032, 0.315 - i * 0.05, 0); placa.rotation.z = -0.5 - i * 0.28; tronco.add(placa);
  }

  // Braços: manga justa que abre em sino, com forro claro, e luva de couro.
  const fazerBraco = (l: number) => {
    const ombro = em(new T.Group(), 0.14 * l, 0.32, 0);
    ombro.add(em(peca(new T.SphereGeometry(0.055, 12, 10), azul), 0, 0, 0));
    ombro.add(em(peca(new T.CylinderGeometry(0.046, 0.038, 0.16, 12), azul), 0, -0.08, 0));
    const cotovelo = em(new T.Group(), 0, -0.15, 0); ombro.add(cotovelo); cotovelo.add(peca(new T.SphereGeometry(0.04, 12, 8), azul));
    const sino = new T.CylinderGeometry(0.04, 0.09, 0.15, 24, 4, true), ps = sino.getAttribute("position");
    for (let k = 0; k < ps.count; k++) { const x = ps.getX(k), y = ps.getY(k), z = ps.getZ(k), a = Math.atan2(x, z), b = 0.5 - y / 0.15; ps.setXYZ(k, x * (1 + 0.1 * b * Math.sin(a * 6)), y - 0.05 * b * Math.max(0, -Math.cos(a)), z * (1 + 0.1 * b * Math.sin(a * 6)) - 0.03 * b); }
    sino.computeVertexNormals(); cotovelo.add(em(peca(sino, mat("pano", AZUL, { side: T.DoubleSide }, FORRO)), 0, -0.065, 0));
    const punho = em(peca(new T.TorusGeometry(0.043, 0.01, 6, 18), ouro), 0, 0.012, 0); punho.rotation.x = Math.PI / 2; cotovelo.add(punho);
    cotovelo.add(em(peca(new T.CylinderGeometry(0.027, 0.021, 0.12, 12), couro), 0, -0.084, 0));
    const mao = em(new T.Group(), 0, -0.158, 0); cotovelo.add(mao);
    const palma = peca(new T.SphereGeometry(0.03, 14, 10), pele); palma.scale.set(0.62, 1.05, 0.95); mao.add(palma);
    for (let k = 0; k < 4; k++) { const z = 0.019 - k * 0.0125, c = k === 0 || k === 3 ? 0.9 : 1; mao.add(peca(tubo([V(0, -0.02, z), V(-0.003 * l, -0.042 * c, z), V(-0.013 * l, -0.06 * c, z), V(-0.024 * l, -0.068 * c, z)], (t2) => 0.0078 - 0.002 * t2, 8, 7), pele)); }
    mao.add(peca(tubo([V(-0.004 * l, 0.004, 0.022), V(-0.012 * l, -0.014, 0.036), V(-0.02 * l, -0.034, 0.036)], (t2) => 0.0088 - 0.002 * t2, 8, 7), pele));
    const barra = em(peca(new T.TorusGeometry(0.0225, 0.005, 6, 16), ouro), 0, -0.14, 0); barra.rotation.x = Math.PI / 2; cotovelo.add(barra);
    tronco.add(ombro); return { ombro, cotovelo };
  };
  const { ombro: bracoE, cotovelo: cotoveloE } = fazerBraco(1), { ombro: bracoD, cotovelo: cotoveloD } = fazerBraco(-1);

  // O cajado: madeira retorcida, uma lua de ouro e o cristal solto no meio dela.
  const cajado = em(new T.Group(), 0, -0.16, 0); cotoveloD.add(cajado);
  cajado.add(peca(tubo([V(0, -0.45, 0), V(0.012, -0.2, 0.008), V(-0.01, 0.1, -0.008), V(0.012, 0.35, 0.006), V(0, 0.58, 0)], (k) => 0.019 - 0.004 * k + 0.003 * Math.sin(k * 40), 40, 9), couro));
  const fita: T.Vector3[] = []; for (let i = 0; i <= 50; i++) fita.push(V(Math.sin(i * 0.6) * 0.023, 0.02 + i * 0.0035, Math.cos(i * 0.6) * 0.023));
  cajado.add(peca(tubo(fita, () => 0.006, 90, 5), azul));
  const garra = em(new T.Group(), 0, 0.72, 0); cajado.add(garra);
  const lua = peca(new T.TorusGeometry(0.125, 0.02, 8, 36, Math.PI * 1.5), ouro); const pl = lua.geometry.getAttribute("position");
  for (let k = 0; k < pl.count; k++) { const x = pl.getX(k), y = pl.getY(k), a = (Math.atan2(y, x) + Math.PI * 2) % (Math.PI * 2), f = Math.sin((a / (Math.PI * 1.5)) * Math.PI) ** 0.6, r = Math.hypot(x, y); const n = 0.125 + (r - 0.125) * (0.2 + 1.5 * f); pl.setXYZ(k, Math.cos(a) * n, Math.sin(a) * n, pl.getZ(k) * (0.3 + 0.9 * f)); }
  lua.geometry.computeVertexNormals(); lua.rotation.z = Math.PI * 0.75; garra.add(lua);
  garra.add(em(peca(new T.CylinderGeometry(0.026, 0.02, 0.05, 10), ouro), 0, -0.14, 0));
  const cristalM = new T.MeshStandardMaterial({ color: "#7fefff", emissive: "#25b8d8", emissiveIntensity: 1.5, roughness: 0.12, envMap: ambiente, envMapIntensity: 1.6, flatShading: true });
  const cristal = new T.Mesh(new T.OctahedronGeometry(0.058, 0), cristalM); cristal.scale.y = 1.65; garra.add(cristal);
  const cacos = [0, 1, 2].map((i) => { const c = new T.Mesh(new T.OctahedronGeometry(0.014, 0), cristalM); c.scale.y = 1.8; c.userData["fase"] = (i / 3) * Math.PI * 2; garra.add(c); return c; });
  const halo = folha(64); const gh = halo.g.createRadialGradient(32, 32, 0, 32, 32, 32); gh.addColorStop(0, "rgba(150,245,255,.6)"); gh.addColorStop(0.3, "rgba(70,200,240,.2)"); gh.addColorStop(1, "rgba(30,120,200,0)"); halo.g.fillStyle = gh; halo.g.fillRect(0, 0, 64, 64);
  const aura = new T.Sprite(new T.SpriteMaterial({ map: textura(halo.tela), blending: T.AdditiveBlending, depthWrite: false, transparent: true })); garra.add(aura);
  // A lanterna não entra no boneco: quem o desenha a põe direto na cena (veja arcanista.ts).
  const luz = new T.PointLight("#bfe6ff", 0, 13, 1.6);

  // A cabeça, erguida para a câmera de cima ver o rosto.
  const pescoco = em(new T.Group(), 0, 0.4, 0.01); tronco.add(pescoco);
  pescoco.add(em(peca(new T.CylinderGeometry(0.029, 0.037, 0.08, 14), peleDeAnime(clarao, undefined, 0.75)), 0, 0.01, 0));
  const cabeca = em(new T.Group(), 0, 0.012, 0.005); cabeca.scale.setScalar(0.66); pescoco.add(cabeca);
  const C = V(0, 0.235, 0), R = 0.265;
  const rostos = { aberto: desenharRosto("aberto"), piscando: desenharRosto("piscando"), dor: desenharRosto("dor"), tonto: desenharRosto("tonto") };
  const tracos: { value: T.Texture } = { value: rostos.aberto };
  const rosto = peca(esculpirCabeca(), peleDeAnime(clarao, tracos)); cabeca.add(rosto);
  const expressao = (e: Expressao) => { tracos.value = rostos[e]; };

  // Cabelo prateado e comprido: franja, mechas que emolduram o rosto e a cascata nas costas.
  const tinge = (k: number, c: T.Color) => { c.set("#b4a9dc").lerp(new T.Color("#e9e6f8"), suave(0, 0.35, k)); if (k > 0.6) c.lerp(new T.Color("#a9cdf0"), (k - 0.6) * 1.6); };
  const vento = { value: new T.Vector4() }, cabeloM = cabeloDeAnime(clarao, vento, 0.12), soltoM = cabeloDeAnime(clarao, vento, 1);
  const nucaG = new T.SphereGeometry(R, 28, 20, Math.PI - 0.5, Math.PI + 1, 1.25, Math.PI * 0.74 - 1.25), cn = new T.Color("#b0a5d8"); nucaG.setAttribute("color", new T.Float32BufferAttribute(Array.from({ length: nucaG.getAttribute("position").count }, () => cn.toArray()).flat(), 3));
  const nuca = peca(nucaG, cabeloM); nuca.position.copy(C).add(V(0, 0.01, -0.015)); nuca.scale.set(0.9, 1, 0.94); cabeca.add(nuca);
  const fora = (c: T.Vector3) => c.clone().sub(C).setY(0.02);
  const naCasca = (az: number, el: number, r: number) => C.clone().addScaledVector(direcao(az, el), R + r);
  const mecha = (pts: T.Vector3[], larg: number, ponta = 0.85) => peca(tubo(pts, (k) => larg * ((1 - k) ** ponta + 0.008) * (0.75 + 0.45 * Math.sin(Math.PI * Math.min(1, k * 1.5))), 26, 8, fora, 0.42, tinge), soltoM);
  // Franja de anime: mechas finas que nascem juntas, abrem para os lados e deixam uma cair entre os olhos.
  const brilho = (k: number, c: T.Color) => { c.set("#c3b9e6").lerp(new T.Color("#eceaf9"), suave(0, 0.25, k)); c.lerp(new T.Color("#ffffff"), Math.exp(-(((k - 0.42) / 0.07) ** 2))); c.lerp(new T.Color("#b9aee2"), suave(0.5, 1, k) * 0.7); };
  for (const m of FRANJA) cabeca.add(peca(tubo(caminhoDaFranja(m), (k) => larguraDaFranja(m, k), 30, 12, fora, 0.5, brilho), cabeloM));
  const balanco: { g: T.Group; peso: number; fase: number }[] = [];
  const solta = (pts: T.Vector3[], larg: number, peso: number, fase: number) => { const g = new T.Group(); g.position.copy(C); const m = mecha(pts, larg, 0.72); m.position.copy(C).negate(); g.add(m); cabeca.add(g); balanco.push({ g, peso, fase }); };
  for (const l of [-1, 1]) {
    solta([naCasca(0.95 * l, 0.85, 0.015), naCasca(1.12 * l, 0.35, 0.035), V(0.265 * l, 0.1, 0.15), V(0.24 * l, -0.12, 0.2), V(0.2 * l, -0.3, 0.2)], 0.075, 0.5, l);
    solta([naCasca(1.35 * l, 0.7, 0.01), naCasca(1.5 * l, 0.3, 0.04), V(0.31 * l, 0.02, 0.0), V(0.33 * l, -0.2, 0.03), V(0.29 * l, -0.42, 0.06)], 0.08, 0.6, l + 2);
  }
  // Duas camadas atrás: a de baixo larga e comprida, a de cima fina, nos vãos. As raízes ficam sob a aba.
  for (let i = 0; i < 9; i++) {
    const a = 1.75 + (i / 8) * (2 * Math.PI - 3.5), s = Math.sin(a), c = Math.cos(a), f = i % 2 ? 1 : 0.88, zig = i % 2 ? 0.035 : -0.035;
    solta([naCasca(a, 0.04, -0.02), naCasca(a, -0.08, 0.02), V(s * 0.32, 0.03, c * 0.34), V(s * 0.35 + zig, -0.32, c * 0.42 - 0.02), V(s * 0.31 - zig, -0.58 * f, c * 0.46 - 0.04), V(s * 0.25 + zig, -0.86 * f, c * 0.5 - 0.03)], 0.125, 1, i);
  }
  for (let i = 0; i < 8; i++) {
    const a = 1.95 + (i / 7) * (2 * Math.PI - 3.9), s = Math.sin(a), c = Math.cos(a), f = i % 2 ? 0.72 : 0.92, zig = i % 2 ? -0.05 : 0.05;
    solta([naCasca(a, 0.0, -0.01), naCasca(a, -0.12, 0.035), V(s * 0.36, -0.12, c * 0.38), V(s * 0.38 + zig, -0.36 * f, c * 0.46 - 0.02), V(s * 0.35 - zig, -0.6 * f, c * 0.5 - 0.04), V(s * 0.3 + zig, -0.84 * f, c * 0.55 - 0.02)], 0.062, 1, i + 0.5);
  }


  // O chapéu: jogado para trás, aba curta na frente e larga atrás, ponta comprida e caída.
  const chapeu = em(new T.Group(), 0, 0.436, -0.03); chapeu.rotation.x = -0.34; cabeca.add(chapeu);
  const desenhoAba = pintarAba(), RA = 0.47;
  const abaG = new T.RingGeometry(0.15, RA, 72, 8); abaG.rotateX(-Math.PI / 2); const pa = abaG.getAttribute("position");
  for (let i = 0; i < pa.count; i++) {
    const x = pa.getX(i), z = pa.getZ(i), r = Math.hypot(x, z), a = Math.atan2(x, z), k = Math.max(0, r - 0.15) / (RA - 0.15), frente = Math.max(0, Math.cos(a)) ** 2;
    const f = 1 - 0.27 * frente * k + 0.05 * k * Math.sin(a * 7 + 1);
    pa.setXYZ(i, x * f, 0.02 - 0.07 * k ** 1.5 + 0.1 * frente * k * k + 0.05 * Math.abs(Math.sin(a)) ** 3 * k * k + 0.022 * Math.sin(a * 5 + 0.7) * k, z * f);
  }
  abaG.computeVertexNormals();
  chapeu.add(peca(abaG, mat("pano", "#ffffff", { map: desenhoAba.cor, emissive: "#ffffff", emissiveMap: desenhoAba.luz, emissiveIntensity: 0.8, side: T.DoubleSide }, "#2c3b92")));
  // A ponta do chapéu, numa peça só, recalculada para balançar sem emendas.
  const espinha = [V(0, 0, 0), V(0, 0.17, -0.01), V(0.01, 0.33, -0.07), V(0.03, 0.43, -0.2), V(0.07, 0.42, -0.35), V(0.1, 0.34, -0.45)], viva = espinha.map((p) => p.clone()), curva = new T.CatmullRomCurve3(viva), centro = V(0, 0, 0), rumo = V(0, 0, 0), ladoX = V(1, 0, 0), ladoZ = V(0, 0, 1);
  const linha = Array.from({ length: 25 }, () => ({ c: V(0, 0, 0), x: V(0, 0, 0), z: V(0, 0, 0) }));
  const medir = () => { viva.forEach((p, i) => { const e = espinha[i]; if (!e) return; const k = i / 5; p.set(e.x + (Math.sin(t * 1.6 - k * 2) * 0.03 + ladoV * 0.2) * k * k, e.y + Math.sin(t * 2 + passo - k * 3) * 0.03 * k * k * (0.5 + 1.8 * anda), e.z - 0.09 * capaV * k * k); }); curva.updateArcLengths();
    linha.forEach((q, i) => { curva.getPoint(i / 24, centro); curva.getTangent(i / 24, rumo); q.c.copy(centro); q.x.crossVectors(ladoZ, rumo).negate().normalize(); if (q.x.lengthSq() < 0.1) q.x.copy(ladoX); q.z.crossVectors(q.x, rumo).normalize(); }); };
  medir();
  const cone = pano(28, 24, (u, v, p) => {
    const q = linha[Math.round((1 - v) * 24)] ?? linha[0]; if (!q) return; const h = 1 - v, a = u * Math.PI * 2;
    const r = (0.2 * (1 - h) ** 0.8 + 0.012) * (1 + 0.09 * Math.sin(h * 38 + Math.sin(a * 2) * 1.6) * suave(0.1, 0.4, h) + 0.04 * Math.sin(a * 5 + h * 9));
    p.copy(q.c).addScaledVector(q.x, Math.cos(a) * r).addScaledVector(q.z, Math.sin(a) * r);
  });
  const coneMalha = peca(cone.g, mat("pano", "#ffffff", { map: pintarPonta(), side: T.DoubleSide })); coneMalha.frustumCulled = false; chapeu.add(coneMalha);
  const faixa = em(peca(new T.CylinderGeometry(0.215, 0.232, 0.055, 40, 1, true), couro), 0, 0.04, 0); chapeu.add(faixa);
  for (const y of [0.014, 0.067]) { const f = em(peca(new T.TorusGeometry(y < 0.03 ? 0.232 : 0.215, 0.009, 6, 36), ouro), 0, y, 0); f.rotation.x = Math.PI / 2; chapeu.add(f); }
  const joia = em(new T.Mesh(new T.OctahedronGeometry(0.036, 0), cristalM), 0, 0.045, 0.232); joia.scale.set(1, 1.25, 0.6); chapeu.add(joia);
  const pingente = new T.Group(); pingente.add(em(peca(new T.OctahedronGeometry(0.032, 0), ouro), 0, -0.05, 0)); chapeu.add(pingente);

  // O grimório que flutua ao lado dela, com as páginas acesas.
  const livro = em(new T.Group(), 0.42, 0.95, 0.12); raiz.add(livro);
  const capaLivro = mat("couro", "#7a2350"), pagina = folha(128); pagina.g.fillStyle = "#e9dcc3"; pagina.g.fillRect(0, 0, 128, 128); pagina.g.strokeStyle = "#3aa6c4"; pagina.g.lineWidth = 5; for (let i = 0; i < 12; i++) runa(pagina.g, 24 + (i % 4) * 27, 28 + Math.floor(i / 4) * 34, 10, 0, i);
  const paginaM = new T.MeshStandardMaterial({ map: textura(pagina.tela), roughness: 0.9 });
  const fazerCapa = (l: number) => {
    const g = new T.Group(); g.add(em(peca(new T.BoxGeometry(0.115, 0.15, 0.012), capaLivro), 0.0575 * l, 0, 0));
    for (const y of [-0.062, 0.062]) g.add(em(peca(new T.BoxGeometry(0.026, 0.026, 0.017), ouro), 0.102 * l, y, 0));
    g.add(em(new T.Mesh(new T.BoxGeometry(0.1, 0.135, 0.018), paginaM), 0.051 * l, 0, 0.011)); livro.add(g); return g;
  };
  const capaE = fazerCapa(-1), capaD = fazerCapa(1);

  const runas = new T.Mesh(new T.PlaneGeometry(1, 1), liso(CRISTAL, { map: desenharRunas(), transparent: true, blending: T.AdditiveBlending, depthWrite: false, opacity: 0 }));
  runas.rotation.x = -Math.PI / 2; runas.position.y = 0.03; raiz.add(runas);
  const tontura = em(new T.Group(), 0, 0.62, 0); cabeca.add(tontura); tontura.visible = false;
  for (let i = 0; i < 3; i++) { const s = new T.Mesh(new T.OctahedronGeometry(0.03, 0), liso("#ffe066")); s.scale.z = 0.4; const a = (i / 3) * Math.PI * 2; s.position.set(Math.cos(a) * 0.25, 0, Math.sin(a) * 0.25); tontura.add(s); }

  const estado = { andando: false, mirando: false, conjura: -1, dano: -1, queda: -1, rapidez: 6, voando: false };
  let ergue = 0;

  /** O voo: sentada de lado no cajado, como numa vassoura, pernas dobradas juntas e o rosto virado para a frente. */
  function voar(): void {
    const v = voo, onda = (atraso: number) => Math.sin(t * 1.8 - atraso * 0.7);
    todo.rotation.set((0.05 + 0.04 * Math.sin(t * 1.8 - 0.9)) * v, 1.1 * v, (vira * 0.3 + 0.05 * Math.sin(t * 0.9)) * v);
    todo.position.set(0, 0.6, 0).applyEuler(todo.rotation).multiplyScalar(-1); todo.position.y += 0.6 + (0.3 + 0.055 * onda(0)) * v;
    cajado.position.copy(NA_MAO);
    if (v < 0.001) return;
    const mais = (g: T.Object3D, x: number, y = 0, z = 0) => { g.rotation.x += x * v; g.rotation.y += y * v; g.rotation.z += z * v; };
    for (const { coxa, canela, pe, lado } of pernas) { mais(coxa, lado > 0 ? -1.38 : -1.28, 0.06 * lado, -0.05 * lado); mais(canela, lado > 0 ? 0.98 + 0.12 * onda(1) : 1.2 + 0.12 * onda(2)); mais(pe, 0.75); }
    mais(cintura, 0.02, -0.4, 0.2 + 0.04 * onda(0.5)); mais(pescoco, 0.02, -0.52, -0.1);
    mais(bracoE, 0.3, 0, 0.42 + 0.1 * onda(0)); mais(cotoveloE, 0.1);
  }

  const NA_MAO = V(0, -0.16, 0), UM = V(1, 1, 1), BAIXO = V(0, -1, 0), DEITADO = new T.Quaternion().setFromEuler(new T.Euler(Math.PI / 2 - 0.3, 0, 0));
  const noChao = new T.Matrix4(), paraMao = new T.Matrix4(), lugar = V(0, 0, 0), tamanho = V(1, 1, 1), giroU = new T.Quaternion();
  /** Põe o cajado deitado debaixo dela, com o cristal para a frente, e a mão direita segurando nele. */
  function montarNoCajado(): void {
    const v = Math.min(1, voo); todo.updateMatrix();
    lugar.set(0, corpo.position.y - 0.055, 0.03).applyMatrix4(todo.matrix); lugar.z -= 0.02; noChao.compose(lugar, DEITADO, UM);
    raiz.updateMatrixWorld(true);
    // O braço inteiro aponta para o cajado, logo à frente do quadril.
    lugar.set(0.012, 0.23, 0).applyMatrix4(noChao); tronco.worldToLocal(raiz.localToWorld(lugar)).sub(bracoD.position).normalize();
    bracoD.quaternion.slerp(giroU.setFromUnitVectors(BAIXO, lugar), v); cotoveloD.rotation.x *= 1 - v; raiz.updateMatrixWorld(true);
    paraMao.copy(cotoveloD.matrixWorld).invert().multiply(raiz.matrixWorld).multiply(noChao).decompose(lugar, giroU, tamanho);
    cajado.position.lerpVectors(NA_MAO, lugar, v); cajado.quaternion.slerp(giroU, v);
  }

  /** Avança a animação. */
  function animar(dt: number): void {
    t += dt; anda += ((estado.andando && estado.queda < 0 ? 1 : 0) - anda) * Math.min(1, dt * 7);
    // Rápida demais para andar com graça, ela voa: as pernas param de dar passos e o corpo desliza.
    voo = Math.max(0, molaVoo(estado.voando && estado.queda < 0 ? 1 : 0, dt)); pisa = anda * Math.max(0, 1 - voo);
    // A passada acompanha a rapidez dela, para o pé apoiado não patinar no chão.
    passo += dt * T.MathUtils.lerp(T.MathUtils.clamp(estado.rapidez * 1.7, 6, 18) * anda, 3, Math.min(1, voo));
    // O quanto ela virou neste quadro: a capa, o cabelo e o chapéu ficam para trás e depois alcançam.
    const giro = raiz.rotation.y, virou = Math.atan2(Math.sin(giro - giroAntes), Math.cos(giro - giroAntes)) / Math.max(dt, 0.001); giroAntes = giro;
    vira += (T.MathUtils.clamp(-virou * 0.15, -1, 1) - vira) * Math.min(1, dt * 7);
    const s = Math.sin(passo), respira = Math.sin(t * 2.2);

    // A passada é feita só de curvas lisas, sem quina: qualquer quina aqui vira um tranco no corpo todo.
    let soma = 0;
    for (const { coxa, canela, pe, lado } of pernas) {
      const f = passo + (lado > 0 ? Math.PI : 0), frente = Math.sin(f), vem = (0.5 + 0.5 * Math.cos(f + 0.5)) ** 2, sai = (0.5 - 0.5 * frente) ** 3, solta = lado > 0 ? 1 - anda : 0;
      const q = -(0.08 + 0.6 * frente) * pisa - 0.16 * solta, j = (0.1 + 1.2 * vem) * pisa + 0.3 * solta, p = (0.75 * sai - 0.12 * (0.5 + 0.5 * frente) ** 2 - (q + j) * (1 - vem) * 0.85) * pisa - 0.1 * solta;
      // Os pés caem quase numa linha só, um na frente do outro.
      coxa.rotation.set(q, (1 - anda) * 0.18 * lado, (0.03 * (1 - anda) - 0.065 * pisa) * lado); canela.rotation.x = j; pe.rotation.x = p;
      const giraPe = q + j + p, sola = SOLA * Math.cos(giraPe) + 0.11 * Math.sin(giraPe) * suave(-0.1, 0.5, giraPe);
      soma += Math.exp(28 * (COXA * Math.cos(q) + CANELA * Math.cos(q + j) + sola));
    }
    // O quadril apoia no pé mais baixo; a troca de um pé para o outro é gradual.
    const quadril = Math.log(soma) / 28 - 0.012 + 0.04 * pisa * s * s, meio = Math.sin(passo * 2 - 0.9), lento = Math.sin(t * 0.8) * (1 - anda);
    corre = Math.max(0, anda - 0.02); capaV = molaCapa(corre * (0.85 - 0.15 * voo), dt); cabeloV = molaCabelo(corre * (0.8 - 0.1 * voo) + meio * 0.09 * pisa, dt); ladoV = molaLado(vira + s * 0.2 * pisa + lento * 0.08, dt);
    for (const { coxa, lado } of pernas) coxa.position.set(0.06 * lado - 0.03 * s * pisa + lento * 0.012, quadril - 0.012 * s * lado * pisa, -0.02 * s * lado * pisa);
    // Quadril: balança de lado e acompanha a perna que avança.
    corpo.position.set(-0.03 * s * pisa + lento * 0.012, quadril + respira * 0.003, 0);
    corpo.rotation.set(0.05 * pisa, s * 0.2 * pisa, -0.1 * s * pisa + 0.06 * (1 - anda) + lento * 0.04 + vira * 0.12 * anda); corpo.scale.set(1, 1, 1);
    // Tronco: ereto e de peito aberto, compensa o quadril com pouco giro e um instante de atraso.
    const contra = Math.sin(passo - 0.35);
    cintura.rotation.set(0.01 + molaTronco(meio * 0.025 * pisa, dt) + respira * 0.01, -contra * 0.32 * pisa - lento * 0.05, 0.12 * contra * pisa - 0.07 * (1 - anda) - lento * 0.06 + vira * 0.06 * anda);
    // A cabeça compensa o tronco: o olhar fica firme enquanto o corpo gira.
    pescoco.rotation.set(-0.3 - 0.05 * pisa + molaCabeca(-meio * 0.03 * pisa, dt) + Math.sin(t * 1.1) * 0.015, Math.sin(t * 0.7) * 0.1 * (1 - anda) + (contra * 0.32 - s * 0.2) * 0.9 * pisa, -0.03 * contra * pisa - vira * 0.06 + 0.04 * (1 - anda) + lento * 0.05);
    // Cada braço avança com a perna do lado oposto, comprido e solto; o antebraço chega um pouco depois.
    const atraso = Math.sin(passo - 0.8);
    bracoE.rotation.set((-contra * 0.55 + 0.02) * pisa - 0.12 * (1 - anda), -0.15 * contra * pisa, 0.34 - 0.08 * pisa + Math.sin(t * 1.8) * 0.02);
    cotoveloE.rotation.set(-0.32 - (0.12 + 0.24 * atraso) * pisa, 0, -0.12);
    bracoD.rotation.set((-0.12 + contra * 0.2) * pisa - 0.35 * (1 - anda), 0, -0.44 - 0.03 * atraso * pisa); cotoveloD.rotation.x = -(0.55 - 0.1 * atraso) * pisa;
    cajado.rotation.set(-bracoD.rotation.x - cotoveloD.rotation.x + 0.1 + (0.14 + 0.05 * Math.sin(passo - 1.1)) * pisa, 0, 0.6 + 0.3 * pisa);
    voar();
    balanco.forEach(({ g, peso, fase }) => { g.rotation.set((0.05 + 0.24 * cabeloV + Math.sin(passo * 2 - 1.2 + fase * 0.3) * 0.05 * anda) * (peso > 0.9 ? 1 : 0.35), 0, (ladoV * 0.3 + Math.sin(t * 1.9 + fase * 0.8) * 0.02) * peso); });
    vento.value.set(ladoV * 0.3, 0.34 * cabeloV, passo, 0.25 + anda);
    livro.position.set(0.42 + Math.sin(t * 0.9) * 0.02, 0.95 + 0.3 * voo + Math.sin(t * 1.7) * 0.04, 0.12 - 0.12 * anda - 0.2 * voo);
    capaE.rotation.y = 0.45; capaD.rotation.y = -0.45 - Math.max(0, Math.sin(t * 0.8)) ** 20 * 0.4; livro.rotation.set(-0.85, -0.25, 0);
    cristal.rotation.y = t * 1.4; cristal.position.y = Math.sin(t * 2.3) * 0.012;
    cacos.forEach((c) => { const a = t * 1.8 + (c.userData["fase"] as number); c.position.set(Math.cos(a) * 0.1, Math.sin(a * 2) * 0.03, Math.sin(a) * 0.1); });
    for (const { m, base, forca } of materiais) { m.emissive.copy(base); m.emissiveIntensity = forca; }

    clarao.value = 0;
    piscar -= dt; const fechado = piscar < 0.11 && estado.queda < 0;
    if (piscar < 0) piscar = 2 + Math.random() * 2.5;
    expressao(fechado ? "piscando" : "aberto");

    // Mirar: ela aponta o cajado; a mão livre se abre para o lado e a capa sopra para trás a cada tiro.
    ergue += ((estado.mirando && estado.queda < 0 ? 1 : 0) - ergue) * Math.min(1, dt * 12);
    let tranco = 0, estouro = 0;
    if (estado.conjura >= 0) {
      estado.conjura += dt / 0.3; const c = estado.conjura;
      tranco = Math.sin(Math.min(1, c) * Math.PI); estouro = Math.max(0, 1 - c * 1.6);
      runas.material.opacity = 0.55 * (c < 0.15 ? c / 0.15 : Math.max(0, 1 - (c - 0.15) / 0.85)); runas.scale.setScalar(0.8 + c * 0.7); runas.rotation.z += dt * 2;
      if (c >= 1) { estado.conjura = -1; runas.material.opacity = 0; }
    }
    sopro += (tranco - sopro) * Math.min(1, dt * 14);
    // Sentada no cajado, ela não o ergue: atira de onde está.
    const aponta = ergue * Math.max(0, 1 - voo);
    if (aponta > 0.001) {
      bracoD.rotation.x = T.MathUtils.lerp(bracoD.rotation.x, -1.35 + tranco * 0.18, aponta); bracoD.rotation.z = -0.5 + 0.2 * aponta; cotoveloD.rotation.x *= 1 - aponta;
      cajado.rotation.x = -bracoD.rotation.x - cotoveloD.rotation.x + 0.1 + 0.62 * aponta - tranco * 0.25; cajado.rotation.z = -bracoD.rotation.z + 0.1;
      bracoE.rotation.z += 0.45 * aponta * (1 - anda * 0.6); corpo.rotation.x -= 0.05 * aponta + 0.05 * tranco;
    }
    aura.scale.setScalar(0.42 + estouro * 0.5 + Math.sin(t * 4) * 0.03); cristalM.emissiveIntensity = 1.5 + estouro * 2.5;

    if (estado.dano >= 0) {
      estado.dano += dt / 0.4; const d = estado.dano, k = Math.sin(Math.min(1, d) * Math.PI);
      corpo.scale.set(1 + k * 0.07, 1 - k * 0.08, 1 + k * 0.07); corpo.rotation.x -= k * 0.3; pescoco.rotation.x -= k * 0.15;
      if (d < 0.35) clarao.value = 0.6;
      if (d < 0.35) for (const { m } of materiais) { m.emissive.setScalar(0.9); m.emissiveIntensity = 1; }
      if (d < 0.7) expressao("dor");
      if (d >= 1) estado.dano = -1;
    }

    // Cair: ajoelha e senta, a cabeça pende e as estrelinhas giram.
    const q = estado.queda; if (q >= 0.35) expressao("tonto"); tontura.visible = q >= 0.5;
    if (q >= 0) {
      estado.queda = Math.min(estado.queda + dt / 0.9, 3); const k = Math.min(1, q / 0.35), quica = q > 0.35 && q < 0.6 ? Math.sin(((q - 0.35) / 0.25) * Math.PI) * 0.04 : 0;
      corpo.position.y = T.MathUtils.lerp(quadril, 0.1, k) + quica; corpo.rotation.set(-0.25 * k, 0, 0); cintura.rotation.set(0, 0, 0); pescoco.rotation.x = 0.1 * k - 0.3 * (1 - k); pescoco.rotation.y = 0; pescoco.rotation.z = Math.sin(t * 3) * 0.07 * k;
      for (const { coxa, canela, pe, lado } of pernas) { coxa.position.set(0.08 * lado, T.MathUtils.lerp(quadril, 0.08, k), 0.04 * k); coxa.rotation.set(-1.5 * k, 0.14 * lado * k, 0); canela.rotation.x = (lado > 0 ? 0.1 : 0.35) * k; pe.rotation.x = -0.15 * k; if (lado < 0) coxa.rotation.x -= 0.2 * k; }
      cotoveloE.rotation.x = -0.2; cotoveloD.rotation.x = 0;
      bracoD.rotation.set(-0.3 * k, 0, -0.5 - 0.6 * k); cajado.rotation.set(0.3 * k, 0, 0.62 + 1.1 * k); bracoE.rotation.set(-0.3 * k, 0, 0.42 + 0.5 * k);
      livro.position.set(0.45, 0.95 - 0.87 * k, 0.15); livro.rotation.set((-Math.PI / 2) * k - 0.85 * (1 - k), -0.25, 0); tontura.rotation.y = t * 4;
    }
    if (voo > 0.001) montarNoCajado();
    medir(); cone.mover(); saia.mover(); capa.mover(); const fim = linha[24]; if (fim) pingente.position.copy(fim.c); pingente.rotation.x = -chapeu.rotation.x - pescoco.rotation.x;
  }
  return { raiz, estado, animar, luz, rostos: Object.values(rostos) };
}
