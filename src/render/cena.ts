import { DirectionalLight, HemisphereLight, PerspectiveCamera, Scene, WebGLRenderer } from "three";
import type { MundoLeitura } from "../mundo/mundo";
import { montarArena } from "./arena";
import { criarCorpos } from "./corpos";

/** Onde a câmera fica em relação ao jogador: acima e um pouco para trás. */
const CAMERA = { y: 13, z: 9 };

/** Celular e tablet: desenha com menos detalhe para o quadro sair mais rápido. */
const TOQUE = matchMedia("(pointer: coarse)").matches;
const NITIDEZ = TOQUE ? 1.5 : 2;
const SOMBRA = TOQUE ? 1024 : 2048;

/** Monta a tela. Devolve a função que desenha o mundo do jeito que ele está agora. */
export function criarCena(alvo: HTMLElement): (mundo: MundoLeitura) => void {
  const tela = new WebGLRenderer({ antialias: true });
  tela.shadowMap.enabled = true;
  alvo.append(tela.domElement);

  const cena = new Scene();
  const camera = new PerspectiveCamera(50, 1, 0.1, 100);
  const sol = new DirectionalLight("#ffd9c9", 2);
  sol.position.set(6, 14, 4);
  sol.castShadow = true;
  for (const lado of ["left", "bottom"] as const) sol.shadow.camera[lado] = -18;
  for (const lado of ["right", "top"] as const) sol.shadow.camera[lado] = 18;
  sol.shadow.mapSize.set(SOMBRA, SOMBRA);
  cena.add(new HemisphereLight("#c9b0c9", "#3a2026", 1.5), sol, montarArena());

  const desenharCorpos = criarCorpos(cena);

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

  return (mundo) => {
    desenharCorpos(mundo);
    for (const { posicao } of mundo.with("jogador", "posicao")) {
      camera.position.set(posicao.x, CAMERA.y, posicao.z + CAMERA.z);
      camera.lookAt(posicao.x, 0.5, posicao.z);
    }
    tela.render(cena, camera);
  };
}
