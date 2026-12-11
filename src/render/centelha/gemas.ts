import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { sorte, type Particulas } from "../disparos/particulas";

/*
 * A Centelha: o que sobra de puro num monstro da Tormenta quando ele morre.
 * Um cristal ciano facetado, com o miolo aceso, que salta do corpo, flutua girando
 * e, quando o herói chega perto, voa esticado até ele e estoura em faíscas.
 */

export interface Gema { id: object; x: number; z: number; vx: number; vz: number }
interface Ponto { x: number; z: number }

const ALTURA = 0.38;
/** Quanto dura o pulo de quando ela nasce, em segundos. */
const PULO = 0.45;

/** Cristal de seis faces e dois cristaizinhos grudados na base. Cor por altura: miolo claro, pontas fundas. */
function geometriaDoCristal() {
  const cristal = (alto: number, largo: number, giro: T.Euler, onde: T.Vector3) => {
    const perfil = [[0, -alto * 0.45], [largo, -alto * 0.08], [largo * 0.86, alto * 0.18], [0, alto * 0.55]].map(([r, y]) => new T.Vector2(r, y));
    const g = new T.LatheGeometry(perfil, 6).toNonIndexed();
    g.rotateX(giro.x); g.rotateZ(giro.z); g.translate(onde.x, onde.y, onde.z);
    return g;
  };
  const g = mergeGeometries([
    cristal(0.42, 0.1, new T.Euler(0, 0, 0), new T.Vector3(0, 0, 0)),
    cristal(0.2, 0.05, new T.Euler(0.2, 0, 0.75), new T.Vector3(0.08, -0.08, 0.02)),
    cristal(0.16, 0.04, new T.Euler(-0.3, 0, -0.9), new T.Vector3(-0.07, -0.1, -0.03)),
  ]);
  g.computeVertexNormals();
  const pos = g.getAttribute("position"), cores = new Float32Array(pos.count * 3), c = new T.Color(), p = new T.Vector3();
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    c.set("#0b4f9e").lerp(new T.Color("#8ff0ff"), Math.max(0, 1 - p.length() / 0.24) ** 1.3);
    c.toArray(cores, i * 3);
  }
  g.setAttribute("color", new T.BufferAttribute(cores, 3));
  return g;
}

