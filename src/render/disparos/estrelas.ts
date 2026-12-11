import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { sorte, type Disparo, type Particulas, type Ponto } from "./particulas";

/* ------------------------------------------------------------------ */
/* A Estrela Arcana: o tiro do arcanista.                              */
/* Uma estrelinha de cristal que gira, com cauda de cometa e faíscas.  */
/* Mesmo jeito chibi do herói: contorno escuro e cores limpas.          */
/* ------------------------------------------------------------------ */

const ALTURA_TIRO = 0.85;

/** Estrela de cristal de seis pontas, que se lê de qualquer ângulo: miolo branco, pontas ciano. */
function geometriaEstrela(ponta: number, grossura: number) {
  const bracos = [new T.Euler(0, 0, 0), new T.Euler(0, 0, Math.PI / 2), new T.Euler(Math.PI / 2, 0, 0)].map((giro) => {
    const g = new T.OctahedronGeometry(1, 0); g.scale(grossura, ponta, grossura); g.rotateX(giro.x); g.rotateZ(giro.z); return g;
  });
  const g = mergeGeometries(bracos.map((b) => b.toNonIndexed()));
  const pos = g.getAttribute("position"), cores = new Float32Array(pos.count * 3), c = new T.Color(), v = new T.Vector3();
  for (let i = 0; i < pos.count; i++) { c.set("#ffffff").lerp(new T.Color("#38d8ff"), Math.min(1, v.fromBufferAttribute(pos, i).length() / ponta) ** 1.5); c.toArray(cores, i * 3); }
  g.setAttribute("color", new T.BufferAttribute(cores, 3)); g.computeVertexNormals();
  return g;
}
function materialContorno(cor: string, esp: number) {
  const m = new T.MeshBasicMaterial({ color: cor, side: T.BackSide });
  m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace("#include <begin_vertex>", `vec3 transformed = position + normalize(position) * ${esp.toFixed(3)};`); };
  m.customProgramCacheKey = () => "contorno-estrela";
  return m;
}

export function criarEstrelas(cena: T.Scene, brilho: Particulas) {
  const MAX = 64;
  const forma = geometriaEstrela(0.2, 0.075);
  const nucleo = new T.InstancedMesh(forma, new T.MeshBasicMaterial({ vertexColors: true }), MAX);
  const contorno = new T.InstancedMesh(forma, materialContorno("#16306e", 0.022), MAX);
  for (const m of [contorno, nucleo]) { m.frustumCulled = false; m.count = 0; cena.add(m); }

  const vistos = new Map<object, { giro: number; faisca: number; x: number; z: number }>();
  const m4 = new T.Matrix4(), q = new T.Quaternion(), um = new T.Vector3(1, 1, 1), pos = new T.Vector3(), giro = new T.Euler();
  let t = 0;

  function estourar({ x, z }: Ponto) {
    brilho.soltar({ x, y: ALTURA_TIRO, z, vida: 0.12, tam: [1.3, 0.6], cor: ["#ffffff", "#7ff6ff"], alfa: [0.9, 0] });
    brilho.soltar({ x, y: ALTURA_TIRO, z, vida: 0.3, tam: [0.3, 1.5], cor: ["#c9fbff", "#7a5cff"], alfa: [1, 0], forma: 2 });
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + sorte(0, 0.6), v = sorte(2.5, 4.5);
      brilho.soltar({ x, y: ALTURA_TIRO, z, vx: Math.cos(a) * v, vy: sorte(0.5, 2.5), vz: Math.sin(a) * v, gravidade: -6, vida: sorte(0.3, 0.5), tam: [0.32, 0.05], cor: ["#ffffff", "#5ff2ff"], alfa: [1, 0], forma: 1, giro: sorte(0, 3), vgiro: sorte(-8, 8) });
    }
  }

  return (lista: Disparo[], dt: number, calado = false) => {
    t += dt;
    const sumidos = new Set(vistos.keys());
    let i = 0;
    for (const d of lista) {
      if (i >= MAX) break;
      sumidos.delete(d.id);
      let s = vistos.get(d.id);
      if (!s) { s = { giro: sorte(0, 6), faisca: 0, x: d.x, z: d.z }; vistos.set(d.id, s); }
      s.giro += dt * 14; s.x = d.x; s.z = d.z;
      const y = ALTURA_TIRO + Math.sin(t * 20 + s.giro) * 0.03;
      m4.compose(pos.set(d.x, y, d.z), q.setFromEuler(giro.set(s.giro * 0.7, s.giro, s.giro * 0.4)), um);
      contorno.setMatrixAt(i, m4); nucleo.setMatrixAt(i, m4);
      i++;
      // Halo e o brilho em cruz que acompanham a estrela.
      brilho.fixa({ x: d.x, y, z: d.z, vida: 1, tam: [0.8, 0.8], cor: ["#3fd8ff", "#3fd8ff"], alfa: [0.4, 0.4] });
      brilho.fixa({ x: d.x, y: y + 0.01, z: d.z, vida: 1, tam: [0.6, 0.6], cor: ["#e9fdff", "#e9fdff"], alfa: [0.45, 0.45], forma: 1, giro: t * 3 });
      // A cauda de cometa: um brilho por quadro, que encolhe e puxa para o violeta.
      brilho.soltar({ x: d.x, y, z: d.z, vida: 0.24, tam: [0.42, 0.05], cor: ["#7ff6ff", "#7a5cff"], alfa: [0.95, 0] });
      s.faisca -= dt;
      if (s.faisca < 0) {
        s.faisca = 0.035;
        brilho.soltar({ x: d.x + sorte(-0.1, 0.1), y: y + sorte(-0.1, 0.1), z: d.z + sorte(-0.1, 0.1), vx: sorte(-0.8, 0.8), vy: sorte(-0.3, 0.9), vz: sorte(-0.8, 0.8), vida: sorte(0.3, 0.5), tam: [0.2, 0.02], cor: ["#ffffff", "#9b7dff"], alfa: [1, 0], forma: 1, vgiro: sorte(-5, 5) });
      }
    }
    for (const id of sumidos) { const s = vistos.get(id); if (s && !calado) estourar(s); vistos.delete(id); }
    for (const m of [contorno, nucleo]) { m.count = i; m.instanceMatrix.needsUpdate = true; }
  };
}
