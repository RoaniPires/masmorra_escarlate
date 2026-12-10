import { BufferAttribute, type BufferGeometry, type Curve, type Material, MeshDepthMaterial, RGBADepthPacking, Vector3 } from "three";

export const QUANTOS = 10;

/** O que o movimento dos tentáculos obedece. A placa de vídeo lê estes valores a cada quadro. */
export interface Ondas {
  tempo: { value: number };
  /** De 0 (vivos) a 1 (murchos no chão). */
  murcho: { value: number };
  /** Quanto o corpo está acima ou abaixo do lugar normal: a raiz dos tentáculos vai junto. */
  corpo: { value: number };
  /** Um por tentáculo: de 0 (debaixo do chão) a 1 (todo erguido). */
  erguido: { value: number[] };
  /** Um por tentáculo: de 0 (em pé) a 1 (deitado, no lugar normal). */
  deitado: { value: number[] };
}

export function criarOndas(): Ondas {
  return {
    tempo: { value: 0 },
    murcho: { value: 0 },
    corpo: { value: 0 },
    erguido: { value: Array<number>(QUANTOS).fill(1) },
    deitado: { value: Array<number>(QUANTOS).fill(1) },
  };
}

/**
 * Anota em cada ponto da peça em que tentáculo ele está, a que altura dele e de que lado.
 * Com isso a placa de vídeo consegue dobrar o tentáculo de outro jeito sem deformar a grossura.
 */
export function anotar(peca: BufferGeometry, qual: number, volta: number, curva: Curve<Vector3>, alturaDe: (ponto: number) => number): void {
  const pontos = peca.getAttribute("position");
  const normais = peca.getAttribute("normal");
  const fora = new Vector3(Math.cos(volta), 0, Math.sin(volta));
  const lado = new Vector3(-Math.sin(volta), 0, Math.cos(volta));
  const cima = new Vector3();
  const centro = new Vector3();
  const rumo = new Vector3();
  const v = new Vector3();

  const curvas = new Float32Array(pontos.count * 4);
  const fatias = new Float32Array(pontos.count * 3);
  const faces = new Float32Array(pontos.count * 3);
  const donos = new Float32Array(pontos.count * 2);
  for (let i = 0; i < pontos.count; i++) {
    const t = alturaDe(i);
    curva.getPointAt(t, centro);
    curva.getTangentAt(t, rumo);
    const angulo = Math.atan2(rumo.y, rumo.dot(fora));
    cima.copy(fora).multiplyScalar(-Math.sin(angulo));
    cima.y = Math.cos(angulo);
    curvas.set([t, centro.dot(fora), centro.y, angulo], i * 4);
    v.fromBufferAttribute(pontos, i).sub(centro);
    fatias.set([v.dot(lado), v.dot(cima), v.dot(rumo)], i * 3);
    v.fromBufferAttribute(normais, i);
    faces.set([v.dot(lado), v.dot(cima), v.dot(rumo)], i * 3);
    donos.set([qual, volta], i * 2);
  }
  peca.setAttribute("aCurva", new BufferAttribute(curvas, 4));
  peca.setAttribute("aFatia", new BufferAttribute(fatias, 3));
  peca.setAttribute("aFace", new BufferAttribute(faces, 3));
  peca.setAttribute("aDono", new BufferAttribute(donos, 2));
}

const ENTRADAS = `
uniform float uTempo, uMurcho, uCorpo, uErguido[${QUANTOS}], uDeitado[${QUANTOS}];
attribute vec4 aCurva; attribute vec3 aFatia, aFace; attribute vec2 aDono;
`;

const DOBRAR = `
  int qual = int(aDono.x + .5);
  float t_ = aCurva.x, fase = aDono.y * 3.;
  // A base tomba primeiro e a ponta vem atrasada, como um chicote.
  float tombo = smoothstep(0., 1., clamp(uDeitado[qual] * 1.8 - .8 * t_, 0., 1.));
  float longe_ = max(0., aCurva.y - .9);

  // Deitado no chão.
  float raio_ = aCurva.y + sin(uTempo * 1.7 + fase + longe_ * 2.) * .15 * longe_;
  float alto_ = aCurva.z + uCorpo * (1. - smoothstep(.12, .6, t_)) + (1. + sin(uTempo * 2.4 + fase + longe_ * 2.)) * .12 * longe_;
  float desvio_ = cos(uTempo * 1.5 + fase + longe_ * 2.) * .28 * longe_;
  raio_ *= 1. - .35 * uMurcho;
  alto_ = mix(alto_, -1.74, uMurcho * .9);

  // Em pé, saindo do buraco.
  float serpente = sin(uTempo * 5. + fase - t_ * 5.) * t_;
  raio_ = mix(.45 + 1.15 * t_ * t_ + .42 * serpente, raio_, tombo);
  alto_ = mix(-1.79 + 2.9 * (uErguido[qual] - 1. + t_), alto_, tombo) + sin(tombo * 3.14159) * .5 * t_;
  desvio_ = mix(cos(uTempo * 4.3 + fase - t_ * 3.) * .55 * t_, desvio_, tombo);
  float ang = mix(1.5 - .7 * t_ - .4 * serpente, aCurva.w, tombo);

  vec3 fora_ = vec3(cos(aDono.y), 0., sin(aDono.y)), lado_ = vec3(-sin(aDono.y), 0., cos(aDono.y));
  vec3 rumo_ = fora_ * cos(ang) + vec3(0., sin(ang), 0.);
  vec3 cima_ = -fora_ * sin(ang) + vec3(0., cos(ang), 0.);
`;
const NORMAL = "objectNormal = lado_ * aFace.x + cima_ * aFace.y + rumo_ * aFace.z;";
const POSICAO = `transformed = fora_ * raio_ + vec3(0., alto_, 0.) + lado_ * (desvio_ + aFatia.x) + cima_ * aFatia.y + rumo_ * aFatia.z;`;

/** Faz o material dobrar os tentáculos na placa de vídeo. */
export function ondular(material: Material, ondas: Ondas): void {
  const sombra = material instanceof MeshDepthMaterial;
  material.onBeforeCompile = (programa) => {
    programa.uniforms["uTempo"] = ondas.tempo;
    programa.uniforms["uMurcho"] = ondas.murcho;
    programa.uniforms["uCorpo"] = ondas.corpo;
    programa.uniforms["uErguido"] = ondas.erguido;
    programa.uniforms["uDeitado"] = ondas.deitado;
    // A sombra não usa a normal, então a dobra é calculada junto com a posição.
    programa.vertexShader =
      ENTRADAS +
      programa.vertexShader
        .replace("#include <beginnormal_vertex>", sombra ? "#include <beginnormal_vertex>" : `#include <beginnormal_vertex>\n${DOBRAR}${NORMAL}`)
        .replace("#include <begin_vertex>", `#include <begin_vertex>\n${sombra ? DOBRAR : ""}${POSICAO}`);
  };
}

/** Material da sombra, para ela se mexer junto com os tentáculos. */
export function criarSombra(ondas: Ondas): MeshDepthMaterial {
  const material = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
  ondular(material, ondas);
  return material;
}