export function criarGemas(cena: T.Scene, ambiente: T.Texture | null, brilho: Particulas) {
  const MAX = 400;
  const material = new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.22, metalness: 0.1, envMap: ambiente, envMapIntensity: 1.0, emissive: "#1aa7d8", emissiveIntensity: 0.4 });
  // O miolo acende mais nas faces viradas para a câmera; as bordas escurecem, como num cristal grosso.
  material.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
      float frente_ = clamp(dot(normal, normalize(vViewPosition)), 0., 1.);
      totalEmissiveRadiance *= .15 + frente_ * frente_ * frente_ * 1.3;`);
  };
  material.customProgramCacheKey = () => "centelha";
  const malha = new T.InstancedMesh(geometriaDoCristal(), material, MAX);
  malha.frustumCulled = false; malha.castShadow = true; malha.count = 0;
  // A luz que ela joga no chão: um disco deitado, que some quando ela é puxada.
  const tela = document.createElement("canvas"); tela.width = tela.height = 64;
  const g2 = tela.getContext("2d");
  if (g2) { const r = g2.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(0.4, "rgba(255,255,255,.35)"); r.addColorStop(1, "rgba(255,255,255,0)"); g2.fillStyle = r; g2.fillRect(0, 0, 64, 64); }
  const disco = new T.PlaneGeometry(1, 1); disco.rotateX(-Math.PI / 2);
  const chao = new T.InstancedMesh(disco, new T.MeshBasicMaterial({ map: new T.CanvasTexture(tela), color: "#2a9fe0", transparent: true, opacity: 0.55, blending: T.AdditiveBlending, depthWrite: false }), MAX);
  chao.frustumCulled = false; chao.count = 0; chao.renderOrder = 1;
  cena.add(malha, chao);

  interface Estado { x: number; z: number; idade: number; fase: number; tam: number; giro: number; puxada: number; faisca: number; dx: number; dz: number }
  const vistas = new Map<object, Estado>();
  const m4 = new T.Matrix4(), q = new T.Quaternion(), q2 = new T.Quaternion(), pos = new T.Vector3(), esc = new T.Vector3(), cima = new T.Vector3(0, 1, 0), rumo = new T.Vector3();
  let t = 0;

  function coletar({ x, z }: Ponto) {
    brilho.soltar({ x, y: ALTURA + 0.2, z, vida: 0.12, tam: [0.9, 0.4], cor: ["#ffffff", "#7ff6ff"], alfa: [0.9, 0] });
    brilho.soltar({ x, y: ALTURA + 0.2, z, vida: 0.3, tam: [0.2, 1.0], cor: ["#bffcff", "#3f8cff"], alfa: [0.9, 0], forma: 2 });
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + sorte(0, 1);
      brilho.soltar({ x, y: ALTURA + 0.2, z, vx: Math.cos(a) * 1.5, vy: sorte(1.5, 3), vz: Math.sin(a) * 1.5, vida: sorte(0.3, 0.45), tam: [0.22, 0.03], cor: ["#ffffff", "#5ff2ff"], alfa: [1, 0], forma: 1, vgiro: sorte(-6, 6) });
    }
  }

  /** "calado": as gemas que sumirem agora não estouram (partida recomeçou). */
  return (lista: Gema[], dt: number, calado = false) => {
    t += dt;
    const sumidas = new Set(vistas.keys());
    let i = 0;
    for (const g of lista) {
      if (i >= MAX) break;
      sumidas.delete(g.id);
      let s = vistas.get(g.id);
      if (!s) { s = { x: g.x, z: g.z, idade: 0, fase: Math.random() * 6.28, tam: sorte(0.85, 1.1), giro: sorte(0, 6.28), puxada: 0, faisca: sorte(0, 1.5), dx: 0, dz: 0 };
        // Várias nascem do mesmo monstro: cada uma cai um pouco para um lado, para não ficarem empilhadas.
        const a = sorte(0, 6.28), r = sorte(0.15, 0.45); s.dx = Math.cos(a) * r; s.dz = Math.sin(a) * r; vistas.set(g.id, s); }
      s.idade += dt;
      const rapido = Math.hypot(g.vx, g.vz);
      s.puxada += ((rapido > 0.5 ? 1 : 0) - s.puxada) * Math.min(1, dt * 14);
      s.giro += dt * (1.2 + s.puxada * 14);

      // Nasce num pulinho, saindo do corpo do monstro.
      const k = Math.min(1, s.idade / PULO);
      const solta = (1 - s.puxada) * (1 - (1 - k) ** 2);
      const x = g.x + s.dx * solta, z = g.z + s.dz * solta;
      s.x = x; s.z = z;
      const pulo = Math.sin(k * Math.PI) * 0.9 * (1 - k * 0.3);
      const aparece = k < 1 ? 1 - (1 - k) ** 3 : 1;
      const boia = Math.sin(t * 2.6 + s.fase) * 0.07;
      pos.set(x, ALTURA + boia * (1 - s.puxada) + pulo + s.puxada * 0.25, g.z);

      q.setFromAxisAngle(cima, s.giro);
      if (s.puxada > 0.01 && rapido > 0.01) {
        // Puxada, ela deita na direção do herói e estica como um risco de luz.
        q2.setFromUnitVectors(cima, rumo.set(g.vx, 0, g.vz).normalize());
        q.premultiply(new T.Quaternion().slerpQuaternions(new T.Quaternion(), q2, s.puxada));
      } else {
        q.premultiply(q2.setFromAxisAngle(rumo.set(1, 0, 0.4).normalize(), Math.sin(t * 1.7 + s.fase) * 0.18));
      }
      const tam = s.tam * aparece * (1 + Math.sin(t * 5 + s.fase) * 0.04);
      esc.set(tam * (1 - s.puxada * 0.35), tam * (1 + s.puxada * 1.1), tam * (1 - s.puxada * 0.35));
      m4.compose(pos, q, esc); malha.setMatrixAt(i, m4);

      // Brilho em volta, a luz que ela joga no chão e, de vez em quando, uma faísca.
      brilho.fixa({ x, y: pos.y, z, vida: 1, tam: [0.75 * aparece, 0], cor: ["#2fc4ff", "#2fc4ff"], alfa: [0.32, 0] });
      const luz = Math.max(0.001, 1.1 * aparece * (1 - s.puxada) * (1 - boia));
      m4.compose(esc.set(x, 0.025, z), q.identity(), rumo.set(luz, 1, luz)); chao.setMatrixAt(i, m4);
      i++;
      if (s.puxada > 0.3) brilho.soltar({ x, y: pos.y, z, vida: 0.16, tam: [0.3, 0.04], cor: ["#bffcff", "#3f8cff"], alfa: [0.9, 0] });
      s.faisca -= dt;
      if (s.faisca < 0) {
        s.faisca = sorte(0.8, 2.2);
        brilho.soltar({ x: x + sorte(-0.1, 0.1), y: pos.y + sorte(0, 0.2), z: z + sorte(-0.1, 0.1), vy: 0.5, vida: 0.5, tam: [0.28, 0], cor: ["#ffffff", "#7ff6ff"], alfa: [1, 0], forma: 1, giro: sorte(0, 3), vgiro: 3 });
      }
    }
    for (const id of sumidas) { const s = vistas.get(id); if (s && !calado) coletar(s); vistas.delete(id); }
    for (const m of [malha, chao]) { m.count = i; m.instanceMatrix.needsUpdate = true; }
  };
}
