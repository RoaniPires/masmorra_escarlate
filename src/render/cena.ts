import {
  BoxGeometry, DirectionalLight, HemisphereLight, Mesh, MeshStandardMaterial, PerspectiveCamera, Scene, WebGLRenderer,
} from "three";
import type { MundoLeitura } from "../mundo/mundo";
import { montarArena } from "./arena";

/** Onde a câmera fica em relação ao jogador: acima e um pouco para trás. */
const CAMERA = { y: 13, z: 9 };

/** Monta a tela. Devolve a função que desenha o mundo do jeito que ele está agora. */
export function criarCena(alvo: HTMLElement): (mundo: MundoLeitura) => void {
  const tela = new WebGLRenderer({ antialias: true });
  tela.shadowMap.enabled = true;
  alvo.append(tela.domElement);

  const cena = new Scene();
  const camera = new PerspectiveCamera(50, 1, 0.1, 100);
  const sol = new DirectionalLight("#ffd9c9", 1.6);
  sol.position.set(6, 14, 4);
  sol.castShadow = true;
  for (const lado of ["left", "bottom"] as const) sol.shadow.camera[lado] = -18;
  for (const lado of ["right", "top"] as const) sol.shadow.camera[lado] = 18;
  sol.shadow.mapSize.set(2048, 2048);
  cena.add(new HemisphereLight("#c9b0c9", "#2a1418", 1.2), sol, montarArena());

  const heroi = new Mesh(new BoxGeometry(1, 1, 1), new MeshStandardMaterial({ color: "#d81e3a" }));
  heroi.position.y = 0.5;
  heroi.castShadow = true;
  cena.add(heroi);

  function ajustarTamanho(): void {
    tela.setPixelRatio(Math.min(devicePixelRatio, 2));
    tela.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight;
    // Com a tela em pé, abre o ângulo para caber mais arena dos lados.
    camera.fov = camera.aspect < 1 ? 70 : 50;
    camera.updateProjectionMatrix();
  }
  addEventListener("resize", ajustarTamanho);
  ajustarTamanho();

  return (mundo) => {
    for (const { posicao } of mundo.with("posicao", "aparencia")) {
      heroi.position.x = posicao.x;
      heroi.position.z = posicao.z;
    }
    camera.position.set(heroi.position.x, CAMERA.y, heroi.position.z + CAMERA.z);
    camera.lookAt(heroi.position);
    tela.render(cena, camera);
  };
}
