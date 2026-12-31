import * as T from "three";

/* ------------------------------------------------------------------ */
/* Partículas: quadradinhos sempre virados para a câmera, desenhados   */
/* todos de uma vez. Forma 0 = brilho redondo, 1 = estrela de 4 pontas, */
/* 2 = anel.                                                            */
/* ------------------------------------------------------------------ */

export interface Particula {
  x: number; y: number; z: number;
  vx?: number; vy?: number; vz?: number;
  gravidade?: number;
  vida: number;
  tam: [number, number];
  cor: [string, string];
  alfa: [number, number];
  forma?: number;
  giro?: number; vgiro?: number;
}
interface Viva { p: Particula; t: number; c0: T.Color; c1: T.Color; giro: number }

export type Particulas = ReturnType<typeof criarParticulas>;

/** Um lote de partículas: "aditiva" para brilho, normal para fumaça e sangue. */
export function criarParticulas(cena: T.Scene, maximo: number, aditiva: boolean) {
  const base = new T.PlaneGeometry(1, 1);
  const g = new T.InstancedBufferGeometry();
  g.index = base.index;
  g.setAttribute("position", base.getAttribute("position"));
  g.setAttribute("uv", base.getAttribute("uv"));
  const centro = new T.InstancedBufferAttribute(new Float32Array(maximo * 3), 3).setUsage(T.DynamicDrawUsage);
  const tam = new T.InstancedBufferAttribute(new Float32Array(maximo * 3), 3).setUsage(T.DynamicDrawUsage);
  const cor = new T.InstancedBufferAttribute(new Float32Array(maximo * 4), 4).setUsage(T.DynamicDrawUsage);
  g.setAttribute("aCentro", centro); g.setAttribute("aTam", tam); g.setAttribute("aCor", cor);
  g.instanceCount = 0;
  const material = new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: aditiva ? T.AdditiveBlending : T.NormalBlending,
    vertexShader: `
      attribute vec3 aCentro; attribute vec3 aTam; attribute vec4 aCor;
      varying vec2 vUv; varying vec4 vCor; varying float vForma;
      void main() {
        vUv = uv; vCor = aCor; vForma = aTam.z;
        vec4 mv = modelViewMatrix * vec4(aCentro, 1.);
        float c = cos(aTam.y), s = sin(aTam.y);
        mv.xy += mat2(c, s, -s, c) * position.xy * aTam.x;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      varying vec2 vUv; varying vec4 vCor; varying float vForma;
      void main() {
        vec2 q = (vUv - .5) * 2.; float d = length(q), a;
        if (vForma < .5) a = pow(clamp(1. - d, 0., 1.), 1.6);
        else if (vForma < 1.5) {
          vec2 k = abs(q);
          a = clamp(1. - (sqrt(k.x) + sqrt(k.y)), 0., 1.) * 2.2 + exp(-d * d * 18.) * .8;
        } else a = exp(-pow((d - .78) / .09, 2.)) + exp(-pow((d - .78) / .3, 2.)) * .25;
        a *= vCor.a;
        if (a < .004) discard;
        gl_FragColor = vec4(vCor.rgb, min(a, 1.));
        #include <colorspace_fragment>
      }`,
  });
  const malha = new T.Mesh(g, material);
  malha.frustumCulled = false;
  malha.renderOrder = aditiva ? 3 : 2;
  cena.add(malha);

  const vivas: Viva[] = [];
  const fixas: Viva[] = [];
  const tmp = new T.Color();

  function preparar(p: Particula): Viva {
    return { p, t: 0, c0: new T.Color(p.cor[0]), c1: new T.Color(p.cor[1]), giro: p.giro ?? 0 };
  }
  function escrever(i: number, v: Viva, k: number) {
    const { p } = v;
    centro.setXYZ(i, p.x, p.y, p.z);
    tam.setXYZ(i, p.tam[0] + (p.tam[1] - p.tam[0]) * k, v.giro, p.forma ?? 0);
    tmp.copy(v.c0).lerp(v.c1, k);
    cor.setXYZW(i, tmp.r, tmp.g, tmp.b, p.alfa[0] + (p.alfa[1] - p.alfa[0]) * k);
  }
  return {
    soltar(p: Particula) { if (vivas.length < maximo) vivas.push(preparar(p)); },
    /** Uma partícula que só vale neste quadro (brilho que acompanha algo). */
    fixa(p: Particula) { fixas.push(preparar(p)); },
    desenhar(dt: number) {
      let n = 0;
      for (let i = vivas.length - 1; i >= 0; i--) {
        const v = vivas[i];
        if (!v) continue;
        const p = v.p;
        v.t += dt;
        if (v.t >= p.vida) {
          // Tira trocando pela última da lista, sem empurrar as outras.
          const ultima = vivas.pop();
          if (ultima && ultima !== v) vivas[i] = ultima;
          continue;
        }
        p.vy = (p.vy ?? 0) + (p.gravidade ?? 0) * dt;
        p.x += (p.vx ?? 0) * dt; p.y += p.vy * dt; p.z += (p.vz ?? 0) * dt;
        if (p.gravidade && p.y < 0.03) { p.y = 0.03; p.vx = (p.vx ?? 0) * 0.5; p.vz = (p.vz ?? 0) * 0.5; p.vy = 0; }
        v.giro += (p.vgiro ?? 0) * dt;
      }
      for (const v of vivas) { if (n >= maximo) break; escrever(n++, v, v.t / v.p.vida); }
      for (const v of fixas) { if (n >= maximo) break; escrever(n++, v, 0); }
      fixas.length = 0;
      g.instanceCount = n;
      centro.needsUpdate = tam.needsUpdate = cor.needsUpdate = true;
    },
  };
}

/** O que os disparos recebem a cada quadro. */
export interface Disparo {
  id: object; x: number; z: number; vx: number; vz: number;
  /** Quantas cartas de Golpe forte o tiro carrega, até NIVEIS_DE_FORCA: muda a cor e a forma dele. */
  forca: number;
  /** Não é um tiro: é uma das armas que giram na coroa em volta da arcanista. */
  coroa?: boolean;
}
/** Depois deste nível o dano continua subindo, mas o desenho do tiro para de mudar. */
export const NIVEIS_DE_FORCA = 4;
/** Com muitos tiros no ar, cada um solta menos brilho, para um não apagar o outro. */
export const leveza = (quantos: number) => Math.min(1, Math.max(0.35, 6 / Math.max(1, quantos)));
export interface Ponto { x: number; z: number }
export const sorte = (a: number, b: number) => a + Math.random() * (b - a);
