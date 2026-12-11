import { BoxGeometry, type Material, Mesh, MeshStandardMaterial, type Scene } from "three";
import type { Componentes } from "../componentes/componentes";
import type { MundoLeitura } from "../mundo/mundo";

export const VISUAL: Record<Componentes["aparencia"], { tamanho: number; cor: string; brilha?: true }> = {
  heroi: { tamanho: 1, cor: "#d81e3a" },
  comum: { tamanho: 0.8, cor: "#8f1424" },
  corredor: { tamanho: 0.55, cor: "#b9ae9f" },
  bruto: { tamanho: 1.5, cor: "#8a1e26" },
  tiro: { tamanho: 0.3, cor: "#ffcf6b", brilha: true },
  chefe: { tamanho: 3, cor: "#7a1a26" },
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

/** Devolve a função que mantém um cubo na cena para cada entidade que tem aparência, menos as que têm modelo próprio. */
export function criarCorpos(cena: Scene): (mundo: MundoLeitura, dt: number) => void {
  const modelos = {
    gema: criarModelo("gema"),
  };
  const corpos = new Map<object, Corpo>();
  const branco = new MeshStandardMaterial({ color: "#ffffff", emissive: "#ffffff" });

  return (mundo, dt) => {
    const sumidos = new Set(corpos.keys());
    for (const entidade of mundo.with("posicao", "aparencia")) {
      const { aparencia } = entidade;
      // O herói, os disparos e os inimigos têm modelo próprio, em arcanista/, disparos/, guardiao/, penitente/, querubim/ e sino/.
      if (aparencia === "heroi" || aparencia === "tiro" || aparencia === "bala" || aparencia === "chefe" || aparencia === "comum" || aparencia === "corredor" || aparencia === "bruto") continue;
      sumidos.delete(entidade);
      const vida = entidade.vida?.resta ?? 0;
      let corpo = corpos.get(entidade);
      if (!corpo) {
        const novo = modelos[aparencia].clone();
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
