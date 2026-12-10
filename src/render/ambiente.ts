import { PMREMGenerator, type Texture, type WebGLRenderer } from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

/** O reflexo que aparece nos materiais molhados e polidos. */
export function criarAmbiente(tela: WebGLRenderer): Texture {
  return new PMREMGenerator(tela).fromScene(new RoomEnvironment(), 0.04).texture;
}
