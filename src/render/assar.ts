import { LinearMipmapLinearFilter, Mesh, OrthographicCamera, PlaneGeometry, RepeatWrapping, Scene, ShaderMaterial, type Texture, WebGLRenderTarget, type WebGLRenderer } from "three";

/*
 * O piso de pedra, desenhado uma vez só numa textura que se repete a cada LADO casas. Sai em duas
 * folhas: "massa" (tom, sombra das juntas, o que cresce, veias da Tormenta) e "relevo" (inclinação
 * da pedra em x e z, aspereza, altura). Desenhar uma vez custa menos por quadro que o piso antigo,
 * e a textura encolhe sem serrilhar ao longe.
 */
export const LADO = 16;
const COMUM = `
varying vec2 vUv;
const float P = ${LADO}.;
float h1(vec2 p) { p = mod(p, 512.); vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
/* Ruído que emenda: "k" pontos por casa. */
float n1(vec2 p, float k, float s) { p *= k; vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); float m = P * k;
  #define H(o) h1(mod(i + o, m) + s)
  return mix(mix(H(vec2(0)), H(vec2(1,0)), f.x), mix(H(vec2(0,1)), H(vec2(1,1)), f.x), f.y); }
float fb(vec2 p, float k, float s) { return n1(p, k, s) * .5 + n1(p, k * 2., s + 11.) * .27 + n1(p, k * 4., s + 23.) * .15 + n1(p, k * 8., s + 37.) * .08; }
/* Laje: cada bloco de 2x2 casas é uma pedra só, duas ou quatro. Devolve a distância até a borda e o sorteio dela. */
vec3 laje(vec2 p) {
  p += (vec2(fb(p, 1., 3.), fb(p, 1., 71.)) - .5) * .22;
  float fila = floor(p.y / 2.); p.x += mod(fila, 2.) * 1.;
  vec2 c = floor(p / 2.), f = p - c * 2.; vec2 cm = mod(c, P / 2.);
  float s = h1(cm + 5.), cx = .8 + .4 * h1(cm + 9.), cy = .8 + .4 * h1(cm + 19.);
  vec2 a = vec2(0.), b = vec2(2.);
  if (s > .22) { bool deitada = h1(cm + 31.) > .5;
    if (deitada || s > .7) { if (f.y < cy) b.y = cy; else a.y = cy; }
    if (!deitada || s > .7) { if (a.y > 0. && s > .7) cx = 2. - cx; if (f.x < cx) b.x = cx; else a.x = cx; } }
  vec2 d = min(f - a, b - f);
  float r = .16; vec2 q = max(r - d, 0.);
  float borda = min(min(d.x, d.y), r - length(q) + max(0., min(d.x, d.y) - r));
  return vec3(borda, h1(cm * 7. + a * 13. + 2.), h1(cm * 3. + a * 29. + 8.));
}
float veias(vec2 p) {
  p += (vec2(fb(p, 1., 101.), fb(p, 1., 131.)) - .5) * 1.6;
  float a = abs(n1(p, .5, 151.) - .5), b = abs(n1(p, 1., 171.) - .5);
  return max(smoothstep(.034, .0, a), smoothstep(.04, .0, b) * .6);
}
float racha(vec2 p, float s) {
  float t = (p.x * 2. + p.y * (s > .8 ? 1. : -1.)) / 8. + (fb(p, 1., 211.) - .5) * .3 + (n1(p, 4., 5.) - .5) * .05 + (n1(p, 8., 7.) - .5) * .02;
  float a = abs(fract(t) - .5); return smoothstep(.009, .001, a) * step(.6, s) * smoothstep(.25, .5, n1(p, 2., 9.)); }
float altura(vec2 p) {
  vec3 l = laje(p); float gasto = n1(p, 2., 41.);
  float beira = smoothstep(.015, .09 + .1 * gasto, l.x - .03 * n1(p, 8., 61.));
  float h = beira * (.75 + .25 * l.y);
  h -= .2 * smoothstep(.62, .8, fb(p, 2., 81.)) * beira;
  h += (n1(p, 8., 91.) - .5) * .07 + (n1(p, 16., 95.) - .5) * .05;
  h -= racha(p, l.z) * .4 * beira;
  h += veias(p) * .07;
  return h;
}`;
const VERT = "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }";

export function assarPiso(tela: WebGLRenderer, pontos: number): { massa: Texture; relevo: Texture } {
  const cena = new Scene(), camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1), forma = new PlaneGeometry(2, 2);
  const folha = (corpo: string) => {
    const alvo = new WebGLRenderTarget(pontos, pontos, { depthBuffer: false, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, wrapS: RepeatWrapping, wrapT: RepeatWrapping });
    alvo.texture.anisotropy = 4;
    const quadro = new Mesh(forma, new ShaderMaterial({ vertexShader: VERT, fragmentShader: COMUM + `void main() { vec2 p = vUv * P; ${corpo} }`, depthTest: false }));
    quadro.frustumCulled = false;
    return { alvo, quadro };
  };
  const massa = folha(`vec3 l = laje(p); float r = racha(p, l.z);
    float tom = l.y * .5 + fb(p, 2., 45.) * .5; tom *= .82 + .36 * n1(p, 16., 55.);
    float oco = smoothstep(.0, .16, l.x) * (1. - .7 * r);
    float cresce = smoothstep(.17, .02, l.x - .1 * n1(p, 4., 65.)) * smoothstep(.3, .7, fb(p, 1., 75.));
    gl_FragColor = vec4(tom, oco, cresce, veias(p));`);
  const relevo = folha(`float e = P / ${pontos}. * 1.5; float h = altura(p);
    vec2 g = vec2(altura(p + vec2(e, 0.)) - altura(p - vec2(e, 0.)), altura(p + vec2(0., e)) - altura(p - vec2(0., e))) / (2. * e) * .085;
    gl_FragColor = vec4(clamp(g * .5 + .5, 0., 1.), .5 + .5 * n1(p, 8., 85.), h);`);
  const assar = () => {
    for (const { alvo, quadro } of [massa, relevo]) {
      cena.add(quadro);
      tela.setRenderTarget(alvo);
      tela.render(cena, camera);
      cena.remove(quadro);
    }
    tela.setRenderTarget(null);
  };
  assar();
  // O celular pode tomar a placa de vídeo com o jogo em segundo plano: na volta, o piso é refeito.
  tela.domElement.addEventListener("webglcontextrestored", assar);
  return { massa: massa.alvo.texture, relevo: relevo.alvo.texture };
}
