import { BoxGeometry, Color, ConeGeometry, DoubleSide, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, OctahedronGeometry, PlaneGeometry, ShaderMaterial, Vector3, type BufferGeometry, type Scene } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { sorte, type Particulas } from "./particulas";

/* ------------------------------------------------------------------ */
/* O círculo de runas da Coroa Arcana: um desenho de luz que gira no   */
/* chão em volta da arcanista, com joias (ou adagas) flutuando no aro. */
/* É delas que saem os riscos de luz.                                  */
/* ------------------------------------------------------------------ */

/** Um lugar no ar, de onde um risco de luz pode sair. */
export interface Ponta { x: number; y: number; z: number }

/** Cores da coroa a cada Golpe forte: a sombra da joia, a cor dela e a luz. */
const DA_ESTRELA = [["#0b3a86", "#22b4f0", "#eafdff"], ["#160f7a", "#4a68ff", "#e6ebff"], ["#2a0a78", "#8f3cff", "#f3e2ff"], ["#3a0660", "#cc34f5", "#ffdcff"], ["#1c0030", "#f028cc", "#ffd9f8"]] as const;
const DA_ADAGA = [["#35107e", "#9a55ff", "#fbeaff"], ["#3b0c80", "#ac3cff", "#fbe0ff"], ["#450870", "#cc35f2", "#ffdcfb"], ["#3c0350", "#ea28cc", "#ffd0f6"], ["#220028", "#ff2aa6", "#ffd6ee"]] as const;

const JOIAS = 6;
const RAIO = 1.35;
const TAMANHO = 0.2;
/** As adagas são finas: precisam ser maiores que as joias para se ler. */
const ADAGA_MAIOR = 1.7;
/** Quanto as joias sobem quando a arcanista voa; o desenho fica no chão. */
const SUBIDA = 0.4;

/** Joia lapidada: losango comprido em pé, com cintura acima do meio. */
function joia(): BufferGeometry {
  const g = new OctahedronGeometry(1, 0);
  g.deleteAttribute("uv");
  g.scale(0.42, 1, 0.42);
  g.computeVertexNormals();
  return g;
}
/** Adaguinha em pé: lâmina de quatro faces, guarda e cabo. */
function adaguinha(): BufferGeometry {
  const lamina = new ConeGeometry(0.2, 1.25, 4).scale(1, 1, 0.45).translate(0, 0.45, 0);
  const guarda = new BoxGeometry(0.62, 0.1, 0.14).translate(0, -0.2, 0);
  const cabo = new BoxGeometry(0.11, 0.42, 0.11).translate(0, -0.44, 0);
  const g = mergeGeometries([lamina, guarda, cabo].map((p) => { const n = p.toNonIndexed(); n.deleteAttribute("uv"); return n; }));
  g.computeVertexNormals();
  return g;
}

/** Um lote de peças lapidadas: cada face pega a luz de um jeito, e a beira acende. */
function lote(cena: Scene, forma: BufferGeometry) {
  const cores = [0, 1, 2].map(() => new InstancedBufferAttribute(new Float32Array(JOIAS * 3), 3));
  ["aSombra", "aCor", "aLuz"].forEach((n, i) => forma.setAttribute(n, cores[i] as InstancedBufferAttribute));
  const material = new ShaderMaterial({
    vertexShader: `attribute vec3 aSombra, aCor, aLuz; varying vec3 vS, vC, vL, vN, vV;
      void main() { vS = aSombra; vC = aCor; vL = aLuz;
        vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.);
        vN = normalize(mat3(modelViewMatrix) * mat3(instanceMatrix) * normal); vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec3 vS, vC, vL, vN, vV;
      void main() {
        vec3 n = normalize(vN); if (dot(n, vV) < 0.) n = -n;
        float l = dot(n, normalize(vec3(-.55, .75, .35))) * .5 + .5;
        float brilho = pow(max(dot(reflect(-normalize(vec3(-.3, .8, .5)), n), vV), 0.), 10.);
        vec3 c = mix(vS, vC, smoothstep(.12, .5, l));
        c = mix(c, vL, clamp(smoothstep(.55, .9, l) * .85 + brilho, 0., 1.));
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }`,
    side: DoubleSide,
  });
  const malha = new InstancedMesh(forma, material, JOIAS);
  malha.frustumCulled = false; malha.count = 0; cena.add(malha);
  return { malha, cores };
}

