import {
  AdditiveBlending, CanvasTexture, Color, ExtrudeGeometry, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  PlaneGeometry, type Scene, Shape, type Texture,
} from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { sorte, type Particulas } from "../disparos/particulas";

/*
 * O coração que cai de um monstro: um coração de rubi, gordinho e brilhante, que bate (tum-tum)
 * enquanto flutua girando devagar. É vermelho como a Tormenta, mas quente e rosado, para não se
 * confundir com ela, e ao ser pego estoura em faíscas que sobem.
 */

export interface Coracao { id: object; x: number; z: number; vx: number; vz: number }

const ALTURA = 0.55;
const PULO = 0.5;

function geometriaDoCoracao() {
  // Desenho clássico do coração, com as duas curvas de cima e a ponta embaixo.
  const forma = new Shape();
  forma.moveTo(0, -0.3);
  forma.bezierCurveTo(-0.08, -0.2, -0.34, -0.06, -0.34, 0.1);
  forma.bezierCurveTo(-0.34, 0.26, -0.2, 0.33, -0.1, 0.32);
  forma.bezierCurveTo(-0.04, 0.31, 0, 0.26, 0, 0.21);
  forma.bezierCurveTo(0, 0.26, 0.04, 0.31, 0.1, 0.32);
  forma.bezierCurveTo(0.2, 0.33, 0.34, 0.26, 0.34, 0.1);
  forma.bezierCurveTo(0.34, -0.06, 0.08, -0.2, 0, -0.3);
  // Quase todo chanfro: sai estufado como uma almofada, não um biscoito recortado.
  const recortado = new ExtrudeGeometry(forma, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.15, bevelSize: 0.075, bevelSegments: 12, curveSegments: 40 });
  recortado.deleteAttribute("uv");
  recortado.deleteAttribute("normal");
  const g = mergeVertices(recortado, 1e-4);
  g.translate(0, 0, -0.01);
  g.computeVertexNormals();
  return g;
}

export function criarCoracoes(cena: Scene, ambiente: Texture | null, brilho: Particulas) {
  const material = new MeshStandardMaterial({ color: "#a50c24", roughness: 0.12, metalness: 0.1, envMap: ambiente, envMapIntensity: 1.5, emissive: "#ff1638", emissiveIntensity: 0.3 });
  // O miolo acende a cada batida; as bordas ficam mais fundas, como num rubi.
  const batida = { value: 0 };
  material.onBeforeCompile = (s) => {
    s.uniforms["uBatida"] = batida;
    s.fragmentShader = "uniform float uBatida;\n" + s.fragmentShader.replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
      float frente_ = clamp(dot(normal, normalize(vViewPosition)), 0., 1.);
      totalEmissiveRadiance *= .12 + pow(frente_, 3.) * (1.1 + uBatida * 1.8);`);
  };
  material.customProgramCacheKey = () => "coracao-de-rubi";
  const coracao = new Mesh(geometriaDoCoracao(), material);
  coracao.castShadow = true;
  coracao.visible = false;

  // A luz rosada que ele joga no chão.
  const tela = document.createElement("canvas");
  tela.width = tela.height = 64;
  const g2 = tela.getContext("2d");
  if (g2) {
    const r = g2.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(0.4, "rgba(255,255,255,.35)"); r.addColorStop(1, "rgba(255,255,255,0)");
    g2.fillStyle = r; g2.fillRect(0, 0, 64, 64);
  }
  const disco = new PlaneGeometry(1, 1);
  disco.rotateX(-Math.PI / 2);
  const chao = new Mesh(disco, new MeshBasicMaterial({ map: new CanvasTexture(tela), color: "#ff4a6a", transparent: true, opacity: 0.5, blending: AdditiveBlending, depthWrite: false }));
  chao.position.y = 0.025;
  chao.visible = false;
  chao.renderOrder = 1;
  cena.add(coracao, chao);

  let visto: { id: object; x: number; z: number; idade: number; giro: number } | undefined;
  let t = 0;
  const rosa = new Color("#ff7a9a");

  function pegar(x: number, z: number) {
    brilho.soltar({ x, y: ALTURA + 0.2, z, vida: 0.15, tam: [1.3, 0.5], cor: ["#ffffff", "#ff5a7a"], alfa: [0.9, 0] });
    brilho.soltar({ x, y: ALTURA + 0.2, z, vida: 0.35, tam: [0.3, 1.4], cor: ["#ffd0dc", "#ff2448"], alfa: [0.9, 0], forma: 2 });
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      brilho.soltar({ x, y: ALTURA, z, vx: Math.cos(a) * 1.2, vy: sorte(2, 4), vz: Math.sin(a) * 1.2, vida: sorte(0.5, 0.8), tam: [0.26, 0.04], cor: ["#ffffff", `#${rosa.getHexString()}`], alfa: [1, 0], forma: 1, vgiro: sorte(-5, 5) });
    }
  }

  /** "calado": se o coração sumir agora, não estoura (partida recomeçou). */
  return (lista: Coracao[], dt: number, calado = false) => {
    t += dt;
    const [c] = lista;
    if (visto && (!c || c.id !== visto.id)) {
      if (!calado) pegar(visto.x, visto.z);
      visto = undefined;
    }
    coracao.visible = chao.visible = c !== undefined;
    if (!c) return;
    visto ??= { id: c.id, x: c.x, z: c.z, idade: 0, giro: 0 };
    visto.idade += dt;
    visto.x = c.x;
    visto.z = c.z;
    const puxado = Math.hypot(c.vx, c.vz) > 0.5;
    visto.giro += dt * (puxado ? 12 : 1.4);

    // Tum-tum: duas batidas juntas, uma pausa.
    const fase = t % 1.1;
    const bate = Math.exp(-(((fase - 0.08) / 0.06) ** 2)) + 0.7 * Math.exp(-(((fase - 0.3) / 0.06) ** 2));
    batida.value = bate;

    const k = Math.min(1, visto.idade / PULO);
    const pulo = Math.sin(k * Math.PI) * 1.1;
    const aparece = 1 - (1 - k) ** 3;
    const boia = Math.sin(t * 2.4) * 0.08;
    coracao.position.set(c.x, ALTURA + boia + pulo, c.z);
    coracao.rotation.set(0.15, visto.giro, Math.sin(t * 1.7) * 0.12);
    coracao.scale.setScalar(aparece * (1 + bate * 0.16) * (puxado ? 0.85 : 1));
    chao.position.set(c.x, 0.025, c.z);
    chao.scale.setScalar(1.3 * aparece * (1 + bate * 0.3));

    brilho.fixa({ x: c.x, y: coracao.position.y, z: c.z, vida: 1, tam: [1 + bate * 0.4, 0], cor: ["#ff3a5e", "#ff3a5e"], alfa: [0.3 + bate * 0.2, 0] });
    if (puxado) brilho.soltar({ x: c.x, y: coracao.position.y, z: c.z, vida: 0.18, tam: [0.35, 0.04], cor: ["#ffd0dc", "#ff2448"], alfa: [0.9, 0] });
    else if (Math.random() < dt * 2.5) brilho.soltar({ x: c.x + sorte(-0.25, 0.25), y: coracao.position.y + sorte(0, 0.25), z: c.z + sorte(-0.25, 0.25), vy: 0.6, vida: 0.6, tam: [0.22, 0], cor: ["#ffffff", "#ff7a9a"], alfa: [1, 0], forma: 1, vgiro: 3 });
  };
}
