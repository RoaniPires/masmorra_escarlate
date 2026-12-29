import * as T from "three";

/*
 * O arcanista, herói do jogo. Chibi de propósito: cabeça enorme, sombreado em faixas e contorno escuro,
 * para destoar do mundo realista e sombrio da Tormenta. Um só na tela, então pode ter detalhe.
 */

const faixas = new T.DataTexture(new Uint8Array([70, 150, 255]), 3, 1, T.RedFormat);
faixas.minFilter = faixas.magFilter = T.NearestFilter; faixas.needsUpdate = true;
const materiais: T.MeshToonMaterial[] = [];
function toon(cor: string, cores = false) {
  const m = new T.MeshToonMaterial({ color: cor, gradientMap: faixas, vertexColors: cores });
  // Luz de contorno azulada: destaca o herói contra o vermelho da arena.
  m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace("#include <opaque_fragment>", "float rim_ = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 4.);\noutgoingLight += vec3(.5, .7, 1.) * rim_ * .22;\noutgoingLight *= .74;\n#include <opaque_fragment>"); };
  m.customProgramCacheKey = () => "toon-rim"; materiais.push(m); return m;
}
const direcao = (az: number, el: number) => new T.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
/** Um tubo que afina ao longo de uma curva; com "fora", fica achatado como mecha de cabelo. */
function tubo(pts: T.Vector3[], larg: (t: number) => number, partes = 14, lados = 8, fora?: (c: T.Vector3) => T.Vector3, achata = 1, tinta?: (t: number, c: T.Color) => void) {
  const curva = new T.CatmullRomCurve3(pts); const g = new T.TubeGeometry(curva, partes, 1, lados, false);
  const pos = g.getAttribute("position"), cores = new Float32Array(pos.count * 3), c = new T.Vector3(), o = new T.Vector3(), cor = new T.Color();
  for (let k = 0; k < pos.count; k++) {
    const t = Math.floor(k / (lados + 1)) / partes; curva.getPointAt(t, c); o.fromBufferAttribute(pos, k).sub(c);
    if (fora) { const f = fora(c).normalize(); o.addScaledVector(f, o.dot(f) * (achata - 1)); }
    o.multiplyScalar(larg(t)).add(c); pos.setXYZ(k, o.x, Math.max(o.y, 0.002), o.z);
    if (tinta) { tinta(t, cor); cor.toArray(cores, k * 3); }
  }
  if (tinta) g.setAttribute("color", new T.BufferAttribute(cores, 3));
  g.deleteAttribute("uv"); g.computeVertexNormals(); return g;
}
const liso = (cor: string, extra: T.MeshBasicMaterialParameters = {}) => new T.MeshBasicMaterial({ color: cor, ...extra });

const contornos = new Map<number, T.MeshBasicMaterial>();
function materialContorno(esp: number) {
  let m = contornos.get(esp);
  if (!m) {
    m = new T.MeshBasicMaterial({ color: "#1c1220", side: T.BackSide });
    m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace("#include <begin_vertex>", `vec3 transformed = position + normal * ${esp.toFixed(4)};`); };
    m.customProgramCacheKey = () => "contorno" + esp; contornos.set(esp, m);
  }
  return m;
}
function peca(g: T.BufferGeometry, m: T.Material, esp = 0.012) {
  const malha = new T.Mesh(g, m); malha.castShadow = true;
  if (esp > 0) malha.add(new T.Mesh(g, materialContorno(esp)));
  return malha;
}
function em<O extends T.Object3D>(o: O, x: number, y: number, z: number): O {
  o.position.set(x, y, z);
  return o;
}

const PELE = "#ffd9c4", MANTO = "#2f56b8", MANTO_ESCURO = "#1f3a86", OURO = "#f0bf4c", CREME = "#f6ecda", COURO = "#6b4330", CRISTAL = "#5ff2ff";

