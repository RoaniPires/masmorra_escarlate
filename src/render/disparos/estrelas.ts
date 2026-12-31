import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { leveza, sorte, type Disparo, type Particulas } from "./particulas";

/* ------------------------------------------------------------------ */
/* A Estrela Arcana: o tiro do arcanista.                              */
/* Uma estrelinha de cristal que gira, com cauda de cometa e faíscas.  */
/* Mesmo jeito chibi do herói: contorno escuro e cores limpas.          */
/* ------------------------------------------------------------------ */

const ALTURA_TIRO = 0.85;

/** Como a estrela fica a cada carta de Golpe forte: maior, com mais lâminas e mais escura no miolo. */
interface Nivel {
  ponta: number; grossura: number;
  /** Lâminas em diagonal, entre as seis pontas: quantas e de que tamanho. */
  laminas: number; lamina: number;
  miolo: string; fio: string; contorno: string; borda: number;
  halo: string; cruz: string; cauda: [string, string]; estouro: [string, string];
}
const NIVEIS: readonly Nivel[] = [
  { ponta: 0.2, grossura: 0.075, laminas: 0, lamina: 0, miolo: "#ffffff", fio: "#38d8ff", contorno: "#16306e", borda: 0.022, halo: "#3fd8ff", cruz: "#e9fdff", cauda: ["#7ff6ff", "#7a5cff"], estouro: ["#c9fbff", "#7a5cff"] },
  { ponta: 0.28, grossura: 0.075, laminas: 0, lamina: 0, miolo: "#ffffff", fio: "#4a6cff", contorno: "#120f5c", borda: 0.026, halo: "#4a6cff", cruz: "#dfe6ff", cauda: ["#8fa6ff", "#5a2cff"], estouro: ["#c4d0ff", "#5a2cff"] },
  { ponta: 0.32, grossura: 0.08, laminas: 4, lamina: 0.24, miolo: "#f3d9ff", fio: "#8a2cff", contorno: "#22064f", borda: 0.028, halo: "#7a2cff", cruz: "#e6c9ff", cauda: ["#b67aff", "#4a10c0"], estouro: ["#e0c0ff", "#6a1cff"] },
  { ponta: 0.38, grossura: 0.085, laminas: 6, lamina: 0.32, miolo: "#5a0a8a", fio: "#e04bff", contorno: "#1a0030", borda: 0.032, halo: "#a01cff", cruz: "#f0a8ff", cauda: ["#d86aff", "#5a08a0"], estouro: ["#f3b0ff", "#8a14e0"] },
  { ponta: 0.46, grossura: 0.09, laminas: 8, lamina: 0.42, miolo: "#05000a", fio: "#2c0058", contorno: "#ff4fe6", borda: 0.036, halo: "#4a0890", cruz: "#ffc4fa", cauda: ["#f07aff", "#3a0070"], estouro: ["#ffd0fb", "#a01cff"] },
];
const ESTRELA_COMUM = NIVEIS[0] as Nivel;

/** Estrela de cristal que se lê de qualquer ângulo; com as lâminas, vira uma roda de pontas. */
function geometriaEstrela({ ponta, grossura, laminas, lamina, miolo, fio }: Nivel) {
  const bracos: T.BufferGeometry[] = [new T.Euler(0, 0, 0), new T.Euler(0, 0, Math.PI / 2), new T.Euler(Math.PI / 2, 0, 0)].map((giro) => {
    const g = new T.OctahedronGeometry(1, 0); g.scale(grossura, ponta, grossura); g.rotateX(giro.x); g.rotateZ(giro.z); return g;
  });
  for (let k = 0; k < laminas; k++) {
    // Cada lâmina é torta para o lado do giro, como dente de serra.
    const g = new T.ConeGeometry(grossura * 0.62, lamina, 3).toNonIndexed();
    g.deleteAttribute("uv"); g.translate(0, lamina * 0.5, 0); g.rotateZ(-0.45); g.translate(0, ponta * 0.22, 0);
    g.rotateZ(((k + 0.5) / laminas) * Math.PI * 2);
    bracos.push(g);
  }
  const g = mergeGeometries(bracos.map((b) => { const s = b.index ? b.toNonIndexed() : b; s.deleteAttribute("uv"); return s; }));
  const pos = g.getAttribute("position"), cores = new Float32Array(pos.count * 3), c = new T.Color(), v = new T.Vector3(), borda = new T.Color(fio);
  for (let i = 0; i < pos.count; i++) { c.set(miolo).lerp(borda, Math.min(1, v.fromBufferAttribute(pos, i).length() / ponta) ** 1.5); c.toArray(cores, i * 3); }
  g.setAttribute("color", new T.BufferAttribute(cores, 3)); g.computeVertexNormals();
  return g;
}
function materialContorno(cor: string, esp: number) {
  const m = new T.MeshBasicMaterial({ color: cor, side: T.BackSide });
  m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace("#include <begin_vertex>", `vec3 transformed = position + normalize(position) * ${esp.toFixed(3)};`); };
  m.customProgramCacheKey = () => `contorno-estrela-${esp}`;
  return m;
}

interface Vista { giro: number; faisca: number; x: number; z: number; nivel: Nivel }

