import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { sorte, type Disparo, type Particulas, type Ponto } from "./particulas";

/* ------------------------------------------------------------------ */
/* O Olho Arrancado: a bala do Guardião.                               */
/* Um olho do próprio chefe, num pedaço de carne com tentáculos, que   */
/* encara o herói enquanto voa, deixando fumaça e brasas.              */
/* ------------------------------------------------------------------ */

const ALTURA_BALA = 0.8;

function texturaDoOlho() {
  const tela = document.createElement("canvas"); tela.width = 1024; tela.height = 512;
  const g = tela.getContext("2d");
  const brilho = document.createElement("canvas"); brilho.width = 1024; brilho.height = 512;
  const b = brilho.getContext("2d");
  if (!g || !b) return { cor: new T.CanvasTexture(tela), emissao: new T.CanvasTexture(brilho) };
  // Branco doente, mais rosado e sujo para trás.
  const fundo = g.createLinearGradient(0, 0, 1024, 0);
  fundo.addColorStop(0, "#c9a596"); fundo.addColorStop(0.25, "#f2e2d6"); fundo.addColorStop(0.5, "#cfa595"); fundo.addColorStop(0.75, "#8a4a48"); fundo.addColorStop(1, "#c9a596");
  g.fillStyle = fundo; g.fillRect(0, 0, 1024, 512);
  // Veias que saem de trás e correm até a íris.
  const veia = (x: number, y: number, a: number, larg: number, n: number): void => {
    if (n <= 0 || larg < 0.6) return;
    g.strokeStyle = `rgba(${150 + n * 8},${20 + n * 3},${30},${0.35 + n * 0.06})`; g.lineWidth = larg; g.beginPath(); g.moveTo(x, y);
    let px = x, py = y;
    for (let i = 0; i < 6; i++) { a += sorte(-0.5, 0.5); px += Math.cos(a) * 14; py += Math.sin(a) * 7; g.lineTo(px, py); }
    g.stroke();
    veia(px, py, a + sorte(-0.6, 0.2), larg * 0.72, n - 1);
    if (Math.random() < 0.6) veia(px, py, a + sorte(0.2, 0.8), larg * 0.6, n - 2);
  };
  for (let i = 0; i < 26; i++) veia(768 + sorte(-120, 120), sorte(60, 452), Math.PI + sorte(-0.6, 0.6) + (Math.random() < 0.5 ? 0 : Math.PI), sorte(3, 6), 6);
  // A íris vermelha, de fogo, com a pupila em fenda; fica na frente da bola (u = 0,25).
  const cx = 256, cy = 256;
  const iris = g.createRadialGradient(cx, cy, 4, cx, cy, 92);
  iris.addColorStop(0, "#ffd36a"); iris.addColorStop(0.25, "#ff6a1e"); iris.addColorStop(0.6, "#c8101e"); iris.addColorStop(0.92, "#4a0208"); iris.addColorStop(1, "rgba(60,0,8,0)");
  g.fillStyle = iris; g.beginPath(); g.ellipse(cx, cy, 92, 92, 0, 0, 7); g.fill();
  g.strokeStyle = "rgba(255,190,90,.35)"; g.lineWidth = 2;
  for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2; g.beginPath(); g.moveTo(cx + Math.cos(a) * 24, cy + Math.sin(a) * 24); g.lineTo(cx + Math.cos(a + 0.1) * 80, cy + Math.sin(a + 0.1) * 80); g.stroke(); }
  g.fillStyle = "#070103"; g.beginPath(); g.ellipse(cx, cy, 9, 62, 0, 0, 7); g.fill();
  const cor = new T.CanvasTexture(tela); cor.colorSpace = T.SRGBColorSpace;
  // Só a íris brilha sozinha.
  b.fillStyle = "#000"; b.fillRect(0, 0, 1024, 512);
  const luz = b.createRadialGradient(cx, cy, 10, cx, cy, 90); luz.addColorStop(0, "#ffb347"); luz.addColorStop(0.6, "#d0141f"); luz.addColorStop(1, "#000");
  b.fillStyle = luz; b.beginPath(); b.ellipse(cx, cy, 90, 90, 0, 0, 7); b.fill(); b.fillStyle = "#000"; b.beginPath(); b.ellipse(cx, cy, 9, 62, 0, 0, 7); b.fill();
  const emissao = new T.CanvasTexture(brilho); emissao.colorSpace = T.SRGBColorSpace;
  return { cor, emissao };
}

