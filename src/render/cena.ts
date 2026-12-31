import { ACESFilmicToneMapping, Color, DirectionalLight, Fog, HemisphereLight, InstancedBufferGeometry, InstancedMesh, MathUtils, Mesh, PerspectiveCamera, Scene, WebGLRenderer } from "three";
import type { ReadonlyWorld } from "../mundo/world";
import { criarAmbiente } from "./ambiente";
import { criarArcanista } from "./arcanista/arcanista";
import { montarArena } from "./arena";
import { criarAr } from "./ar";
import { criarParedes } from "./paredes/paredes";
import { luzesDasTochas, planejarParedes } from "./paredes/plano";
import { criarChao } from "./chao";
import { criarLimpeza } from "./limpeza";
import { criarRestos } from "./restos";
import { ARENA_HALF_SIZE } from "../calculo/arena";
import { criarCentelhas } from "./centelha/centelhas";
import { criarCoracaoCaido } from "./coracao/caido";
import { criarDisparos } from "./disparos/disparos";
import { criarParticulas } from "./disparos/particulas";
import { criarEstilhacos } from "./estilhacos";
import { criarGuardiao } from "./guardiao/guardiao";
import { criarPenitentes } from "./penitente/penitentes";
import { criarQuerubins } from "./querubim/querubins";
import { criarBolotas } from "./semeador/bolotas";
import { criarSemeadores } from "./semeador/semeadores";
import { criarEscaravelhos } from "./escaravelho/escaravelhos";
import { criarLorde } from "./lorde/lorde";
import { criarSinos } from "./sino/sinos";
import { criarVivas } from "./viva/vivas";
import { criarTremor } from "./tremor";
import { criarContato } from "./contato";
import { criarNevasca } from "./nevasca";

/** Onde a câmera fica em relação ao jogador: acima e um pouco para trás. */
const CAMERA = { y: 13, z: 9 };

/** A luz vem de trás e do lado, baixa: desenha o contorno de todos e puxa sombras compridas para a câmera. */
const SOL = 3.4;
const CEU = 1.25;
const RUMO = { x: -7, y: 10, z: -6 };

/** Celular e tablet: desenha com menos detalhe para o quadro sair mais rápido. */
const TOQUE = matchMedia("(pointer: coarse)").matches;
const NITIDEZ = TOQUE ? 1.5 : 2;
const SOMBRA = TOQUE ? 1024 : 2048;