/** O rosto é desenhado numa textura que veste a frente da cabeça, como nos jogos de anime. */
type Expressao = "aberto" | "piscando" | "dor" | "tonto";
const AZ = 0.9, TETA0 = 0.5, TETA = 1.7;
const px = (az: number) => ((az + AZ) / (2 * AZ)) * 1024, py = (el: number) => ((Math.PI / 2 - el - TETA0) / TETA) * 1024;
function desenharRosto(expr: Expressao) {
  const tela = document.createElement("canvas"); tela.width = tela.height = 1024; const g = tela.getContext("2d");
  if (!g) return new T.CanvasTexture(tela);
  g.lineCap = g.lineJoin = "round";
  const tinta = "#1b1d3d";
  // Bochechas coradas com os risquinhos.
  for (const l of [-1, 1]) {
    const x = px(0.64 * l), y = py(-0.34);
    g.save(); g.filter = "blur(10px)"; g.fillStyle = "rgba(255,110,140,.55)"; g.beginPath(); g.ellipse(x, y, 52, 26, 0, 0, 7); g.fill(); g.restore();
    g.strokeStyle = "rgba(255,255,255,.75)"; g.lineWidth = 4; for (let i = -1; i <= 1; i++) { g.beginPath(); g.moveTo(x + i * 20 + 6, y - 12); g.lineTo(x + i * 20 - 6, y + 12); g.stroke(); }
  }
  for (const l of [-1, 1]) {
    const cx = px(0.36 * l), cy = py(-0.1);
    g.save(); g.translate(cx, cy); g.scale(1.45, 1.45); g.translate(-cx, -cy);
    g.strokeStyle = tinta; g.fillStyle = tinta;
    if (expr === "aberto") {
      g.fillStyle = "#fff"; g.beginPath(); g.ellipse(cx, cy + 6, 70, 86, 0, 0, 7); g.fill();
      const iris = g.createLinearGradient(0, cy - 70, 0, cy + 92); iris.addColorStop(0, "#0a2f5e"); iris.addColorStop(0.45, "#127fb8"); iris.addColorStop(0.8, "#38d8f0"); iris.addColorStop(1, "#b5fbff");
      g.save(); g.beginPath(); g.ellipse(cx, cy + 6, 70, 86, 0, 0, 7); g.clip();
      g.fillStyle = iris; g.beginPath(); g.ellipse(cx, cy + 14, 60, 80, 0, 0, 7); g.fill();
      g.strokeStyle = "#06264a"; g.lineWidth = 6; g.stroke();
      g.fillStyle = "#04182e"; g.beginPath(); g.ellipse(cx, cy + 4, 25, 40, 0, 0, 7); g.fill();
      g.strokeStyle = "rgba(180,255,255,.7)"; g.lineWidth = 5; g.beginPath(); g.ellipse(cx, cy + 22, 42, 52, 0, 0.35, Math.PI - 0.35); g.stroke();
      g.fillStyle = "rgba(10,30,70,.45)"; g.fillRect(cx - 80, cy - 90, 160, 40);
      g.restore();
      g.fillStyle = "#fff"; g.beginPath(); g.ellipse(cx - 22 * l, cy - 26, 19, 25, -0.3 * l, 0, 7); g.fill();
      g.beginPath(); g.ellipse(cx + 24 * l, cy + 44, 9, 9, 0, 0, 7); g.fill();
      g.beginPath(); g.ellipse(cx + 8 * l, cy - 50, 5, 5, 0, 0, 7); g.fill();
      // Cílios de cima, grossos, com a pontinha para fora.
      g.strokeStyle = tinta; g.lineWidth = 15; g.beginPath(); g.moveTo(cx - 74 * l, cy - 22); g.quadraticCurveTo(cx - 10 * l, cy - 112, cx + 76 * l, cy - 44); g.stroke();
      g.lineWidth = 9; g.beginPath(); g.moveTo(cx + 72 * l, cy - 46); g.quadraticCurveTo(cx + 92 * l, cy - 56, cx + 100 * l, cy - 80); g.stroke();
      g.beginPath(); g.moveTo(cx + 64 * l, cy - 30); g.lineTo(cx + 92 * l, cy - 36); g.stroke();
      g.lineWidth = 5; g.beginPath(); g.moveTo(cx + 54 * l, cy + 72); g.quadraticCurveTo(cx + 20 * l, cy + 94, cx - 10 * l, cy + 92); g.stroke();
    } else if (expr === "piscando") {
      g.lineWidth = 13; g.beginPath(); g.moveTo(cx - 64, cy + 8); g.quadraticCurveTo(cx, cy + 42, cx + 64, cy + 8); g.stroke();
      g.lineWidth = 7; g.beginPath(); g.moveTo(cx + 60 * l, cy + 10); g.lineTo(cx + 84 * l, cy - 4); g.stroke();
    } else if (expr === "dor") {
      g.lineWidth = 14; g.beginPath(); g.moveTo(cx - 50 * l, cy - 40); g.lineTo(cx + 40 * l, cy + 6); g.lineTo(cx - 50 * l, cy + 48); g.stroke();
    } else {
      g.lineWidth = 14; g.beginPath(); g.moveTo(cx - 44, cy - 44); g.lineTo(cx + 44, cy + 44); g.moveTo(cx + 44, cy - 44); g.lineTo(cx - 44, cy + 44); g.stroke();
    }
    g.restore();
  }
  // Boca.
  const mx = px(0), my = py(-0.37);
  g.translate(mx, my); g.scale(1.3, 1.3); g.translate(-mx, -my);
  g.strokeStyle = "#3a1420"; g.lineWidth = 5;
  if (expr === "aberto" || expr === "piscando") {
    // Sorriso fechado, de linha só, com as pontinhas para cima.
    g.lineWidth = 6; g.strokeStyle = "#5a2030";
    g.beginPath(); g.moveTo(mx - 26, my - 6); g.quadraticCurveTo(mx - 13, my + 10, mx, my + 2); g.quadraticCurveTo(mx + 13, my + 10, mx + 26, my - 6); g.stroke();
  } else {
    g.beginPath(); g.moveTo(mx - 30, my + 6); for (let i = 1; i <= 4; i++) g.lineTo(mx - 30 + i * 15, my + (i % 2 ? -6 : 6)); g.stroke();
  }
  const tex = new T.CanvasTexture(tela); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4; return tex;
}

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

