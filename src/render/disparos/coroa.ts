import { DoubleSide, InstancedBufferAttribute, InstancedMesh, Matrix4, PlaneGeometry, ShaderMaterial, Vector3, Color, type Scene } from "three";
import type { Weapon } from "../../componentes/components";
import { MIND_DAGGER } from "../../calculo/mind-dagger";
import type { Ponta } from "./circulo";
import { sorte, type Disparo, type Particulas } from "./particulas";

/* ------------------------------------------------------------------ */
/* A Coroa Arcana: o ataque quando há tiros demais para desenhar um a   */
/* um. Um círculo de runas gira em volta da arcanista, e cada tiro vira */
/* um risco fino de luz que sai de uma das joias dele. Só o desenho     */
/* muda: os tiros são os mesmos, com o mesmo dano e os mesmos alvos.    */
/* ------------------------------------------------------------------ */

/** Quantos tiros no ar, em média, bastam para a tela poluir. */
const LIMITE = 9;
/** Casas que um tiro costuma voar até acertar, e casas por segundo da estrela. */
const VOO = 5;
const RAPIDEZ_DA_ESTRELA = 16;

/** Diz se o ataque já solta tiros demais para desenhar cada um. */
export function pedeCoroa(arma: Pick<Weapon, "shots" | "interval" | "dagger" | "bounces">): boolean {
  const saltos = (arma.bounces ?? 0) + (arma.dagger ? MIND_DAGGER.bounces : 0);
  const voando = VOO / (arma.dagger ? MIND_DAGGER.speed : RAPIDEZ_DA_ESTRELA);
  return (arma.shots / arma.interval) * (1 + saltos) * voando >= LIMITE;
}

const ALTURA = 0.9;
const MAX = 160;
/** Dois riscos quase no mesmo lugar viram um só, e dois acertos quase juntos também. */
const PERTO = 0.45;
const DESCANSO = 0.12;
/** Só o tiro que nasce a até esta distância da arcanista sai da coroa; o que ricocheteia sai do inimigo. */
const DA_COROA = 1.6;
/** Segundos que o risco leva para deixar a joia de onde saiu e entrar no caminho do tiro. */
const SAIDA = 0.16;

/** De onde a câmera olha: os riscos ficam de frente para ela mesmo quando sobem ou descem. */
const OLHO = new Vector3(0, 13, 9).normalize();

/** A cor do risco a cada carta de Golpe forte, da estrela e da adaga: a beira e o miolo. */
const DA_ESTRELA = [["#12a8e0", "#eafdff"], ["#3355ff", "#e6ebff"], ["#7a1cff", "#f0ddff"], ["#c01cf0", "#ffd9ff"], ["#f01cc8", "#ffd6f8"]] as const;
const DA_ADAGA = [["#8a3cff", "#fbeaff"], ["#a030ff", "#fbe0ff"], ["#c428f0", "#ffd9fa"], ["#e81cc8", "#ffc8f4"], ["#ff1fa0", "#ffd0ee"]] as const;

