import { DirectionalLight, HemisphereLight, InstancedBufferGeometry, InstancedMesh, MathUtils, Mesh, PerspectiveCamera, Scene, WebGLRenderer } from "three";
import type { MundoLeitura } from "../mundo/mundo";
import { criarAmbiente } from "./ambiente";
import { criarArcanista } from "./arcanista/arcanista";
import { montarArena } from "./arena";
import { criarCentelhas } from "./centelha/centelhas";
import { criarDisparos } from "./disparos/disparos";
import { criarParticulas } from "./disparos/particulas";
import { criarEstilhacos } from "./estilhacos";
import { criarGuardiao } from "./guardiao/guardiao";
import { AURA, criarNevoa } from "./nevoa";
import { criarPenitentes } from "./penitente/penitentes";
import { criarQuerubins } from "./querubim/querubins";
import { criarSinos } from "./sino/sinos";
import { criarTremor } from "./tremor";

/** Onde a câmera fica em relação ao jogador: acima e um pouco para trás. */
const CAMERA = { y: 13, z: 9 };

/** Celular e tablet: desenha com menos detalhe para o quadro sair mais rápido. */
const TOQUE = matchMedia("(pointer: coarse)").matches;
const NITIDEZ = TOQUE ? 1.5 : 2;
const SOMBRA = TOQUE ? 1024 : 2048;

