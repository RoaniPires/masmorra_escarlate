export function achar(id: string): HTMLElement {
  const elemento = document.getElementById(id);
  if (!elemento) throw new Error(`A página não tem o elemento #${id}.`);
  return elemento;
}