export function criarCirculo(cena: Scene, brilho: Particulas) {
  const joias = lote(cena, joia()), adagas = lote(cena, adaguinha());
  const u = { uTime: { value: 0 }, uCor: { value: new Color() }, uSombra: { value: new Color() }, uLuz: { value: new Color() }, uLados: { value: 3 } };
  const circulo = new Mesh(new PlaneGeometry(3.6, 3.6).rotateX(-Math.PI / 2), new ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: u,
    vertexShader: `varying vec2 vP; void main() { vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `varying vec2 vP; uniform float uTime, uLados; uniform vec3 uCor, uSombra, uLuz;
      float anel(float r, float raio, float g) { return 1. - smoothstep(g, g + .018, abs(r - raio)); }
      vec2 gira(vec2 p, float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c) * p; }
      float seg(vec2 p, vec2 a, vec2 b) { vec2 q = p - a, d = b - a; return length(q - d * clamp(dot(q, d) / dot(d, d), 0., 1.)); }
      float poligono(vec2 p, float n, float raio) { float a = 6.28318 / n, f = mod(atan(p.y, p.x), a) - a * .5; return abs(length(p) * cos(f) - raio * cos(a * .5)); }
      float sorteio(float n) { return fract(sin(n * 91.7) * 4375.5); }
      void main() {
        float r = length(vP), t = 0.;
        t = max(anel(r, 1.5, .012), anel(r, 1.2, .008));
        // Runas: tracinhos sorteados em vinte e quatro casas, entre os dois aros.
        vec2 g = gira(vP, uTime * .45); float casa = (atan(g.y, g.x) + 3.14159) / 6.28318 * 24., k = floor(casa);
        vec2 c = vec2((fract(casa) - .5) * .36, r - 1.35);
        float d = seg(c, vec2(-.06 * sorteio(k), -.08), vec2(.06, .08 * (sorteio(k + 3.) * 2. - 1.)));
        d = min(d, seg(c, vec2(.0, -.08), vec2(0., .08)));
        d = min(d, seg(c, vec2(-.06, .08 * (sorteio(k + 7.) * 2. - 1.)), vec2(.05, .07)));
        t = max(t, (1. - smoothstep(.008, .026, d)) * .9);
        // A estrela de dentro gira ao contrário; ganha pontas com a força.
        vec2 e = gira(vP, -uTime * .6);
        float p = min(poligono(e, uLados, 1.2), poligono(gira(e, 3.14159 / uLados), uLados, 1.2));
        t = max(t, (1. - smoothstep(.006, .026, p)) * step(r, 1.21) * .75);
        float faixa = smoothstep(1.16, 1.22, r) * (1. - smoothstep(1.48, 1.54, r));
        float a = max(t, faixa * .5);
        if (a < .01) discard;
        gl_FragColor = vec4(mix(uSombra, mix(uCor, uLuz, t * .45), t), a);
        #include <colorspace_fragment>
      }`,
  }));
  circulo.visible = false;
  circulo.renderOrder = 1;
  cena.add(circulo);

  const pontas: Ponta[] = Array.from({ length: JOIAS }, () => ({ x: 0, y: 0, z: 0 }));
  const m4 = new Matrix4(), cor = new Color(), esc = new Vector3();
  let t = 0, subida = 0;

  return {
    apagar() {
      circulo.visible = false;
      joias.malha.count = adagas.malha.count = 0;
    },
    /** Põe o círculo em volta da arcanista e devolve onde cada joia está. */
    girar(centro: { x: number; z: number }, forca: number, adaga: boolean, voando: boolean, dt: number): readonly Ponta[] {
      t += dt;
      subida += ((voando ? SUBIDA : 0) - subida) * Math.min(1, dt * 8);
      const paleta = adaga ? DA_ADAGA : DA_ESTRELA, cores = paleta[forca] ?? paleta[0];
      circulo.visible = true;
      circulo.position.set(centro.x, 0.06, centro.z);
      u.uTime.value = t;
      // Com o Golpe forte, a estrela do meio ganha pontas.
      u.uLados.value = 3 + Math.floor(forca / 2);
      u.uSombra.value.set(cores[0]);
      u.uCor.value.set(cores[1]);
      u.uLuz.value.set(cores[2]);

      const usado = adaga ? adagas : joias;
      (adaga ? joias : adagas).malha.count = 0;
      const tam = TAMANHO * (1 + forca * 0.075) * (adaga ? ADAGA_MAIOR : 1);
      pontas.forEach((p, k) => {
        const a = (k / JOIAS) * Math.PI * 2 + t * 0.6;
        p.x = centro.x + Math.cos(a) * RAIO;
        p.y = 0.4 + subida + Math.sin(t * 2.4 + k * 1.9) * 0.08;
        p.z = centro.z + Math.sin(a) * RAIO;
        usado.malha.setMatrixAt(k, m4.makeRotationY(-t * 2.5 - k).scale(esc.setScalar(tam)).setPosition(p.x, p.y, p.z));
        usado.cores.forEach((atributo, i) => cor.set(cores[i] ?? cores[1]).toArray(atributo.array, k * 3));
        if (Math.random() < dt * 1.4) brilho.soltar({ x: p.x, y: p.y + 0.05, z: p.z, vida: 0.35, tam: [0.1, 0.42], cor: ["#ffffff", cores[1]], alfa: [0.9, 0], forma: 1, giro: sorte(0, 1) });
      });
      usado.malha.count = JOIAS;
      usado.malha.instanceMatrix.needsUpdate = true;
      for (const atributo of usado.cores) atributo.needsUpdate = true;
      return pontas;
    },
  };
}