/** Monta a tela. Devolve a função que desenha o mundo do jeito que ele está agora. */
export function createScene(alvo: HTMLElement): (world: ReadonlyWorld, dt: number) => void {
  const tela = new WebGLRenderer({ antialias: true });
  tela.shadowMap.enabled = true;
  tela.toneMapping = ACESFilmicToneMapping;
  tela.toneMappingExposure = 1.15;
  alvo.append(tela.domElement);

  const cena = new Scene();
  const camera = new PerspectiveCamera(50, 1, 0.1, 100);
  const sol = new DirectionalLight("#cfd6ff", SOL);
  sol.position.set(RUMO.x, RUMO.y, RUMO.z);
  sol.castShadow = true;
  for (const lado of ["left", "bottom"] as const) sol.shadow.camera[lado] = -18;
  for (const lado of ["right", "top"] as const) sol.shadow.camera[lado] = 18;
  sol.shadow.mapSize.set(SOMBRA, SOMBRA);
  const ceu = new HemisphereLight("#c9b0c9", "#3a2026", CEU);
  const ambiente = criarAmbiente(tela);
  const plano = planejarParedes(ARENA_HALF_SIZE);
  const { chao, limpeza } = criarChao(ARENA_HALF_SIZE * 2, ambiente, luzesDasTochas(plano), tela, TOQUE ? 1024 : 2048);
  const paredes = criarParedes(plano, limpeza, ambiente);
  const fundo = new Color();
  cena.background = fundo;
  cena.fog = new Fog(0, 17, 44);
  cena.fog.color = fundo;
  const limpar = criarLimpeza(limpeza, ceu, sol, fundo);
  // A arena é maior que a área da sombra: o sol acompanha a câmera (veja o fim de "desenhar").
  cena.add(ceu, sol, sol.target, montarArena(chao, paredes.grupo), ...criarRestos(ARENA_HALF_SIZE * 2, limpeza, ambiente), criarAr(limpeza, paredes.foco));

  const desenharContato = criarContato(cena);
  const estilhacos = criarEstilhacos(cena);
  const tremor = criarTremor(camera);
  const desenharPenitentes = criarPenitentes(cena, ambiente);
  const desenharQuerubins = criarQuerubins(cena);
  const desenharSinos = criarSinos(cena, ambiente);
  const desenharSemeadores = criarSemeadores(cena, ambiente);
  const desenharArcanista = criarArcanista(cena, tela, ambiente);
  // Partículas divididas por disparos e gemas: um lote que brilha e um de fumaça e sangue.
  const brilho = criarParticulas(cena, 3000, true);
  const fumaca = criarParticulas(cena, 2000, false);
  const desenharDisparos = criarDisparos(cena, ambiente, brilho, fumaca);
  const desenharCentelhas = criarCentelhas(cena, ambiente, brilho);
  const desenharCoracao = criarCoracaoCaido(cena, ambiente, brilho);
  const desenharBolotas = criarBolotas(cena, brilho, fumaca);
  const desenharVivas = criarVivas(cena, ambiente, brilho, fumaca);
  const desenharEscaravelhos = criarEscaravelhos(cena, ambiente, brilho);
  const desenharLorde = criarLorde(cena, ambiente, brilho, fumaca);
  const desenharNevasca = criarNevasca(cena, fumaca);
  const desenharGuardiao = criarGuardiao(cena, ambiente, {
    soltar: estilhacos.soltar,
    sacudir: tremor.sacudir,
    escurecer: (quanto) => {
      sol.intensity = SOL * (1 - quanto * 0.6);
      ceu.intensity = CEU * (1 - quanto * 0.66);
    },
  });
  /** Para onde a câmera olha. */
  const foco = { x: 0, z: 0 };
  /** Onde o jogador foi visto por último, e onde o chefe chegou. */
  const heroi = { x: 0, z: 0 };
  const palco = { x: 0, z: 0 };
  /** De 0 (câmera no jogador) a 1 (câmera no chefe). */
  let desvio = 0;

  function ajustarTamanho(): void {
    tela.setPixelRatio(Math.min(devicePixelRatio, NITIDEZ));
    tela.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight;
    // Com a tela em pé, abre o ângulo para caber mais arena dos lados.
    camera.fov = camera.aspect < 1 ? 70 : 50;
    camera.updateProjectionMatrix();
  }
  addEventListener("resize", ajustarTamanho);
  ajustarTamanho();
  // Prepara tudo agora, para o jogo não engasgar quando o chefe aparecer.
  tela.compile(cena, camera);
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
    tela.render(cena, camera);
    for (const voltar of devolver) voltar();
  }

  return (world, dt) => {
    limpar(world, dt);
    desenharContato(world);
    estilhacos.desenhar(world, dt);
    desenharPenitentes(world, dt);
    desenharQuerubins(world, dt);
    desenharSinos(world, dt);
    desenharSemeadores(world, dt);
    desenharArcanista(world, dt);
    desenharDisparos(world, dt);
    desenharCentelhas(world, dt);
    desenharCoracao(world, dt);
    desenharBolotas(world, dt);
    desenharVivas(world, dt);
    desenharEscaravelhos(world, dt);
    desenharLorde(world, dt);
    desenharNevasca(world, dt);
    brilho.desenhar(dt);
    fumaca.desenhar(dt);
    desenharGuardiao(world, dt);
    for (const { position } of world.with("player", "position")) {
      heroi.x = position.x;
      heroi.z = position.z;
    }
    const [chegando] = world.with("arriving", "position");
    if (chegando) {
      palco.x = chegando.position.x;
      palco.z = chegando.position.z;
    }
    // Só a chegada do chefe puxa a câmera: quando ele cai, a luta segue e a câmera fica no jogador.
    const assistindo = chegando !== undefined;
    desvio = MathUtils.damp(desvio, assistindo ? 1 : 0, assistindo ? 4 : 7, dt);
    if (!assistindo && desvio < 0.005) desvio = 0;
    foco.x = MathUtils.lerp(heroi.x, palco.x, desvio);
    foco.z = MathUtils.lerp(heroi.z, palco.z, desvio);
    camera.position.set(foco.x, CAMERA.y, foco.z + CAMERA.z);
    paredes.foco.set(heroi.x, 0, heroi.z);
    camera.lookAt(foco.x, 0.5, foco.z);
    sol.position.set(foco.x + RUMO.x, RUMO.y, foco.z + RUMO.z);
    sol.target.position.set(foco.x, 0, foco.z);
    tremor.aplicar(world, dt);
    tela.render(cena, camera);
  };
}