/** Monta a tela. Devolve a função que desenha o mundo do jeito que ele está agora. */
export function criarCena(alvo: HTMLElement): (mundo: MundoLeitura, dt: number) => void {
  const tela = new WebGLRenderer({ antialias: true });
  tela.shadowMap.enabled = true;
  alvo.append(tela.domElement);

  const cena = new Scene();
  const camera = new PerspectiveCamera(50, 1, 0.1, 100);
  const nevoa = criarNevoa(tela);
  const sol = new DirectionalLight("#ffd9c9", 2);
  sol.position.set(6, 14, 4);
  sol.castShadow = true;
  for (const lado of ["left", "bottom"] as const) sol.shadow.camera[lado] = -18;
  for (const lado of ["right", "top"] as const) sol.shadow.camera[lado] = 18;
  sol.shadow.mapSize.set(SOMBRA, SOMBRA);
  const ceu = new HemisphereLight("#c9b0c9", "#3a2026", 1.5);
  // A arena é maior que a área da sombra: o sol acompanha a câmera (veja o fim de "desenhar").
  cena.add(ceu, sol, sol.target, montarArena());

  const estilhacos = criarEstilhacos(cena);
  const tremor = criarTremor(camera);
  const ambiente = criarAmbiente(tela);
  const desenharPenitentes = criarPenitentes(cena, ambiente);
  const desenharQuerubins = criarQuerubins(cena);
  const desenharSinos = criarSinos(cena, ambiente);
  const desenharArcanista = criarArcanista(cena, tela);
  // Partículas divididas por disparos e gemas: um lote que brilha e um de fumaça e sangue.
  const brilho = criarParticulas(cena, 3000, true);
  const fumaca = criarParticulas(cena, 1200, false);
  const desenharDisparos = criarDisparos(cena, ambiente, brilho, fumaca);
  const desenharCentelhas = criarCentelhas(cena, ambiente, brilho);
  const desenharGuardiao = criarGuardiao(cena, ambiente, {
    soltar: estilhacos.soltar,
    sacudir: tremor.sacudir,
    escurecer: (quanto) => {
      sol.intensity = 2 - quanto * 1.2;
      ceu.intensity = 1.5 - quanto;
    },
  });
  /** Para onde a câmera olha. */
  const foco = { x: 0, z: 0 };
  /** Onde o jogador foi visto por último, e onde o chefe chegou ou morreu. */
  const heroi = { x: 0, z: 0 };
  const palco = { x: 0, z: 0 };
  /** De 0 (câmera no jogador) a 1 (câmera no chefe). */
  let desvio = 0;
  /** A partida que está na tela e onde o jogador acendeu o mapa por último. */
  let partida: object | undefined;
  const aceso = { x: Infinity, z: Infinity };

  function ajustarTamanho(): void {
    tela.setPixelRatio(Math.min(devicePixelRatio, NITIDEZ));
    tela.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight;
    // Com a tela em pé, abre o ângulo para caber mais arena dos lados.
    camera.fov = camera.aspect < 1 ? 70 : 50;
    camera.updateProjectionMatrix();
    nevoa.ajustar();
  }
  addEventListener("resize", ajustarTamanho);
  ajustarTamanho();
  // Prepara tudo agora, para o jogo não engasgar quando o chefe aparecer.
  nevoa.compilar(cena, camera);
  aquecer();

  /**
   * Desenha a cena uma vez com tudo à mostra. Compilar não basta: a placa de vídeo só termina
   * de preparar cada shader no primeiro desenho de verdade, e sem isso a chegada do chefe travava.
   */
  function aquecer(): void {
    const devolver: (() => void)[] = [];
    cena.traverse((objeto) => {
      const { visible, frustumCulled } = objeto;
      objeto.visible = true;
      objeto.frustumCulled = false;
      devolver.push(() => {
        objeto.visible = visible;
        objeto.frustumCulled = frustumCulled;
      });
      if (objeto instanceof InstancedMesh && objeto.count === 0) {
        objeto.count = 1;
        devolver.push(() => {
          objeto.count = 0;
        });
      }
      const { geometry } = objeto instanceof Mesh ? objeto : { geometry: null };
      if (geometry instanceof InstancedBufferGeometry && geometry.instanceCount === 0) {
        geometry.instanceCount = 1;
        devolver.push(() => {
          geometry.instanceCount = 0;
        });
      }
    });
    nevoa.desenhar(cena, camera, 0);
    for (const voltar of devolver) voltar();
  }

  return (mundo, dt) => {
    estilhacos.desenhar(mundo, dt);
    desenharPenitentes(mundo, dt);
    desenharQuerubins(mundo, dt);
    desenharSinos(mundo, dt);
    desenharArcanista(mundo, dt);
    desenharDisparos(mundo, dt);
    desenharCentelhas(mundo, dt);
    brilho.desenhar(dt);
    fumaca.desenhar(dt);
    desenharGuardiao(mundo, dt);
    for (const jogador of mundo.with("jogador", "posicao")) {
      heroi.x = jogador.posicao.x;
      heroi.z = jogador.posicao.z;
      // Partida nova: o mapa volta a ficar todo no escuro.
      if (jogador !== partida) {
        partida = jogador;
        nevoa.apagar();
        aceso.x = Infinity;
      }
    }
    // Acende em volta do jogador; só quando ele andou um pouco, para não refazer à toa.
    if (Math.hypot(heroi.x - aceso.x, heroi.z - aceso.z) > 0.25) {
      nevoa.revelar(heroi.x, heroi.z, AURA);
      aceso.x = heroi.x;
      aceso.z = heroi.z;
    }
    const [chegando] = mundo.with("chegando", "posicao");
    if (chegando) {
      palco.x = chegando.posicao.x;
      palco.z = chegando.posicao.z;
      // O chefe sai do chão à vista: a cratera inteira acende.
      nevoa.revelar(palco.x, palco.z, 9);
    }
    for (const { evento, posicao } of mundo.with("evento", "posicao")) {
      if (evento.tipo !== "morte" || evento.quem !== "chefe") continue;
      palco.x = posicao.x;
      palco.z = posicao.z;
    }
    const [venceu] = mundo.with("venceu");
    const assistindo = chegando !== undefined || venceu !== undefined;
    desvio = MathUtils.damp(desvio, assistindo ? 1 : 0, assistindo ? 4 : 7, dt);
    if (!assistindo && desvio < 0.005) desvio = 0;
    foco.x = MathUtils.lerp(heroi.x, palco.x, desvio);
    foco.z = MathUtils.lerp(heroi.z, palco.z, desvio);
    camera.position.set(foco.x, CAMERA.y, foco.z + CAMERA.z);
    camera.lookAt(foco.x, 0.5, foco.z);
    sol.position.set(foco.x + 6, 14, foco.z + 4);
    sol.target.position.set(foco.x, 0, foco.z);
    tremor.aplicar(mundo, dt);
    nevoa.desenhar(cena, camera, dt);
  };
}