/** Monta o boneco. "animar" avança as animações conforme "estado". */
export function montarBoneco() {
  const raiz = new T.Group();
  const corpo = new T.Group(); raiz.add(corpo);

  // Botas: ficam no chão, fora do corpo, para poderem andar.
  // Sapatos de bico enrolado, de mago.
  const sapato = tubo([new T.Vector3(0, 0.035, -0.07), new T.Vector3(0, 0.045, 0.0), new T.Vector3(0, 0.035, 0.08), new T.Vector3(0, 0.06, 0.15), new T.Vector3(0, 0.1, 0.15)], (t) => 0.058 * (1 - t) ** 0.8 + 0.006, 20, 12);
  const pes = [-1, 1].map((l) => { const p = peca(sapato, toon("#4a2f3e"), 0.01); p.scale.set(1.05, 0.9, 1); const g = em(new T.Group().add(p), 0.085 * l, 0, 0.02); const fivela = peca(new T.BoxGeometry(0.04, 0.03, 0.01), toon(OURO), 0.004); fivela.position.set(0, 0.065, 0.045); fivela.rotation.x = -0.4; g.add(fivela); return g; });
  raiz.add(...pes);

  // O manto, com a barra ondulada e a faixa dourada.
  const perfil = [[0.255, 0.07], [0.25, 0.1], [0.215, 0.22], [0.165, 0.36], [0.13, 0.44], [0.08, 0.48], [0.001, 0.49]].map(([r, y]) => new T.Vector2(r, y));
  const manto = new T.LatheGeometry(perfil, 36);
  const pm = manto.getAttribute("position");
  for (let i = 0; i < pm.count; i++) {
    const x = pm.getX(i), y = pm.getY(i), z = pm.getZ(i), a = Math.atan2(x, z);
    const dobra = 1 + Math.sin(a * 9 + Math.sin(a * 3)) * 0.035 * Math.max(0, Math.min(1, (0.36 - y) / 0.26));
    if (y < 0.11) { const k = dobra * (1 + Math.sin(a * 9 + Math.sin(a * 3)) * 0.02); pm.setXYZ(i, x * k, y + Math.sin(a * 9 + 1) * 0.012, z * k); } else pm.setXYZ(i, x * dobra, y, z * dobra);
  }
  manto.computeVertexNormals();
  const mantoM = toon(MANTO); mantoM.side = T.DoubleSide;
  corpo.add(peca(manto, mantoM, 0.014));
  const barraG = new T.TorusGeometry(0.25, 0.015, 8, 72); const pb = barraG.getAttribute("position");
  for (let i = 0; i < pb.count; i++) { const x = pb.getX(i), y = pb.getY(i), z = pb.getZ(i), a = Math.atan2(y, x) + Math.PI / 2, k = 1 + Math.sin(-a * 9 + Math.sin(-a * 3)) * 0.054; pb.setXYZ(i, x * k, y * k, z + Math.sin(-a * 9 + 1) * 0.012); }
  barraG.computeVertexNormals(); const barra = peca(barraG, toon(OURO), 0.008); barra.rotation.x = Math.PI / 2; barra.position.y = 0.083; corpo.add(barra);
  // A capinha sobre os ombros, com um broche de cristal.
  const capa = new T.LatheGeometry([[0.09, 0.5], [0.15, 0.47], [0.205, 0.41], [0.235, 0.35], [0.24, 0.33]].map(([r, y]) => new T.Vector2(r, y)), 48);
  const pk = capa.getAttribute("position");
  for (let i = 0; i < pk.count; i++) { const x = pk.getX(i), y = pk.getY(i), z = pk.getZ(i), a = Math.atan2(x, z), f = 1 + Math.sin(a * 8) * 0.06 * Math.max(0, (0.47 - y) / 0.14); pk.setXYZ(i, x * f, y + (y < 0.34 ? Math.sin(a * 8) * 0.01 : 0), z * f); }
  capa.computeVertexNormals(); const capaMat = toon(MANTO_ESCURO); capaMat.side = T.DoubleSide; corpo.add(peca(capa, capaMat, 0.012));
  const broche = peca(new T.TorusGeometry(0.03, 0.009, 6, 16), toon(OURO), 0.005); broche.position.set(0, 0.425, 0.17); broche.rotation.x = -0.5; corpo.add(broche);
  const gema = new T.Mesh(new T.OctahedronGeometry(0.024, 0), liso(CRISTAL)); gema.position.set(0, 0.425, 0.175); corpo.add(gema);
  // Abertura da frente do manto: uma faixa escura com botões dourados.
  const frente = peca(new T.BoxGeometry(0.05, 0.3, 0.02), toon(MANTO_ESCURO), 0.006); frente.position.set(0, 0.24, 0.205); frente.rotation.x = -0.27; corpo.add(frente);
  for (const y of [0.17, 0.26, 0.35]) { const b = peca(new T.SphereGeometry(0.014, 8, 6), toon(OURO), 0); b.position.set(0, y, 0.225 - (y - 0.17) * 0.28); corpo.add(b); }
  const cinto = peca(new T.TorusGeometry(0.162, 0.02, 8, 32), toon(COURO), 0.008); cinto.rotation.x = Math.PI / 2; cinto.position.y = 0.355; cinto.scale.set(1, 1, 1); corpo.add(cinto);
  // Um frasco de poção pendurado no cinto.
  const frasco = em(new T.Group(), -0.15, 0.3, 0.09); frasco.rotation.set(0.2, -0.7, 0.15); corpo.add(frasco);
  frasco.add(peca(new T.SphereGeometry(0.038, 14, 10), liso("#c46bff"), 0.006));
  const gargalo = peca(new T.CylinderGeometry(0.014, 0.016, 0.04, 10), liso("#d9f6ff"), 0.005); gargalo.position.y = 0.045; frasco.add(gargalo);
  const rolha = peca(new T.CylinderGeometry(0.017, 0.015, 0.02, 10), toon("#a0703c"), 0.004); rolha.position.y = 0.072; frasco.add(rolha);
  const reflexo = new T.Mesh(new T.SphereGeometry(0.01, 8, 6), liso("#ffffff")); reflexo.position.set(0.016, 0.016, 0.028); frasco.add(reflexo);
  const bolsa = peca(new T.BoxGeometry(0.07, 0.07, 0.04), toon("#8a5a3c"), 0.008); bolsa.position.set(0.14, 0.31, 0.1); bolsa.rotation.y = 0.9; corpo.add(bolsa);

  // Cachecol creme, com a ponta que balança.
  const gola = peca(new T.TorusGeometry(0.1, 0.045, 10, 24), toon(CREME), 0.01); gola.rotation.x = Math.PI / 2; gola.position.y = 0.47; corpo.add(gola);
  const pontas: T.Group[] = []; let elo: T.Object3D = corpo;
  for (let i = 0; i < 3; i++) {
    const g = em(new T.Group(), i ? 0 : 0.07, i ? -0.09 : 0.45, i ? 0 : -0.09);
    const tira = peca(new T.BoxGeometry(0.065 - i * 0.008, 0.1, 0.02), toon(CREME), 0.007); tira.position.y = -0.045; g.add(tira);
    if (i === 2) { const franja = peca(new T.BoxGeometry(0.05, 0.02, 0.022), toon(OURO), 0.005); franja.position.y = -0.1; g.add(franja); }
    elo.add(g); pontas.push(g); elo = g;
  }

  // Braços: mangas largas e mãozinhas.
  const fazerBraco = (l: number) => {
    const ombro = em(new T.Group(), 0.13 * l, 0.42, 0);
    const mangaG = new T.CylinderGeometry(0.042, 0.082, 0.2, 18, 3, true); const pg = mangaG.getAttribute("position");
    for (let k = 0; k < pg.count; k++) { const x = pg.getX(k), y = pg.getY(k), z = pg.getZ(k), f = 1 + Math.sin(Math.atan2(x, z) * 5) * 0.08 * (0.1 - y) * 5; pg.setXYZ(k, x * f, y, z * f); }
    mangaG.computeVertexNormals(); const manga = peca(mangaG, mantoM, 0.01); manga.position.y = -0.1; ombro.add(manga);
    const punho = peca(new T.TorusGeometry(0.07, 0.012, 6, 18), toon(OURO), 0.005); punho.rotation.x = Math.PI / 2; punho.position.y = -0.195; ombro.add(punho);
    const mao = peca(new T.SphereGeometry(0.048, 16, 12), toon(PELE), 0.008); mao.position.y = -0.23; mao.scale.set(1, 0.95, 0.85); ombro.add(mao);
    const dedao = peca(new T.SphereGeometry(0.02, 10, 8), toon(PELE), 0.006); dedao.position.set(-0.035 * l, -0.215, 0.03); dedao.scale.set(1, 1.4, 1); ombro.add(dedao);
    ombro.rotation.z = 0.32 * l; corpo.add(ombro); return { ombro, mao };
  };
  const bracoE = fazerBraco(1), bracoD = fazerBraco(-1);

  // Cajado na mão direita, com o cristal que solta os tiros.
  const cajado = em(new T.Group(), 0, -0.23, 0); bracoD.ombro.add(cajado);
  const haste = peca(new T.CylinderGeometry(0.017, 0.021, 0.95, 10), toon("#7a4c2c"), 0.008); haste.position.y = 0.18; cajado.add(haste);
  const espiral: T.Vector3[] = []; for (let i = 0; i <= 48; i++) espiral.push(new T.Vector3(Math.sin(i * 0.65) * 0.021, 0.12 + i * 0.006, Math.cos(i * 0.65) * 0.021));
  cajado.add(peca(tubo(espiral, () => 0.007, 96, 6), toon("#3d2a1e"), 0));
  const garra = new T.Group(); garra.position.y = 0.66; cajado.add(garra);
  for (let i = 0; i < 3; i++) { const g = peca(new T.ConeGeometry(0.018, 0.13, 6), toon(OURO), 0.005); const a = (i / 3) * Math.PI * 2; g.position.set(Math.sin(a) * 0.05, 0.05, Math.cos(a) * 0.05); g.rotation.set(Math.cos(a) * 0.5, 0, -Math.sin(a) * 0.5); garra.add(g); }
  // Duas fitas presas logo abaixo do cristal, que voam quando ele anda.
  const fitas: T.Group[][] = [-1, 1].map((l) => { const lista: T.Group[] = []; let pai: T.Object3D = garra; for (let i = 0; i < 3; i++) { const f = em(new T.Group(), i ? 0 : 0.03 * l, i ? -0.07 : -0.02, 0); const tira = peca(new T.BoxGeometry(0.03, 0.075, 0.006), toon(i === 2 ? CRISTAL : CREME), 0.004); tira.position.y = -0.035; f.add(tira); pai.add(f); lista.push(f); pai = f; } return lista; });
  const anel = peca(new T.TorusGeometry(0.035, 0.012, 6, 16), toon(OURO), 0.005); anel.rotation.x = Math.PI / 2; garra.add(anel);
  const cristal = new T.Mesh(new T.OctahedronGeometry(0.06, 0), liso(CRISTAL)); cristal.scale.set(1, 1.5, 1); cristal.position.y = 0.1; garra.add(cristal);
  const aura = new T.Mesh(new T.SphereGeometry(0.13, 16, 12), liso(CRISTAL, { transparent: true, opacity: 0.25, blending: T.AdditiveBlending, depthWrite: false })); aura.position.y = 0.1; garra.add(aura);
  // A lanterna não entra no boneco: quem o desenha a põe direto na cena (veja arcanista.ts).
  const luz = new T.PointLight("#bfe6ff", 0, 13, 1.6);

  // Cabeça: metade da altura, como manda o chibi.
  const cabeca = em(new T.Group(), 0, 0.47, 0); corpo.add(cabeca);
  const C = new T.Vector3(0, 0.235, 0), R = 0.265;
  // Bochechas mais cheias embaixo e o rosto levemente achatado: tira a cara de bola.
  const amassar = (g: T.BufferGeometry) => {
    const p = g.getAttribute("position"), d = new T.Vector3();
    for (let i = 0; i < p.count; i++) {
      d.fromBufferAttribute(p, i); const r = d.length(); d.normalize();
      const k = 1 + 0.06 * Math.exp(-(((d.y + 0.3) / 0.28) ** 2)) * (1 - 0.4 * Math.max(0, d.z)) - 0.04 * Math.max(0, d.z) ** 3 * (1 - Math.abs(d.y)) - 0.05 * Math.max(0, -d.y - 0.6);
      p.setXYZ(i, d.x * r * k, d.y * r * k, d.z * r * k);
    }
    g.computeVertexNormals(); return g;
  };
  const rosto = peca(amassar(new T.SphereGeometry(R, 40, 30)), toon(PELE), 0.013); rosto.position.copy(C); rosto.scale.set(1.04, 0.96, 1); cabeca.add(rosto);
  const rostos = { aberto: desenharRosto("aberto"), piscando: desenharRosto("piscando"), dor: desenharRosto("dor"), tonto: desenharRosto("tonto") };
  const faceM = new T.MeshToonMaterial({ map: rostos.aberto, emissiveMap: rostos.aberto, emissive: "#ffffff", emissiveIntensity: 0.35, gradientMap: faixas, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const face = new T.Mesh(amassar(new T.SphereGeometry(R * 1.003, 48, 40, Math.PI / 2 - AZ, 2 * AZ, TETA0, TETA)), faceM); face.renderOrder = 1; rosto.add(face);
  const expressao = (e: Expressao) => { if (faceM.map !== rostos[e]) { faceM.map = faceM.emissiveMap = rostos[e]; } };
  // Orelhas pontudas de elfo, saindo do cabelo.
  const orelhas = [-1, 1].map((l) => {
    const o = new T.Group(); o.position.copy(C).addScaledVector(direcao(1.5 * l, -0.05), R * 0.95); cabeca.add(o);
    const ponta = new T.Vector3(l, 0.28, -0.35).normalize();
    const casca = peca(new T.ConeGeometry(0.055, 0.21, 14), toon(PELE), 0.009); casca.scale.set(1, 1, 0.45); casca.position.y = 0.09;
    const dentro = new T.Mesh(new T.ConeGeometry(0.032, 0.14, 10), toon("#f2a0a4")); dentro.scale.set(1, 1, 0.3); dentro.position.set(0, 0.07, 0.016);
    const eixo = new T.Group(); eixo.add(casca, dentro); eixo.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), ponta); eixo.rotateY(-0.5 * l); o.add(eixo); return o;
  });
  // Cabelo lilás-prateado: a nuca lisa por baixo e mechas curvas por cima, com o brilho em anel.
  const tingeCabelo = (t: number, c: T.Color) => { c.set("#a99ee0").lerp(new T.Color("#ece8ff"), Math.min(1, t * 2.5)); if (t > 0.22 && t < 0.34) c.lerp(new T.Color("#ffffff"), 0.7); if (t > 0.7) c.lerp(new T.Color("#cfc6f7"), (t - 0.7) * 2); };
  const cabeloM = toon("#ffffff", true);
  const nuca = peca(new T.SphereGeometry(R + 0.012, 28, 18, Math.PI - 0.6, Math.PI + 1.2, 0, Math.PI * 0.74), toon("#b9aeea"), 0.012); nuca.position.copy(C).add(new T.Vector3(0, 0.005, -0.012)); nuca.scale.set(1.06, 1.04, 1.04); cabeca.add(nuca);
  const topo = peca(new T.SphereGeometry(R + 0.012, 28, 10, 0, Math.PI * 2, 0, Math.PI * 0.36), toon("#c9c0f2"), 0.01); topo.position.copy(C); topo.scale.set(1.05, 1.02, 1.03); cabeca.add(topo);
  const fora = (c: T.Vector3) => c.clone().sub(C);
  const naCasca = (az: number, el: number, r: number) => C.clone().addScaledVector(direcao(az, el), r);
  const mecha = (pts: [number, number, number][], larg: number, perfil = 0.85) => cabeca.add(peca(tubo(pts.map(([a, e, r]) => naCasca(a, e, R + r)), (t) => larg * ((1 - t) ** perfil + 0.04) * (0.8 + 0.4 * Math.sin(Math.PI * Math.min(1, t * 1.6))), 16, 8, fora, 0.38, tingeCabelo), cabeloM, 0.007));
  // Franja: mechas que descem da testa e se curvam para os lados.
  for (const [a, comp] of [[-0.62, 0.9], [-0.4, 1], [-0.17, 0.85], [0.05, 1.05], [0.28, 0.9], [0.5, 1], [0.7, 0.85]] as const) {
    const curva = a * 0.25 + (a > 0 ? 0.04 : -0.04);
    mecha([[a * 0.7, 1.05, 0.015], [a * 0.85, 0.62, 0.03], [a + curva * 0.5, 0.35 - 0.1 * comp + 0.1, 0.03], [a + curva, 0.18 - 0.08 * comp, 0.022]], 0.085);
  }
  // Mechas compridas dos lados, que emolduram o rosto e enrolam na ponta.
  for (const l of [-1, 1]) {
    mecha([[0.95 * l, 1.0, 0.02], [1.08 * l, 0.4, 0.04], [1.02 * l, -0.2, 0.045], [0.86 * l, -0.58, 0.035], [0.76 * l, -0.66, 0.05]], 0.08, 0.7);
    mecha([[1.3 * l, 0.9, 0.025], [1.42 * l, 0.3, 0.05], [1.4 * l, -0.25, 0.05], [1.3 * l, -0.5, 0.06]], 0.085, 0.8);
  }
  // Atrás, mechas grossas que caem até a nuca e se abrem um pouco.
  for (let i = 0; i < 9; i++) {
    const a = 1.75 + (i / 8) * (2 * Math.PI - 3.5), abre = (a - Math.PI) * 0.12;
    mecha([[a, 1.0, 0.02], [a, 0.35, 0.05], [a + abre, -0.15, 0.07], [a + abre * 2, -0.45, 0.065]], 0.12, 0.9);
  }

  // O chapéu de arcanista: aba larga e uma ponta mole em três gomos.
  const chapeu = em(new T.Group(), 0, 0.435, -0.02); chapeu.rotation.x = -0.1; cabeca.add(chapeu);
  const aba = [[0.17, 0.04], [0.3, 0.012], [0.38, -0.025], [0.405, -0.05], [0.395, -0.06], [0.37, -0.04], [0.29, -0.005], [0.17, 0.02]].map(([r, y]) => new T.Vector2(r, y)).reverse();
  const abaG = new T.LatheGeometry(aba, 56); const pa = abaG.getAttribute("position");
  for (let i = 0; i < pa.count; i++) { const x = pa.getX(i), z = pa.getZ(i), r = Math.hypot(x, z), a = Math.atan2(x, z); if (r > 0.25) pa.setY(i, pa.getY(i) + (Math.sin(a * 5 + 0.7) * 0.014 - Math.cos(a) * 0.012) * (r - 0.25) / 0.15); }
  abaG.computeVertexNormals(); chapeu.add(peca(abaG, toon(MANTO), 0.012));
  const faixa = peca(new T.CylinderGeometry(0.205, 0.215, 0.06, 32, 1, true), toon(OURO), 0.008); faixa.position.y = 0.045; chapeu.add(faixa);
  const joia = new T.Mesh(new T.OctahedronGeometry(0.03, 0), liso(CRISTAL)); joia.position.set(0, 0.045, 0.215); joia.scale.set(1, 1.3, 0.6); chapeu.add(joia);
  const gomos: T.Group[] = []; let base: T.Object3D = chapeu, y0 = 0.01;
  for (const [i, [rb, rt, h]] of ([[0.21, 0.165, 0.17], [0.165, 0.118, 0.16], [0.118, 0.07, 0.15], [0.07, 0.016, 0.15]] as const).entries()) {
    const g = em(new T.Group(), 0, y0, 0);
    const cg = new T.CylinderGeometry(rt, rb, h, 28, 6); const pc = cg.getAttribute("position");
    for (let k = 0; k < pc.count; k++) { const x = pc.getX(k), y = pc.getY(k), z = pc.getZ(k), a = Math.atan2(x, z), f = 1 + 0.06 * Math.sin(a * 4 + y * 30 + i * 2) * Math.sin(a * 2 + i); pc.setXYZ(k, x * f, y, z * f); }
    cg.computeVertexNormals(); const c = peca(cg, toon(MANTO), 0.012); c.position.y = h / 2; g.add(c);
    if (i < 3) { const junta = peca(new T.SphereGeometry(rt * 1.02, 20, 10), toon(MANTO), 0.012); junta.position.y = h; junta.scale.y = 0.6; g.add(junta); }
    if (i === 1) {
      // Um remendo costurado: o chapéu já viu muita coisa.
      const remendo = peca(new T.BoxGeometry(0.07, 0.06, 0.012), toon("#8a63c9"), 0.005); remendo.position.set(0.105, h * 0.5, 0.06); remendo.rotation.set(0, 1.05, 0.2); g.add(remendo);
      for (let k = 0; k < 4; k++) { const ponto = new T.Mesh(new T.BoxGeometry(0.004, 0.016, 0.004), liso(CREME)); ponto.position.set(-0.03 + k * 0.02, 0.033, 0.007); remendo.add(ponto); }
    }
    base.add(g); gomos.push(g); base = g; y0 = h * 0.98;
  }
  const estrela = new T.Mesh(new T.OctahedronGeometry(0.035, 0), liso(OURO)); estrela.position.y = 0.16; base.add(estrela);

  // O grimório que flutua ao lado dele.
  const livro = em(new T.Group(), 0.47, 0.6, 0.08); raiz.add(livro);
  const capaM = toon("#7a2f6e");
  const fazerCapa = (l: number) => {
    const g = new T.Group();
    const c = peca(new T.BoxGeometry(0.13, 0.17, 0.014), capaM, 0.007); c.position.x = 0.065 * l; g.add(c);
    const canto = peca(new T.BoxGeometry(0.03, 0.03, 0.018), toon(OURO), 0); canto.position.set(0.11 * l, 0.07, 0); g.add(canto);
    const folha = new T.Mesh(new T.BoxGeometry(0.115, 0.155, 0.02), toon(CREME)); folha.position.set(0.058 * l, 0, 0.012); g.add(folha);
    livro.add(g); return g;
  };
  const capaE = fazerCapa(-1), capaD = fazerCapa(1);
  const runaPagina = new T.Mesh(new T.PlaneGeometry(0.08, 0.1), liso(CRISTAL, { transparent: true, opacity: 0.8, blending: T.AdditiveBlending, depthWrite: false })); runaPagina.position.set(0.058, 0, 0.023); capaD.add(runaPagina);
  livro.rotation.x = -0.9;

  // Círculo de runas no chão, aceso a cada conjuração.
  const runas = new T.Mesh(new T.PlaneGeometry(1, 1), liso(CRISTAL, { map: desenharRunas(), transparent: true, blending: T.AdditiveBlending, depthWrite: false, opacity: 0 }));
  runas.rotation.x = -Math.PI / 2; runas.position.y = 0.015; raiz.add(runas);

  // Estrelinhas de tontura, para quando ele cai.
  const tontura = new T.Group(); tontura.position.y = 0.55; cabeca.add(tontura); tontura.visible = false;
  for (let i = 0; i < 3; i++) { const s = new T.Mesh(new T.OctahedronGeometry(0.03, 0), liso("#ffe066")); s.scale.set(1, 1, 0.4); const a = (i / 3) * Math.PI * 2; s.position.set(Math.cos(a) * 0.2, 0, Math.sin(a) * 0.2); tontura.add(s); }

  let t = 0, passo = 0, piscar = 2, anda = 0;
  const estado = { andando: false, mirando: false, conjura: -1, dano: -1, queda: -1 };
  let ergue = 0;

  /** Avança a animação. */
  function animar(dt: number): void {
    t += dt; anda += ((estado.andando && estado.queda < 0 ? 1 : 0) - anda) * Math.min(1, dt * 8);
    passo += dt * 12 * anda;
    const s = Math.sin(passo), respira = Math.sin(t * 2.4) * 0.008;

    // Andar: gingado de pinguim, pés alternando, corpo quicando.
    pes.forEach((p, i) => { const f = i ? s : -s; p.position.z = 0.02 + f * 0.075 * anda; p.position.y = Math.max(0, i ? Math.cos(passo) : -Math.cos(passo)) * 0.05 * anda; p.rotation.x = -f * 0.4 * anda; });
    corpo.position.set(0, Math.abs(Math.cos(passo)) * 0.04 * anda + respira, 0);
    corpo.rotation.set(0.13 * anda, 0, s * 0.07 * anda); corpo.scale.set(1, 1, 1);
    cabeca.rotation.set(-0.08 * anda + Math.sin(t * 1.1) * 0.03, Math.sin(t * 0.7) * 0.08 * (1 - anda), -s * 0.05 * anda);
    bracoE.ombro.rotation.set(s * 0.6 * anda - 0.25 * (1 - anda), 0, 0.32 + 0.1 * (1 - anda) + Math.sin(t * 1.8) * 0.04);
    bracoD.ombro.rotation.set(-s * 0.25 * anda + 0.1, 0, -0.5);
    // O cajado fica ao lado do corpo, com a ponta um pouco para fora e para a frente: nunca entra na cabeça.
    cajado.rotation.set(-bracoD.ombro.rotation.x + 0.12, 0, 0.5 + 0.22);
    gomos.forEach((g, i) => { g.rotation.x = -(0.2 + i * 0.24) - 0.25 * anda + Math.sin(t * 1.4 - i * 0.6 + passo * 0.5) * (0.06 + 0.1 * anda); g.rotation.z = Math.sin(t * 1.1 - i * 0.7) * 0.08 + Math.cos(passo - i) * 0.1 * anda; });
    pontas.forEach((p, i) => { p.rotation.x = (i ? 0.2 : 0.35) + (0.5 + 0.3 * i) * anda + Math.sin(t * 3 + passo - i) * (0.08 + 0.2 * anda); p.rotation.z = Math.sin(t * 2.3 - i) * 0.1; });
    livro.position.set(0.47 + Math.sin(t * 0.9) * 0.02, 0.6 + Math.sin(t * 1.7) * 0.04, 0.08 - 0.1 * anda);
    capaE.rotation.y = 0.55; capaD.rotation.y = -0.55 + Math.max(0, Math.sin(t * 0.8)) ** 20 * 1.5;
    livro.rotation.set(-0.9, -0.3, 0);
    cristal.rotation.y = t * 1.5;
    for (const m of materiais) m.emissive.setRGB(0, 0, 0);

    // Piscar.
    piscar -= dt; const fechado = piscar < 0.11 && estado.queda < 0;
    if (piscar < 0) piscar = 2 + Math.random() * 2.5;
    expressao(fechado ? "piscando" : "aberto");
    orelhas.forEach((o, i) => { o.rotation.set(0, 0, (i ? -1 : 1) * (Math.sin(t * 0.9 + i) ** 40) * 0.25); });
    fitas.forEach((lista, j) => lista.forEach((f, i) => { f.rotation.set(0.3 * anda + Math.sin(t * 4 + passo + i + j) * (0.1 + 0.25 * anda), 0, (j ? 0.15 : -0.15) + Math.sin(t * 3 - i) * 0.08); }));

    // Mirar: enquanto ele atira, o braço fica erguido com o cajado à frente.
    ergue += ((estado.mirando && estado.queda < 0 ? 1 : 0) - ergue) * Math.min(1, dt * 12);
    // Conjurar: a cada tiro o cajado dá um tranco, o cristal estoura e o círculo acende.
    let tranco = 0, estouro = 0;
    if (estado.conjura >= 0) {
      estado.conjura += dt / 0.3; const c = estado.conjura;
      tranco = Math.sin(Math.min(1, c) * Math.PI); estouro = Math.max(0, 1 - c * 1.6);
      runas.material.opacity = 0.55 * (c < 0.15 ? c / 0.15 : Math.max(0, 1 - (c - 0.15) / 0.85)); runas.scale.setScalar(0.7 + c * 0.6); runas.rotation.z += dt * 2;
      if (c >= 1) { estado.conjura = -1; runas.material.opacity = 0; }
    }
    if (ergue > 0.001) {
      bracoD.ombro.rotation.x = -1.45 * ergue + bracoD.ombro.rotation.x * (1 - ergue) + tranco * 0.15;
      bracoD.ombro.rotation.z = -0.5 + 0.1 * ergue;
      cajado.rotation.x = -bracoD.ombro.rotation.x + 0.12 + 0.75 * ergue - tranco * 0.25;
      cajado.rotation.z = -bracoD.ombro.rotation.z + 0.22 * (1 - ergue) + 0.12 * ergue;
      corpo.rotation.x += -0.06 * ergue;
    }
    aura.scale.setScalar(1 + estouro * 1.6 + Math.sin(t * 4) * 0.08); luz.intensity = 0.6 + estouro * 2.5;

    // Levar dano: amassa, pisca branco e o chapéu pula.
    if (estado.dano >= 0) {
      estado.dano += dt / 0.4; const d = estado.dano, k = Math.sin(Math.min(1, d) * Math.PI);
      corpo.scale.set(1 + k * 0.12, 1 - k * 0.14, 1 + k * 0.12); corpo.rotation.x -= k * 0.2;
      chapeu.position.y = 0.435 + k * 0.08;
      for (const m of materiais) m.emissive.setRGB(d < 0.35 ? 0.9 : 0, d < 0.35 ? 0.9 : 0, d < 0.35 ? 0.9 : 0);
      if (d < 0.7) expressao("dor");
      orelhas.forEach((o, i) => { o.rotation.z = (i ? 1 : -1) * k * 0.6; });
      if (d >= 1) { estado.dano = -1; chapeu.position.y = 0.435; }
    }

    // Cair: senta de bunda, o chapéu escorrega nos olhos e as estrelinhas giram.
    const q = estado.queda;
    if (q >= 0.35) expressao("tonto");
    tontura.visible = q >= 0.5;
    if (q >= 0) {
      estado.queda = Math.min(estado.queda + dt / 0.9, 3); const k = Math.min(1, q / 0.35), quica = q > 0.35 && q < 0.6 ? Math.sin(((q - 0.35) / 0.25) * Math.PI) * 0.04 : 0;
      corpo.position.y = -0.07 * k + quica + (q < 0.2 ? Math.sin((q / 0.2) * Math.PI) * 0.1 : 0);
      corpo.rotation.x = -0.45 * k; cabeca.rotation.x = 0.25 * k; cabeca.rotation.z = Math.sin(t * 3) * 0.06 * k;
      pes.forEach((p, i) => { p.position.set((i ? 0.1 : -0.1), 0.03 * k, 0.14 * k); p.rotation.x = -0.9 * k; });
      chapeu.rotation.x = -0.1 + 0.32 * k; chapeu.position.set(0, 0.435 - 0.08 * k, 0.05 * k);
      bracoD.ombro.rotation.set(-0.3 * k, 0, -0.32 - 0.9 * k); cajado.rotation.set(0.3 * k, 0, 0.32 + 1.0 * k);
      bracoE.ombro.rotation.set(-0.3 * k, 0, 0.32 + 0.9 * k);
      livro.position.set(0.45, 0.62 - 0.55 * k + (q < 0.6 ? 0 : Math.sin(t * 2) * 0.005), 0.15);
      livro.rotation.set(-Math.PI / 2 * k - 0.9 * (1 - k), -0.3, 0); capaE.rotation.y = 0.55 * (1 - k) - 0.02; capaD.rotation.y = -0.55 * (1 - k) + 0.02;
      tontura.rotation.y = t * 4; orelhas.forEach((o, i) => { o.rotation.z = (i ? 1 : -1) * 0.7 * k; });
    } else { chapeu.rotation.x = -0.1; chapeu.position.set(0, chapeu.position.y, -0.02); }
  }
  return { raiz, estado, animar, luz, rostos: Object.values(rostos) };
}
