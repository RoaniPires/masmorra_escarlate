import {
  type Camera, CustomBlending, DepthTexture, HalfFloatType, LinearFilter, Matrix4, MaxEquation, Mesh, OneFactor,
  OrthographicCamera, PlaneGeometry, type Scene, ShaderMaterial, Vector2, type WebGLRenderer, WebGLRenderTarget,
} from "three";
import { METADE } from "../calculo/arena";

/** Raio, em casas, do que o jogador enxerga em volta de si: quase uma tela inteira. */
export const AURA = 11;
/** Largura, em casas, da passagem do escuro para o visto. */
const BORDA = 2.5;
/** Quantos pontos do mapa da névoa cabem em cada casa: a borda é suave, dois bastam. */
const POR_CASA = 2;
/** Do centro até a borda do mapa da névoa, em casas: a arena e as paredes, com folga. */
const MEIA = METADE + 2;
const LADO = MEIA * 2 * POR_CASA;

export interface Nevoa {
  /** Acende o mapa num círculo. O que acende nunca mais apaga. */
  revelar: (x: number, z: number, raio: number) => void;
  /** Apaga tudo: partida nova. */
  apagar: () => void;
  /** Desenha a cena e escurece o que ainda não foi visto. */
  desenhar: (cena: Scene, camera: Camera, dt: number) => void;
  /** Prepara os shaders da cena do jeito que ela vai ser desenhada (numa imagem, antes da névoa). */
  compilar: (cena: Scene, camera: Camera) => void;
  ajustar: () => void;
}

/**
 * O mapa no escuro. Uma imagem do tamanho da arena, guardada na placa de vídeo, marca por onde o
 * jogador já passou; a própria placa carimba nela um círculo a cada passo, sem nada vir do processador.
 * a cena é desenhada numa imagem e um último passo escurece cada ponto que ainda não foi visto,
 * com uma névoa vermelha bem fraca se mexendo no escuro.
 */
export function criarNevoa(tela: WebGLRenderer): Nevoa {
  const mapa = new WebGLRenderTarget(LADO, LADO, { depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter });
  // O carimbo: um quadrado que vira um círculo de borda suave. Somar com "máximo" faz o que acendeu nunca apagar.
  const carimbo = { centro: new Vector2(), raio: { value: 0 } };
  const pincel = new Mesh(new PlaneGeometry(1, 1), new ShaderMaterial({
    uniforms: { uCentro: { value: carimbo.centro }, uRaio: carimbo.raio, uBorda: { value: BORDA }, uMeia: { value: MEIA } },
    blending: CustomBlending,
    blendEquation: MaxEquation,
    blendSrc: OneFactor,
    blendDst: OneFactor,
    depthTest: false,
    depthWrite: false,
    vertexShader: `
      uniform vec2 uCentro; uniform float uRaio, uMeia;
      varying vec2 vCasas;
      void main() {
        vCasas = position.xy * 2. * uRaio;
        gl_Position = vec4((uCentro + vCasas) / uMeia, 0., 1.);
      }`,
    fragmentShader: `
      uniform float uRaio, uBorda;
      varying vec2 vCasas;
      void main() { gl_FragColor = vec4(clamp((uRaio - length(vCasas)) / uBorda, 0., 1.)); }`,
  }));
  pincel.frustumCulled = false;

  // A cena vai para esta imagem, com a profundidade de cada ponto, para saber onde ele fica no chão.
  const imagem = new WebGLRenderTarget(1, 1, { samples: 4, type: HalfFloatType, depthTexture: new DepthTexture(1, 1) });
  const inversa = new Matrix4();
  const relogio = { value: 0 };
  const material = new ShaderMaterial({
    uniforms: {
      tCor: { value: imagem.texture },
      tProfundidade: { value: imagem.depthTexture },
      tMapa: { value: mapa.texture },
      uInversa: { value: inversa },
      uMeia: { value: MEIA },
      uT: relogio,
    },
    depthTest: false,
    depthWrite: false,
    vertexShader: `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = vec4(position.xy * 2., 0., 1.); }`,
    fragmentShader: `
      uniform sampler2D tCor, tProfundidade, tMapa;
      uniform mat4 uInversa;
      uniform float uMeia, uT;
      varying vec2 vUv;
      float acaso(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float ruido(vec2 p) {
        vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
        return mix(mix(acaso(i), acaso(i + vec2(1, 0)), f.x), mix(acaso(i + vec2(0, 1)), acaso(i + vec2(1, 1)), f.x), f.y);
      }
      void main() {
        vec3 cor = texture2D(tCor, vUv).rgb;
        float fundo = texture2D(tProfundidade, vUv).x;
        // De volta ao mundo: onde, no chão, está o que aparece neste ponto da tela.
        vec4 mundo = uInversa * vec4(vUv * 2. - 1., fundo * 2. - 1., 1.);
        vec2 noMapa = mundo.xz / mundo.w / (uMeia * 2.) + .5;
        float visto = texture2D(tMapa, noMapa).r;
        // O escuro não é preto chapado: uma névoa vermelha bem fraca se arrasta devagar.
        vec2 p = mundo.xz / mundo.w * .14;
        float n = ruido(p + vec2(uT * .05, uT * .03)) * .6 + ruido(p * 2.3 - vec2(uT * .04, -uT * .06)) * .4;
        vec3 escuro = mix(vec3(.0008, .0002, .0006), vec3(.011, .0012, .003), n * n);
        gl_FragColor = vec4(mix(escuro, cor, smoothstep(0., 1., visto)), 1.);
        #include <colorspace_fragment>
      }`,
  });
  const passo = new Mesh(new PlaneGeometry(1, 1), material);
  passo.frustumCulled = false;
  const final = new OrthographicCamera();

  const desenharFinal = (cena: Scene, camera: Camera) => {
    tela.setRenderTarget(imagem);
    tela.render(cena, camera);
    tela.setRenderTarget(null);
    inversa.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
    tela.render(passo, final);
  };

  return {
    revelar(x, z, raio) {
      carimbo.centro.set(x, z);
      carimbo.raio.value = raio;
      const limpar = tela.autoClear;
      tela.autoClear = false;
      tela.setRenderTarget(mapa);
      tela.render(pincel, final);
      tela.setRenderTarget(null);
      tela.autoClear = limpar;
    },
    apagar() {
      tela.setRenderTarget(mapa);
      tela.clear(true, false, false);
      tela.setRenderTarget(null);
    },
    desenhar(cena, camera, dt) {
      relogio.value += dt;
      desenharFinal(cena, camera);
    },
    compilar(cena, camera) {
      tela.setRenderTarget(imagem);
      tela.compile(cena, camera);
      tela.setRenderTarget(null);
      tela.compile(passo, final);
      tela.compile(pincel, final);
    },
    ajustar() {
      const tamanho = tela.getDrawingBufferSize(new Vector2());
      imagem.setSize(tamanho.x, tamanho.y);
    },
  };
}
