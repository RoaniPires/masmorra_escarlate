import { BoxGeometry, BufferAttribute, type BufferGeometry, CapsuleGeometry, Color, CylinderGeometry, IcosahedronGeometry, InstancedMesh, Matrix4, MeshStandardMaterial, Quaternion, SphereGeometry, type Texture, Vector3 } from "three";
import { mergeGeometries, mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { relevo } from "./guardiao/ruido";
import type { Limpeza } from "./chao";

/*
 * Os restos espalhados pela arena: ossos, crânios, pedras soltas, espadas e escudos quebrados.
 * Centenas de peças, uma malha por tipo, desenhadas de uma vez só. Na Tormenta estão sujos de
 * sangue; conforme a onda de limpeza passa, o sangue some, junto com o chão.
 */

type Tinta = (p: Vector3, c: Color) => void;

function pintar(g: BufferGeometry, tinta: Tinta) {
  if (g.getAttribute("uv")) g.deleteAttribute("uv");
  const pos = g.getAttribute("position"), cores = new Float32Array(pos.count * 3), p = new Vector3(), c = new Color();
  for (let i = 0; i < pos.count; i++) { p.fromBufferAttribute(pos, i); tinta(p, c); c.toArray(cores, i * 3); }
  g.setAttribute("color", new BufferAttribute(cores, 3));
  return g;
}

const osso: Tinta = (p, c) => { c.setRGB(0.42, 0.37, 0.28).multiplyScalar(0.75 + relevo(p.x * 14, p.y * 14, p.z * 14, 2) * 0.8); };
const pedra: Tinta = (p, c) => { c.setRGB(0.16, 0.14, 0.14).multiplyScalar(0.75 + relevo(p.x * 6, p.y * 6, p.z * 6, 2) * 0.9); };
const ferro: Tinta = (p, c) => { c.setRGB(0.16, 0.15, 0.15).lerp(new Color(0.2, 0.07, 0.03), Math.max(0, relevo(p.x * 10, p.y * 10, p.z * 10, 2) * 2)); };
const madeira: Tinta = (p, c) => { c.setRGB(0.12, 0.06, 0.03).multiplyScalar(0.8 + 0.4 * Math.abs(Math.sin(p.x * 40 + relevo(p.x * 3, 0, p.z * 3, 1) * 6))); };

function femur() {
  const haste = new CylinderGeometry(0.035, 0.035, 0.55, 8).rotateZ(Math.PI / 2);
  const pontas = [-1, 1].flatMap((s) => [new SphereGeometry(0.06, 8, 6).translate(s * 0.28, 0, 0.025), new SphereGeometry(0.055, 8, 6).translate(s * 0.28, 0, -0.03)]);
  return pintar(mergeGeometries([haste, ...pontas].map((g) => { g.deleteAttribute("uv"); return g; })).translate(0, 0.05, 0), osso);
}

function cranio() {
  const lisa = new SphereGeometry(0.17, 20, 14); lisa.deleteAttribute("uv"); lisa.deleteAttribute("normal");
  const g = mergeVertices(lisa), pos = g.getAttribute("position"), d = new Vector3();
  for (let i = 0; i < pos.count; i++) {
    d.fromBufferAttribute(pos, i).normalize();
    // Órbitas fundas, nariz e a face achatada embaixo.
    let r = 0.17 * (d.z > 0 ? 1 - 0.18 * Math.max(0, d.z) * Math.max(0, -d.y - 0.1) : 1.08);
    for (const s of [-1, 1]) r -= 0.06 * Math.exp(-((d.x - s * 0.38) ** 2 + (d.y - 0.05) ** 2 + (d.z - 0.85) ** 2) * 30);
    r -= 0.035 * Math.exp(-(d.x ** 2 + (d.y + 0.25) ** 2 + (d.z - 0.95) ** 2) * 60);
    pos.setXYZ(i, d.x * r * 0.9, d.y * r, d.z * r * 1.1);
  }
  g.computeVertexNormals();
  const queixo = new BoxGeometry(0.16, 0.05, 0.1).translate(0, -0.14, 0.1); queixo.deleteAttribute("uv");
  return pintar(mergeGeometries([g, mergeVertices(queixo)]).rotateX(-0.3).translate(0, 0.13, 0), (p, c) => {
    osso(p, c);
    const fundo = Math.max(0, 0.13 - Math.hypot(p.x, p.y - 0.15, p.z - 0.16) * 0.6);
    c.multiplyScalar(1 - Math.min(0.8, fundo * 6));
  });
}

function pedras() {
  const lisa = new IcosahedronGeometry(0.2, 1); lisa.deleteAttribute("uv"); lisa.deleteAttribute("normal");
  const g = mergeVertices(lisa), pos = g.getAttribute("position"), d = new Vector3();
  for (let i = 0; i < pos.count; i++) {
    d.fromBufferAttribute(pos, i).normalize();
    const r = 0.2 * (1 + relevo(d.x * 2, d.y * 2, d.z * 2, 2) * 0.8);
    pos.setXYZ(i, d.x * r * 1.2, Math.max(-0.02, d.y * r * 0.6), d.z * r);
  }
  g.computeVertexNormals();
  return pintar(g.translate(0, 0.04, 0), pedra);
}

function espada() {
  const lamina = new BoxGeometry(0.06, 0.012, 0.5).translate(0, 0.02, 0.18);
  // Ponta quebrada em ângulo.
  const pos = lamina.getAttribute("position");
  for (let i = 0; i < pos.count; i++) if (pos.getZ(i) > 0.3) pos.setZ(i, pos.getZ(i) - (pos.getX(i) + 0.03) * 1.6);
  const guarda = new BoxGeometry(0.22, 0.03, 0.035).translate(0, 0.025, -0.08);
  const cabo = new CylinderGeometry(0.018, 0.018, 0.16, 6).rotateX(Math.PI / 2).translate(0, 0.025, -0.18);
  const pomo = new SphereGeometry(0.03, 8, 6).translate(0, 0.025, -0.27);
  return pintar(mergeGeometries([lamina, guarda, cabo, pomo].map((g) => { g.deleteAttribute("uv"); return g.index ? g : mergeVertices(g); })), (p, c) => (p.z < -0.12 && p.z > -0.26 ? madeira(p, c) : ferro(p, c)));
}

function escudo() {
  // Um escudo redondo de madeira, partido: falta um gomo.
  const disco = new CylinderGeometry(0.32, 0.32, 0.04, 20, 1, false, 0.6, Math.PI * 2 - 1.1).translate(0, 0.03, 0);
  const umbo = new SphereGeometry(0.07, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 0.05, 0);
  const aro = new CylinderGeometry(0.33, 0.33, 0.05, 20, 1, true, 0.6, Math.PI * 2 - 1.1).translate(0, 0.03, 0);
  return pintar(mergeGeometries([disco, umbo, aro].map((g) => { g.deleteAttribute("uv"); return g; })), (p, c) => (Math.hypot(p.x, p.z) > 0.31 || Math.hypot(p.x, p.z) < 0.08 ? ferro(p, c) : madeira(p, c)));
}

function costela() {
  const g = new CapsuleGeometry(0.018, 0.4, 3, 6).rotateZ(Math.PI / 2);
  const pos = g.getAttribute("position");
  for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), a = (x + 0.22) * 1.6; pos.setXYZ(i, Math.cos(a) * 0.3 - 0.3 + pos.getY(i) * 0.1, pos.getY(i) * 0.5 + 0.03, Math.sin(a) * 0.3 + pos.getZ(i)); }
  g.computeVertexNormals();
  return pintar(g, osso);
}