/** O pedaço de carne que segura o olho por trás, e os tentáculos que arrastam. aT diz o quanto cada ponto balança. */
function geometriaDaCarne() {
  const pedacos: T.BufferGeometry[] = [];
  const marcar = (g: T.BufferGeometry, f: (p: T.Vector3) => number, cor: (p: T.Vector3, c: T.Color) => void) => {
    const pos = g.getAttribute("position"), t = new Float32Array(pos.count), cores = new Float32Array(pos.count * 3), p = new T.Vector3(), c = new T.Color();
    for (let i = 0; i < pos.count; i++) { p.fromBufferAttribute(pos, i); t[i] = f(p); cor(p, c); c.toArray(cores, i * 3); }
    g.setAttribute("aT", new T.BufferAttribute(t, 1)); g.setAttribute("color", new T.BufferAttribute(cores, 3)); g.deleteAttribute("uv"); return g;
  };
  // A cápsula de carne rasgada, aberta para a frente.
  const capsula = new T.SphereGeometry(0.235, 28, 14, 0, Math.PI * 2, Math.PI * 0.38, Math.PI * 0.62);
  const pc = capsula.getAttribute("position");
  for (let i = 0; i < pc.count; i++) {
    const x = pc.getX(i), y = pc.getY(i), z = pc.getZ(i), a = Math.atan2(x, z);
    const borda = Math.max(0, (y + 0.235 * Math.cos(Math.PI * 0.38) * -1) / 0.08);
    const k = 1 + Math.sin(a * 7) * 0.04 + Math.sin(a * 13 + 1) * 0.03 + (borda > 0 ? 0 : 0);
    pc.setXYZ(i, x * k, y - Math.max(0, Math.sin(a * 5)) * 0.03 * (y > 0.1 ? 1 : 0), z * k);
  }
  capsula.rotateX(Math.PI / 2); capsula.computeVertexNormals();
  pedacos.push(marcar(capsula, () => 0, (p, c) => { c.set("#4a0812").lerp(new T.Color("#b0182a"), Math.max(0, Math.sin(p.x * 60) * Math.sin(p.y * 50)) * 0.6); }));
  // Tentáculos que saem de trás.
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.3, r = 0.11;
    const comp = 0.32 + (i % 2) * 0.14;
    const curva = new T.CatmullRomCurve3([
      new T.Vector3(Math.cos(a) * r, Math.sin(a) * r, -0.15),
      new T.Vector3(Math.cos(a) * r * 1.4, Math.sin(a) * r * 1.3, -0.15 - comp * 0.35),
      new T.Vector3(Math.cos(a + 0.4) * r * 1.1, Math.sin(a + 0.4) * r, -0.15 - comp * 0.7),
      new T.Vector3(Math.cos(a + 0.9) * r * 0.6, Math.sin(a + 0.9) * r * 0.6, -0.15 - comp),
    ]);
    const lados = 7, partes = 14;
    const tubo = new T.TubeGeometry(curva, partes, 1, lados, false);
    const pt = tubo.getAttribute("position"), centro = new T.Vector3(), p = new T.Vector3();
    for (let k = 0; k < pt.count; k++) {
      const t = Math.floor(k / (lados + 1)) / partes; curva.getPointAt(t, centro);
      p.fromBufferAttribute(pt, k).sub(centro).multiplyScalar(0.034 * (1 - t) ** 0.9 + 0.003).add(centro); pt.setXYZ(k, p.x, p.y, p.z);
    }
    tubo.computeVertexNormals();
    pedacos.push(marcar(tubo, (p) => Math.min(1, Math.max(0, (-p.z - 0.15) / comp)), (p, c) => { c.set("#5a0a16").lerp(new T.Color("#1a0306"), Math.min(1, (-p.z - 0.15) / comp)); }));
  }
  return mergeGeometries(pedacos);
}

