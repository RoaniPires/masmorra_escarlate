import { BoxGeometry, Group, Mesh, MeshStandardMaterial, PlaneGeometry, PointLight } from "three";
import { METADE } from "../calculo/arena";

/** Chão de lajes, quatro paredes e uma tocha em cada canto. */
export function montarArena(): Group {
  const arena = new Group();
  arena.add(montarChao());

  const pedra = new MeshStandardMaterial({ color: "#7a4650", roughness: 0.9 });
  const comprimento = METADE * 2 + 2;
  const borda = METADE + 0.5;
  for (const lado of [-1, 1]) {
    // A parede de baixo é mais baixa para não tampar o jogador.
    const altura = lado === 1 ? 0.6 : 2;
    const horizontal = new Mesh(new BoxGeometry(comprimento, altura, 1), pedra);
    horizontal.position.set(0, altura / 2, lado * borda);
    const vertical = new Mesh(new BoxGeometry(1, 1.2, comprimento), pedra);
    vertical.position.set(lado * borda, 0.6, 0);
    for (const parede of [horizontal, vertical]) {
      parede.receiveShadow = true;
      arena.add(parede);
    }
    arena.add(montarTocha(-borda, altura, lado * borda), montarTocha(borda, altura, lado * borda));
  }
  return arena;
}

/**
 * O chão de lajes numa peça só: o shader desenha cada laje, com o tom sorteado e a junta escura
 * entre elas. Custa o mesmo em qualquer tamanho de arena; antes era uma peça 3D por laje.
 */
function montarChao(): Mesh {
  const lado = METADE * 2;
  const forma = new PlaneGeometry(lado, lado);
  forma.rotateX(-Math.PI / 2);
  const material = new MeshStandardMaterial({ color: "#77575c", roughness: 1 });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vLaje;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvLaje = (modelMatrix * vec4(position, 1.)).xz;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vLaje;")
      .replace("#include <color_fragment>", `#include <color_fragment>
        // Cada laje tem um tom sorteado, de 80% a 115% da cor base, como antes.
        vec2 casa_ = floor(vLaje);
        float tom_ = fract(sin(dot(casa_, vec2(12.9898, 78.233))) * 43758.5453);
        diffuseColor.rgb *= .8 + tom_ * .35;
        // A junta: 3% de cada laje, escura, sem serrilhar de longe.
        vec2 borda_ = min(fract(vLaje), 1. - fract(vLaje));
        vec2 fino_ = fwidth(vLaje);
        float junta_ = 1. - min(smoothstep(.015 - fino_.x, .015 + fino_.x, borda_.x), smoothstep(.015 - fino_.y, .015 + fino_.y, borda_.y));
        diffuseColor.rgb *= 1. - junta_ * .85;`);
  };
  material.customProgramCacheKey = () => "chao-de-lajes";
  const chao = new Mesh(forma, material);
  chao.receiveShadow = true;
  return chao;
}

function montarTocha(x: number, y: number, z: number): Group {
  const tocha = new Group();
  const brasa = new Mesh(
    new BoxGeometry(0.35, 0.35, 0.35),
    new MeshStandardMaterial({ color: "#ff9a4a", emissive: "#ff6a1f", emissiveIntensity: 2 }),
  );
  brasa.position.y = 1.2;
  const haste = new Mesh(new BoxGeometry(0.15, 1.1, 0.15), new MeshStandardMaterial({ color: "#2a1a14" }));
  haste.position.y = 0.55;
  const luz = new PointLight("#ff7a3a", 90, 16);
  luz.position.y = 1.6;
  tocha.add(brasa, haste, luz);
  tocha.position.set(x, y, z);
  return tocha;
}
