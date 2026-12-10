import { World, type With } from "miniplex";
import type { Componentes } from "../componentes/componentes";

/** Os componentes são readonly para só entrarem e saírem por addComponent e removeComponent. */
export type Entidade = { readonly [C in keyof Componentes]?: Componentes[C] };

export type Com<C extends keyof Entidade> = With<Entidade, C>;

export type Mundo = World<Entidade>;

type SoLeitura<T> = T extends object ? { readonly [K in keyof T]: SoLeitura<T[K]> } : T;

/** O mundo visto por render e hud: consulta, mas não altera. */
export interface MundoLeitura {
  with<C extends keyof Entidade>(...componentes: C[]): Iterable<SoLeitura<Com<C>>>;
}

export function criarMundo(): Mundo {
  return new World<Entidade>();
}

/** O main.ts usa isto para entregar o mundo a render e hud. */
export function soLeitura(mundo: Mundo): MundoLeitura {
  return mundo as unknown as MundoLeitura;
}