const DOBRAR = `
uniform float uDe, uPara; uniform vec3 uOnda;
varying vec3 vMundo;
float hR(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float nR(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hR(i), hR(i + vec2(1, 0)), f.x), mix(hR(i + vec2(0, 1)), hR(i + vec2(1, 1)), f.x), f.y); }
`;

/** Espalha os restos pela arena: sempre os mesmos lugares, sorteados de um jeito fixo. */
export function criarRestos(lado: number, limpeza: Limpeza, ambiente: Texture): InstancedMesh[] {
  const tipos: [BufferGeometry, number][] = [[femur(), 220], [cranio(), 70], [pedras(), 260], [espada(), 45], [escudo(), 30], [costela(), 140]];
  const sorte = (k: number) => { const s = Math.sin(k * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  const malhas: InstancedMesh[] = [];
  const m = new Matrix4(), q = new Quaternion(), p = new Vector3(), e = new Vector3(), eixo = new Vector3();
  let k = 0;
  tipos.forEach(([forma, quantos], t) => {
    const material = new MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: t === 2, envMap: ambiente, envMapIntensity: 0.5 });
    material.onBeforeCompile = (s) => {
      s.uniforms["uDe"] = limpeza.uDe; s.uniforms["uPara"] = limpeza.uPara; s.uniforms["uOnda"] = limpeza.uOnda;
      s.vertexShader = DOBRAR + s.vertexShader.replace("#include <worldpos_vertex>", `#include <worldpos_vertex>
        vMundo = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).xyz;`);
      s.fragmentShader = DOBRAR + s.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
        // O mesmo cálculo do chão: quanto este lugar já foi limpo.
        float d_ = length(vMundo.xz - uOnda.xy);
        float L_ = mix(uDe, uPara, 1. - smoothstep(uOnda.z - 1.5, uOnda.z, d_));
        // Sangue por cima, mais nas partes de baixo, que some com a limpeza.
        float sangue_ = clamp(smoothstep(.55, .8, nR(vMundo.xz * 19. + vMundo.y * 13.) * .6 + nR(vMundo.xz * 47.) * .4) * .6 + (1. - smoothstep(0., .1, vMundo.y)) * .7, 0., 1.);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.06, .002, .004), sangue_ * (1. - L_) * .9);`);
    };
    material.customProgramCacheKey = () => "restos";
    const malha = new InstancedMesh(forma, material, quantos);
    for (let i = 0; i < quantos; i++, k++) {
      // Juntam-se em montes: perto de uns pontos sorteados, alguns soltos.
      const monte = Math.floor(sorte(k) * 40), solto = sorte(k + 0.5) < 0.35;
      // O primeiro monte fica perto do centro, onde a partida começa.
      const cx = monte === 0 ? 3 : (sorte(monte + 1000) - 0.5) * (lado - 6), cz = monte === 0 ? -2.5 : (sorte(monte + 2000) - 0.5) * (lado - 6);
      const r = solto ? sorte(k + 3) * lado * 0.5 : sorte(k + 3) * 2.2, a = sorte(k + 4) * Math.PI * 2;
      const x = solto ? (sorte(k + 5) - 0.5) * (lado - 4) : cx + Math.cos(a) * r, z = solto ? (sorte(k + 6) - 0.5) * (lado - 4) : cz + Math.sin(a) * r;
      eixo.set(sorte(k + 7) - 0.5, 4, sorte(k + 8) - 0.5).normalize();
      q.setFromAxisAngle(new Vector3(0, 1, 0), sorte(k + 9) * Math.PI * 2).premultiply(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), eixo));
      const s = 0.8 + sorte(k + 10) * 0.5 * (t === 2 ? 2 : 1);
      malha.setMatrixAt(i, m.compose(p.set(x, 0, z), q, e.set(s, s, s)));
    }
    malha.receiveShadow = true;
    // Só o que tem altura faz sombra: crânios e pedras.
    malha.castShadow = t === 1 || t === 2;
    malhas.push(malha);
  });
  return malhas;
}
