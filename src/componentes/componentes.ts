export interface Posicao {
  x: number;
  z: number;
}

/** Catálogo de tudo o que uma entidade pode ter. Componente novo entra aqui. */
export interface Componentes {
  posicao: Posicao;
}
