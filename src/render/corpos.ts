import { BoxGeometry, type Material, Mesh, MeshStandardMaterial, type Scene } from "three";
import type { Componentes } from "../componentes/componentes";
import type { MundoLeitura } from "../mundo/mundo";

export const VISUAL: Record<Componentes["aparencia"], { tamanho: number; cor: string; brilha?: true }> = {
  heroi: { tamanho: 1, cor: "#d81e3a" },
  comum: { tamanho: 0.8, cor: "#a9c27a" },
  corredor: { tamanho: 0.55, cor: "#ff8a2b" },
  bruto: { tamanho: 1.5, cor: "#7d4fc4" },
  tiro: { tamanho: 0.3, cor: "#ffcf6b", brilha: true },
  chefe: { tamanho: 3, cor: "#1d1426" },
  bala: { tamanho: 0.45, cor: "#ff3b5c", brilha: true },
  gema: { tamanho: 0.25, cor: "#5ad1e6", brilha: true },
};

/** Por quanto tempo, em segundos, o inimigo fica branco depois de levar um tiro. */
const CLARAO = 0.09;

interface Corpo {
  cubo: Mesh;
  material: Material | Material[];
  /** A vida no quadro anterior, para perceber que caiu. */
  vida: number;
  clarao: number;
}

/** Devolve a função que mantém um cubo na cena para cada entidade que tem aparência. */
export function criarCorpos(cena: Scene): (mundo: MundoLeitura, dt: number) => void {
  const modelos = {
    heroi: criarModelo("heroi"),
    comum: criarModelo("comum"),
    corredor: criarModelo("corredor"),
    bruto: criarModelo("bruto"),
    tiro: criarModelo("tiro"),
    gema: criarModelo("gema"),
    chefe: criarModeloDoChefe(),
    bala: criarModelo("bala"),
  };
  const corpos = new Map<object, Corpo>();
  const branco = new MeshStandardMaterial({ color: "#ffffff", emissive: "#ffffff" });

  return (mundo, dt) => {
    const sumidos = new Set(corpos.keys());
    for (const entidade of mundo.with("posicao", "aparencia")) {
      sumidos.delete(entidade);
      const vida = entidade.vida?.resta ?? 0;
      let corpo = corpos.get(entidade);
      if (!corpo) {
        const novo = modelos[entidade.aparencia].clone();
        corpo = { cubo: novo, material: novo.material, vida, clarao: 0 };
        corpos.set(entidade, corpo);
        cena.add(novo);
      }
      const { cubo } = corpo;
      corpo.clarao = vida < corpo.vida ? CLARAO : Math.max(0, corpo.clarao - dt);
      corpo.vida = vida;
      cubo.material = corpo.clarao > 0 ? branco : corpo.material;
      cubo.position.x = entidade.posicao.x;
      cubo.position.z = entidade.posicao.z;
      // Pisca dez vezes por segundo enquanto está protegido.
      cubo.visible = Math.floor((entidade.vida?.protecao ?? 0) * 20) % 2 === 0;
    }
    for (const entidade of sumidos) {
      corpos.get(entidade)?.cubo.removeFromParent();
      corpos.delete(entidade);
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

/** O cubo do chefe com dois olhos acesos virados para a câmera. */
function criarModeloDoChefe(): Mesh {
  const corpo = criarModelo("chefe");
  const aceso = new MeshStandardMaterial({ color: "#ff2a2a", emissive: "#ff2a2a", emissiveIntensity: 2 });
  for (const lado of [-1, 1]) {
    const olho = new Mesh(new BoxGeometry(0.6, 0.3, 0.1), aceso);
    olho.position.set(lado * 0.65, 0.6, 1.5);
    corpo.add(olho);
  }
  return corpo;
}