export function criarEstrelas(cena: T.Scene, brilho: Particulas) {
  const MAX = 128;
  const lotes = NIVEIS.map((nivel) => {
    const forma = geometriaEstrela(nivel);
    const nucleo = new T.InstancedMesh(forma, new T.MeshBasicMaterial({ vertexColors: true }), MAX);
    const contorno = new T.InstancedMesh(forma, materialContorno(nivel.contorno, nivel.borda), MAX);
    for (const m of [contorno, nucleo]) { m.frustumCulled = false; m.count = 0; cena.add(m); }
    return { nivel, nucleo, contorno, usados: 0 };
  });

  const vistos = new Map<object, Vista>();
  const m4 = new T.Matrix4(), q = new T.Quaternion(), um = new T.Vector3(1, 1, 1), pos = new T.Vector3(), giro = new T.Euler();
  let t = 0;

  function estourar({ x, z, nivel }: Vista, leve: number) {
    const cresce = nivel.ponta / ESTRELA_COMUM.ponta, grande = 1 + (cresce - 1) * 0.45;
    brilho.soltar({ x, y: ALTURA_TIRO, z, vida: 0.12, tam: [1.3 * grande, 0.6], cor: ["#ffffff", nivel.cauda[0]], alfa: [0.9 * leve, 0] });
    brilho.soltar({ x, y: ALTURA_TIRO, z, vida: 0.3, tam: [0.3, 1.5 * grande], cor: nivel.estouro, alfa: [leve, 0], forma: 2 });
    const lascas = Math.round(7 * leve);
    for (let i = 0; i < lascas; i++) {
      const a = (i / lascas) * Math.PI * 2 + sorte(0, 0.6), v = sorte(2.5, 4.5) * grande;
      brilho.soltar({ x, y: ALTURA_TIRO, z, vx: Math.cos(a) * v, vy: sorte(0.5, 2.5), vz: Math.sin(a) * v, gravidade: -6, vida: sorte(0.3, 0.5), tam: [0.32 * grande, 0.05], cor: ["#ffffff", nivel.cauda[0]], alfa: [1, 0], forma: 1, giro: sorte(0, 3), vgiro: sorte(-8, 8) });
    }
  }

  return (lista: Disparo[], dt: number, calado = false) => {
    t += dt;
    const sumidos = new Set(vistos.keys());
    const leve = leveza(lista.length);
    for (const lote of lotes) lote.usados = 0;
    for (const d of lista) {
      const lote = lotes[d.forca];
      if (!lote || lote.usados >= MAX) continue;
      const { nivel } = lote;
      sumidos.delete(d.id);
      let s = vistos.get(d.id);
      if (!s) { s = { giro: sorte(0, 6), faisca: 0, x: d.x, z: d.z, nivel }; vistos.set(d.id, s); }
      s.giro += dt * 14; s.x = d.x; s.z = d.z;
      const y = ALTURA_TIRO + Math.sin(t * 20 + s.giro) * 0.03;
      // A estrela comum rola no ar; com lâminas, gira deitada para a câmera, como uma serra.
      if (nivel.laminas === 0) giro.set(s.giro * 0.7, s.giro, s.giro * 0.4);
      else giro.set(-0.95, 0, s.giro * 1.3);
      m4.compose(pos.set(d.x, y, d.z), q.setFromEuler(giro), um);
      lote.contorno.setMatrixAt(lote.usados, m4); lote.nucleo.setMatrixAt(lote.usados, m4);
      lote.usados++;
      const grande = nivel.ponta / ESTRELA_COMUM.ponta;
      // Halo e o brilho em cruz que acompanham a estrela.
      brilho.fixa({ x: d.x, y, z: d.z, vida: 1, tam: [0.8 * grande, 0.8], cor: [nivel.halo, nivel.halo], alfa: [0.4 * leve, 0.4] });
      if (nivel.laminas === 0) brilho.fixa({ x: d.x, y: y + 0.01, z: d.z, vida: 1, tam: [0.6 * grande, 0.6], cor: [nivel.cruz, nivel.cruz], alfa: [0.45 * leve, 0.45], forma: 1, giro: t * 3 });
      // A cauda de cometa: um brilho por quadro, que encolhe e escurece.
      brilho.soltar({ x: d.x, y, z: d.z, vida: 0.24 * (0.5 + leve * 0.5), tam: [0.42 * (0.6 + grande * 0.4), 0.05], cor: nivel.cauda, alfa: [0.95 * leve, 0] });
      s.faisca -= dt;
      if (s.faisca < 0) {
        s.faisca = 0.035 / leve ** 2;
        brilho.soltar({ x: d.x + sorte(-0.1, 0.1), y: y + sorte(-0.1, 0.1), z: d.z + sorte(-0.1, 0.1), vx: sorte(-0.8, 0.8), vy: sorte(-0.3, 0.9), vz: sorte(-0.8, 0.8), vida: sorte(0.3, 0.5), tam: [0.2, 0.02], cor: ["#ffffff", nivel.cauda[1]], alfa: [1, 0], forma: 1, vgiro: sorte(-5, 5) });
      }
    }
    for (const id of sumidos) { const s = vistos.get(id); if (s && !calado) estourar(s, leve); vistos.delete(id); }
    for (const { nucleo, contorno, usados } of lotes) for (const m of [contorno, nucleo]) { m.count = usados; m.instanceMatrix.needsUpdate = true; }
  };
}