export function criarOlhos(cena: T.Scene, ambiente: T.Texture | null, brilho: Particulas, fumaca: Particulas) {
  // O redemoinho põe dezenas de olhos na tela de uma vez.
  const MAX = 160;
  const { cor, emissao } = texturaDoOlho();
  const olhos = new T.InstancedMesh(new T.SphereGeometry(0.2, 36, 24), new T.MeshStandardMaterial({ map: cor, emissiveMap: emissao, emissive: "#ffffff", emissiveIntensity: 2.2, roughness: 0.18, metalness: 0, envMap: ambiente, envMapIntensity: 0.6 }), MAX);
  const forma = geometriaDaCarne();
  const fase = new T.InstancedBufferAttribute(new Float32Array(MAX), 1); forma.setAttribute("aFase", fase);
  const relogio = { value: 0 };
  const carneM = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, envMap: ambiente, envMapIntensity: 0.3, side: T.DoubleSide });
  carneM.onBeforeCompile = (s) => {
    s.uniforms["uTime"] = relogio;
    s.vertexShader = "attribute float aT; attribute float aFase; uniform float uTime;\n" + s.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
      float onda_ = uTime * 13. + aFase * 6.283 - aT * 6.;
      transformed.x += sin(onda_ + position.y * 20.) * aT * .09;
      transformed.y += cos(onda_ * .9 + position.x * 20.) * aT * .07;`);
  };
  carneM.customProgramCacheKey = () => "carne-do-olho";
  const carne = new T.InstancedMesh(forma, carneM, MAX);
  for (const m of [olhos, carne]) { m.frustumCulled = false; m.count = 0; m.castShadow = true; cena.add(m); }

  const vistos = new Map<object, { x: number; z: number; fumo: number; fase: number }>();
  const m4 = new T.Matrix4(), q = new T.Quaternion(), pos = new T.Vector3(), alvo = new T.Vector3(), tam = new T.Vector3(), olhar = new T.Matrix4(), cima = new T.Vector3(0, 1, 0);
  let t = 0;

  function estourar({ x, z }: Ponto) {
    brilho.soltar({ x, y: ALTURA_BALA, z, vida: 0.14, tam: [1.4, 0.7], cor: ["#ffb060", "#ff1a2a"], alfa: [0.9, 0] });
    brilho.soltar({ x, y: ALTURA_BALA, z, vida: 0.35, tam: [0.3, 1.6], cor: ["#ff5a3a", "#6a0010"], alfa: [0.9, 0], forma: 2 });
    for (let i = 0; i < 12; i++) {
      const a = sorte(0, Math.PI * 2), v = sorte(1.2, 3.5);
      fumaca.soltar({ x, y: ALTURA_BALA, z, vx: Math.cos(a) * v, vy: sorte(1, 3.5), vz: Math.sin(a) * v, gravidade: -12, vida: sorte(0.5, 0.9), tam: [sorte(0.12, 0.2), 0.08], cor: ["#7a0a18", "#2a0306"], alfa: [1, 0.6] });
    }
    for (let i = 0; i < 6; i++) fumaca.soltar({ x: x + sorte(-0.2, 0.2), y: ALTURA_BALA + sorte(-0.1, 0.2), z: z + sorte(-0.2, 0.2), vy: sorte(0.3, 0.8), vida: sorte(0.6, 1), tam: [0.35, 0.9], cor: ["#3a0810", "#0c0305"], alfa: [0.6, 0] });
    for (let i = 0; i < 8; i++) brilho.soltar({ x, y: ALTURA_BALA, z, vx: sorte(-2, 2), vy: sorte(0.5, 3), vz: sorte(-2, 2), gravidade: -4, vida: sorte(0.4, 0.8), tam: [0.12, 0.02], cor: ["#ffb347", "#ff1a1a"], alfa: [1, 0], forma: 1 });
  }

  return (lista: Disparo[], heroi: Ponto | null, dt: number, calado = false) => {
    t += dt; relogio.value = t;
    const sumidos = new Set(vistos.keys());
    let i = 0;
    for (const d of lista) {
      if (i >= MAX) break;
      sumidos.delete(d.id);
      let s = vistos.get(d.id);
      if (!s) { s = { x: d.x, z: d.z, fumo: 0, fase: Math.random() }; vistos.set(d.id, s); }
      s.x = d.x; s.z = d.z;
      const pulso = 1 + Math.sin(t * 9 + s.fase * 6) * 0.06;
      pos.set(d.x, ALTURA_BALA + Math.sin(t * 5 + s.fase * 6) * 0.05, d.z);
      // A carne segue o voo; o olho encara o herói, com um tremelique.
      m4.compose(pos, q.setFromUnitVectors(new T.Vector3(0, 0, 1), alvo.set(d.vx, 0, d.vz).normalize()), tam.setScalar(pulso));
      carne.setMatrixAt(i, m4); fase.setX(i, s.fase);
      alvo.set(heroi ? heroi.x : d.x + d.vx, 0.9, heroi ? heroi.z : d.z + d.vz);
      alvo.x += Math.sin(t * 31 + s.fase * 40) * 0.25; alvo.z += Math.cos(t * 27 + s.fase * 30) * 0.25;
      olhar.lookAt(alvo, pos, cima);
      q.setFromRotationMatrix(olhar);
      m4.compose(pos, q, tam.setScalar(pulso)); olhos.setMatrixAt(i, m4);
      i++;
      brilho.fixa({ x: d.x, y: pos.y, z: d.z, vida: 1, tam: [1.05 * pulso, 1], cor: ["#ff1f2f", "#ff1f2f"], alfa: [0.32, 0.32] });
      s.fumo -= dt;
      if (s.fumo < 0) {
        s.fumo = 0.07;
        fumaca.soltar({ x: d.x + sorte(-0.06, 0.06), y: pos.y + sorte(-0.05, 0.05), z: d.z + sorte(-0.06, 0.06), vy: sorte(0.2, 0.6), vida: sorte(0.5, 0.8), tam: [0.22, 0.6], cor: ["#4a0a12", "#0d0406"], alfa: [0.5, 0], giro: sorte(0, 6), vgiro: sorte(-1, 1) });
        if (Math.random() < 0.5) brilho.soltar({ x: d.x + sorte(-0.15, 0.15), y: pos.y + sorte(-0.1, 0.1), z: d.z + sorte(-0.15, 0.15), vy: sorte(0.4, 1.2), vida: sorte(0.3, 0.6), tam: [0.1, 0.02], cor: ["#ffb347", "#ff1a1a"], alfa: [1, 0], forma: 1 });
      }
    }
    for (const id of sumidos) { const s = vistos.get(id); if (s && !calado) estourar(s); vistos.delete(id); }
    for (const m of [olhos, carne]) { m.count = i; m.instanceMatrix.needsUpdate = true; }
    fase.needsUpdate = true;
  };
}
