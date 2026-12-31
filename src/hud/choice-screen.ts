import type { Upgrade } from "../componentes/components";
import type { ReadonlyWorld } from "../mundo/world";
import { findElement } from "./element";
import { ICONS } from "./icons";

const TEXTS: Record<Upgrade, { title: string; effect: string; value: string }> = {
  fireRate: { title: "Dedo leve", effect: "Atira mais rápido", value: "−20% de espera" },
  speed: { title: "Pés ligeiros", effect: "Anda mais rápido", value: "+12% de velocidade" },
  health: { title: "Coração extra", effect: "Mais um coração, para sempre, e cura todos os outros", value: "+1 coração" },
  shots: { title: "Mira dividida", effect: "Mais 1 tiro por vez, cada um num inimigo diferente", value: "+1 tiro" },
  magnet: { title: "Ímã", effect: "Puxa agora todas as gemas do chão e, depois, as de mais longe", value: "+50% de alcance" },
  dagger: { title: "Adaga Mental", effect: "Troca o tiro por adagas mais lentas, que saltam para outro inimigo e paralisam quem aguenta", value: "Paralisa por 0,8 s" },
  pulse: { title: "Pulso Glacial", effect: "Troca o tiro por uma nevasca em volta de você: quem fica dentro esfria até congelar e perde vida", value: "Congela em 1,2 s" },
  area: { title: "Nevasca maior", effect: "A nevasca alcança mais longe", value: "+15% de raio" },
  bounce: { title: "Ricochete", effect: "Cada tiro que acerta salta para outro inimigo", value: "+1 salto" },
  power: { title: "Golpe forte", effect: "Todo ataque fere mais", value: "+50% de dano" },
  cold: { title: "Frio cortante", effect: "Quem entra na nevasca congela mais rápido", value: "−15% de tempo" },
};

/** How long the chosen card's animation lasts before the game resumes, in milliseconds. */
const CHOSEN_DELAY = 450;

/**
 * Paints an upgrade's own art inside the card's window and tells whether it did. Those without art of
 * their own keep the default symbol.
 */
export type PaintArt = (upgrade: Upgrade, artWindow: HTMLElement) => boolean;

/** A card built only once: on each choice, just the text and the art change. */
interface Card {
  button: HTMLButtonElement;
  artWindow: HTMLElement;
  name: HTMLElement;
  effect: HTMLElement;
  value: HTMLElement;
}

const useSymbol = (id: string, className: string): string => `<svg class="${className}"><use href="#${id}"/></svg>`;

const TEMPLATE = `
  <div class="face back">${useSymbol("s-back", "")}</div>
  <div class="face front">
    ${useSymbol("s-star", "watermark")}
    <div class="art"></div>
    ${useSymbol("s-frame", "frame")}${useSymbol("s-window", "frame window")}
    ${useSymbol("s-ribbon", "ribbon")}<span class="name"></span>${useSymbol("s-divider", "divider")}
    <span class="effect"></span>
    <span class="value"><svg viewBox="0 0 16 16"><path d="M8 1 L9.5 6.5 L15 8 L9.5 9.5 L8 15 L6.5 9.5 L1 8 L6.5 6.5Z" fill="currentColor"/></svg><span></span></span>
  </div>`;

const SPARKS = Array.from(
  { length: 7 },
  (_, k) => `<i class="spark" style="left:${12 + k * 12}%;top:${62 + (k % 3) * 11}%;animation-delay:${(k * 0.47).toFixed(2)}s"></i>`,
).join("");

function createCard(index: number, onClick: (index: number) => void): Card {
  const button = document.createElement("button");
  button.className = "card";
  button.style.setProperty("--i", String(index));
  button.innerHTML = TEMPLATE;
  button.addEventListener("click", () => onClick(index));
  const part = (selector: string): HTMLElement => {
    const element = button.querySelector<HTMLElement>(selector);
    if (!element) throw new Error(`The card has no ${selector}.`);
    return element;
  };
  return { button, artWindow: part(".art"), name: part(".name"), effect: part(".effect"), value: part(".value span") };
}

function fillCard(card: Card, upgrade: Upgrade, paintArt: PaintArt): void {
  const { title, effect, value } = TEXTS[upgrade];
  card.name.textContent = title;
  card.effect.textContent = effect;
  card.value.textContent = value;
  card.artWindow.replaceChildren();
  if (!paintArt(upgrade, card.artWindow)) card.artWindow.innerHTML = symbolArt(upgrade);
  // restarts the entrance: the cards arrive face down and turn over
  card.button.classList.remove("enter", "chosen", "rejected");
  void card.button.offsetWidth;
  card.button.classList.add("enter");
}

function symbolArt(upgrade: Upgrade): string {
  return `<div class="rays"></div>${useSymbol("s-runes", "runes")}${useSymbol("s-runes2", "runes inner")}<div class="floor"></div>${SPARKS}
    <svg class="icon" viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round">${ICONS[upgrade]}</svg>`;
}

/** Shows the upgrades when the player levels up. */
export function createChoiceScreen(
  onChoose: (upgrade: Upgrade) => void,
  paintArt: PaintArt = () => false,
): (world: ReadonlyWorld) => void {
  const screen = findElement("choice");
  const list = findElement("options");
  let shown: readonly Upgrade[] | null = null;
  let choosing = false;

  const choose = (index: number): void => {
    const upgrade = shown?.[index];
    if (!upgrade || choosing) return;
    choosing = true;
    cards.forEach((card, k) => card.button.classList.add(k === index ? "chosen" : "rejected"));
    setTimeout(() => onChoose(upgrade), CHOSEN_DELAY);
  };
  const cards = [0, 1, 2].map((k) => createCard(k, choose));

  addEventListener("keydown", (e) => {
    if (/^(Digit|Numpad)[1-3]$/.test(e.code)) choose(Number(e.code.at(-1)) - 1);
  });

  return (world) => {
    const [player] = world.with("choice");
    const options = player?.choice.options ?? null;
    if (options === shown) return;
    shown = options;
    choosing = false;
    screen.hidden = !options;
    if (!options) return;

    list.replaceChildren(
      ...options.flatMap((upgrade, k) => {
        const card = cards[k];
        if (!card) return [];
        fillCard(card, upgrade, paintArt);
        return [card.button];
      }),
    );
  };
}
