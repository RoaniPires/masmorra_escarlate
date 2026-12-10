/** Um instante, em segundos, e o valor que se quer nele. */
export type Marca = readonly [quando: number, valor: number];

/** Valor no instante t, passando suavemente de uma marca para a seguinte. */
export function entre(t: number, marcas: readonly Marca[]): number {
  let anterior: Marca | undefined;
  for (const marca of marcas) {
    if (t < marca[0]) {
      if (!anterior) return marca[1];
      const parte = (t - anterior[0]) / (marca[0] - anterior[0]);
      const suave = parte * parte * (3 - 2 * parte);
      return anterior[1] + (marca[1] - anterior[1]) * suave;
    }
    anterior = marca;
  }
  return anterior?.[1] ?? 0;
}