export function criarCoroa(cena: Scene, brilho: Particulas) {
  let pontas: readonly Ponta[] = [];
  const eX = new Vector3(), eY = new Vector3(), eZ = new Vector3();
  const forma = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const beira = new InstancedBufferAttribute(new Float32Array(MAX * 3), 3);
  const miolo = new InstancedBufferAttribute(new Float32Array(MAX * 3), 3);
  forma.setAttribute("aBeira", beira);
  forma.setAttribute("aMiolo", miolo);
  // Mistura normal, e não soma de luz: muitos riscos juntos não viram um borrão branco.
  const material = new ShaderMaterial({
    transparent: true, depthWrite: false, side: DoubleSide,
    vertexShader: `attribute vec3 aBeira, aMiolo; varying vec3 vBeira, vMiolo; varying vec2 vUv;
      void main() { vUv = uv; vBeira = aBeira; vMiolo = aMiolo; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }`,
    fragmentShader: `varying vec3 vBeira, vMiolo; varying vec2 vUv;
      void main() {
        // Gota comprida: ponta redonda na frente, cauda que afina e some.
        float x = vUv.x, y = abs(vUv.y - .5) * 2.;
        float larga = pow(x, .8) * sqrt(clamp((1. - x) * 9., 0., 1.));
        float d = y / max(larga, .001);
        float a = (1. - smoothstep(.75, 1., d)) * smoothstep(0., .55, x);
        if (a < .01) discard;
        gl_FragColor = vec4(mix(vMiolo, vBeira, smoothstep(.2, .6, d)), a);
        #include <colorspace_fragment>
      }`,
  });
  const riscos = new InstancedMesh(forma, material, MAX);
  riscos.frustumCulled = false;
  riscos.count = 0;
  riscos.renderOrder = 3;
  cena.add(riscos);

  /** "desvio" leva do tiro até a joia de onde o risco saiu; "x", "y" e "z", onde ele foi desenhado por último. */
  const voando = new Map<object, { d: Disparo; idade: number; desvio: Ponta; x: number; y: number; z: number; rumo: Vector3; andou: number }>();
  const centroDaCoroa = { x: 0, z: 0 };
  let acertos: { x: number; z: number; t: number }[] = [];
  const m4 = new Matrix4(), pos = new Vector3(), esc = new Vector3(), cor = new Color();

  function acertar({ x, z, vx, vz }: Disparo, fora: string) {
    if (acertos.some((a) => Math.hypot(a.x - x, a.z - z) < PERTO * 1.6)) return;
    acertos.push({ x, z, t: 0 });
    const rumo = Math.atan2(vz, vx);
    brilho.soltar({ x, y: ALTURA, z, vida: 0.16, tam: [1.5, 0.5], cor: ["#ffffff", fora], alfa: [0.75, 0], forma: 1, giro: sorte(0, 3) });
    brilho.soltar({ x, y: ALTURA, z, vida: 0.22, tam: [0.3, 1.1], cor: [fora, fora], alfa: [0.6, 0], forma: 2 });
    for (let i = 0; i < 3; i++) {
      const a = rumo + sorte(-0.9, 0.9), v = sorte(3, 5);
      brilho.soltar({ x, y: ALTURA, z, vx: Math.cos(a) * v, vy: sorte(0.5, 2), vz: Math.sin(a) * v, gravidade: -6, vida: 0.28, tam: [0.22, 0.03], cor: ["#ffffff", fora], alfa: [0.9, 0], forma: 1 });
    }
  }

  /** Quanto falta do tiro que nasce até a joia mais próxima dele, que dá um lampejo ao disparar. */
  function sairDaCoroa({ x, z }: Disparo, fora: string): Ponta {
    const [primeira] = pontas;
    if (!primeira || Math.hypot(x - centroDaCoroa.x, z - centroDaCoroa.z) > DA_COROA) return { x: 0, y: 0, z: 0 };
    const longe = (p: Ponta) => Math.hypot(p.x - x, p.z - z);
    const joia = pontas.reduce((perto, outra) => (longe(outra) < longe(perto) ? outra : perto), primeira);
    brilho.soltar({ ...joia, vida: 0.1, tam: [0.45, 0.2], cor: ["#ffffff", fora], alfa: [0.3, 0], forma: 1 });
    return { x: joia.x - x, y: joia.y - ALTURA, z: joia.z - z };
  }

  return {
    /** De onde os próximos riscos saem: as joias do círculo, neste quadro. */
    sairDe(centro: { x: number; z: number }, novas: readonly Ponta[]) {
      centroDaCoroa.x = centro.x;
      centroDaCoroa.z = centro.z;
      pontas = novas;
    },
    /** Desenha cada tiro como um risco. Sem lista, só apaga o que restou, sem estourar. */
    riscar(lista: readonly Disparo[], adaga: boolean, dt: number, calado: boolean) {
      acertos = acertos.filter((a) => (a.t += dt) < DESCANSO);
      const cores = adaga ? DA_ADAGA : DA_ESTRELA;
      const sumidos = new Set(voando.keys());
      const postos: { x: number; z: number; vx: number; vz: number }[] = [];
      for (const d of lista) {
        sumidos.delete(d.id);
        const fora = (cores[d.forca] ?? cores[0])[0];
        let v = voando.get(d.id);
        if (!v) {
          const desvio = sairDaCoroa(d, fora);
          v = { d, idade: 0, desvio, x: d.x + desvio.x, y: ALTURA + desvio.y, z: d.z + desvio.z, rumo: new Vector3(d.vx, 0, d.vz).normalize(), andou: 0 };
          voando.set(d.id, v);
        }
        v.idade += dt;
        // O risco parte da joia e entra aos poucos no caminho do tiro.
        const resta = Math.max(0, 1 - v.idade / SAIDA) ** 2;
        const x = d.x + v.desvio.x * resta, z = d.z + v.desvio.z * resta;
        const y = ALTURA + v.desvio.y * resta;
        const passo = Math.hypot(x - v.x, y - v.y, z - v.z);
        if (passo > 0.02) v.rumo.set(x - v.x, y - v.y, z - v.z).normalize();
        v.y = y;
        v.andou += passo;
        v.x = x;
        v.z = z;
        const n = Math.hypot(d.vx, d.vz) || 1;
        // Junta os riscos que vão lado a lado para o mesmo rumo.
        if (postos.some((p) => Math.hypot(p.x - x, p.z - z) < PERTO && p.vx * d.vx + p.vz * d.vz > 0.85 * n * n)) continue;
        if (postos.length >= MAX) continue;
        const i = postos.length;
        postos.push({ x, z, vx: d.vx, vz: d.vz });
        // A cauda não passa para trás de onde o risco nasceu.
        const longo = Math.min(1.5, Math.max(0.12, v.andou));
        pos.set(x, y, z).addScaledVector(v.rumo, -longo * 0.5);
        eX.copy(v.rumo); eZ.crossVectors(eX, OLHO).normalize(); eY.crossVectors(eZ, eX);
        riscos.setMatrixAt(i, m4.makeBasis(eX, eY, eZ).scale(esc.set(longo, 1, 0.2 + d.forca * 0.035)).setPosition(pos));
        const [, dentro] = cores[d.forca] ?? cores[0];
        cor.set(fora).toArray(beira.array, i * 3);
        cor.set(dentro).toArray(miolo.array, i * 3);
      }
      for (const id of sumidos) {
        const v = voando.get(id);
        if (v && !calado) acertar(v.d, (cores[v.d.forca] ?? cores[0])[0]);
        voando.delete(id);
      }
      riscos.count = postos.length;
      riscos.instanceMatrix.needsUpdate = beira.needsUpdate = miolo.needsUpdate = true;
    },
  };
}
