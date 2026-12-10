import { BoxGeometry, Mesh, MeshStandardMaterial, type Scene } from "three";
import type { Componentes } from "../componentes/componentes";
import type { MundoLeitura } from "../mundo/mundo";

const VISUAL: Record<Componentes["aparencia"], { tamanho: number; cor: string; brilha?: true }> = {
  heroi: { tamanho: 1, cor: "#d81e3a" },
  comum: { tamanho: 0.8, cor: "#a9c27a" },
  corredor: { tamanho: 0.55, cor: "#ff8a2b" },
  bruto: { tamanho: 1.5, cor: "#7d4fc4" },
  tiro: { tamanho: 0.3, cor: "#ffcf6b", brilha: true },
  gema: { tamanho: 0.25, cor: "#5ad1e6", brilha: true },
};

/** Devolve a função que mantém um cubo na cena para cada entidade que tem aparência. */
export function criarCorpos(cena: Scene): (mundo: MundoLeitura) => void {
  const modelos = {
    heroi: criarModelo("heroi"),
    comum: criarModelo("comum"),
    corredor: criarModelo("corredor"),
    bruto: criarModelo("bruto"),
    tiro: criarModelo("tiro"),
    gema: criarModelo("gema"),
  };
  const cubos = new Map<object, Mesh>();

  return (mundo) => {
    const sumidos = new Set(cubos.keys());
    for (const entidade of mundo.with("posicao", "aparencia")) {
      sumidos.delete(entidade);
      let cubo = cubos.get(entidade);
      if (!cubo) {
        cubo = modelos[entidade.aparencia].clone();
        cubos.set(entidade, cubo);
        cena.add(cubo);
      }
      cubo.position.x = entidade.posicao.x;
      cubo.position.z = entidade.posicao.z;
      // Pisca dez vezes por segundo enquanto está protegido.
      cubo.visible = Math.floor((entidade.vida?.protecao ?? 0) * 20) % 2 === 0;
    }
    for (const entidade of sumidos) {
      cubos.get(entidade)?.removeFromParent();
      cubos.delete(entidade);
    }
  };
}

function criarModelo(aparencia: Componentes["aparencia"]): Mesh {
  const { tamanho, cor, brilha } = VISUAL[aparencia];
  const modelo = new Mesh(
    new BoxGeometry(tamanho, tamanho, tamanho),
    new MeshStandardMaterial({ color: cor, emissive: brilha ? cor : "#000000" }),
  );
  modelo.position.y = tamanho / 2;
  modelo.castShadow = true;
  return modelo;
}
