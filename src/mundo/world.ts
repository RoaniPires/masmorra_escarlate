import { World, type With } from "miniplex";
import type { Components } from "../componentes/components";

/** Components are readonly so they only come and go through addComponent and removeComponent. */
export type Entity = { readonly [C in keyof Components]?: Components[C] };

export type EntityWith<C extends keyof Entity> = With<Entity, C>;

export type GameWorld = World<Entity>;

type DeepReadonly<T> = T extends object ? { readonly [K in keyof T]: DeepReadonly<T[K]> } : T;

/** The world as seen by the renderer and the HUD: they query it but do not change it. */
export interface ReadonlyWorld {
  with<C extends keyof Entity>(...components: C[]): Iterable<DeepReadonly<EntityWith<C>>>;
}

export function createWorld(): GameWorld {
  return new World<Entity>();
}

/** main.ts uses this to hand the world to the renderer and the HUD. */
export function asReadonly(world: GameWorld): ReadonlyWorld {
  return world as unknown as ReadonlyWorld;
}
