import type { Melhoria } from "../componentes/componentes";

/** O símbolo de cada melhoria, desenhado em SVG (traço em currentColor, num quadro de 100 por 100). */
export const ICONES: Record<Melhoria, string> = {
  cadencia:`<g opacity=".25"><path d="M24 50 L28 46 L31 36 L34 46 L42 50 L34 54 L31 64 L28 54Z"/></g>
    <g opacity=".5"><path d="M36 50 L41 45 L45 30 L49 45 L60 50 L49 55 L45 70 L41 55Z"/></g>
    <path fill="url(#g-cristal)" d="M50 50 L57 43 L64 16 L71 43 L94 50 L71 57 L64 84 L57 57Z"/>
    <path d="M64 24 V76 M54 50 H88" stroke-width="1.2" opacity=".6"/><circle cx="64" cy="50" r="3.5" fill="currentColor"/>
    <path d="M4 38 H20 M0 50 H16 M4 62 H20" stroke-width="3"/>
    <path d="M82 22 l2 4 l4 2 l-4 2 l-2 4 l-2 -4 l-4 -2 l4 -2z" fill="currentColor" stroke-width="1"/>`,
  rapidez:`<path fill="url(#g-cristal)" d="M46 16 H68 V54 L86 62 Q94 66 90 76 H42 Q36 76 38 68 L46 54Z"/>
    <path d="M46 24 H68 M46 30 H68" stroke-width="1.4" opacity=".7"/><path d="M50 38 L64 44 M50 44 L64 38 M50 50 L64 56 M50 56 L64 50" stroke-width="1.2" opacity=".8"/>
    <path d="M40 76 H90" stroke-width="1.2" stroke-dasharray="2 3" opacity=".7"/>
    <path fill="url(#g-cristal)" d="M44 26 Q24 18 8 26 Q22 28 28 32 Q10 34 4 46 Q20 40 30 42 Q16 48 14 58 Q30 48 44 50Z"/>
    <path d="M42 30 Q28 26 18 28 M40 38 Q26 36 16 40 M40 46 Q30 46 22 52" stroke-width="1" opacity=".75"/>
    <path d="M50 86 H94 M30 86 H42 M60 92 H80" stroke-width="2.2" opacity=".6"/>
    <circle cx="24" cy="84" r="3" opacity=".5"/><circle cx="16" cy="80" r="2" opacity=".35"/>`,
  vida:`<path fill="url(#g-cristal)" d="M50 86 C18 64 10 46 18 30 C27 14 46 18 50 32 C54 18 73 14 82 30 C90 46 82 64 50 86Z"/>
    <path d="M24 34 Q28 24 38 24" stroke-width="2" opacity=".8"/>
    <path d="M50 44 V66 M39 55 H61" stroke-width="4.5"/>
    <path d="M50 32 C50 40 46 44 46 44" stroke-width="1" opacity=".5"/>
    <path d="M84 8 L86 15 L93 17 L86 19 L84 26 L82 19 L75 17 L82 15Z" fill="currentColor" stroke-width="1"/>
    <path d="M12 70 l1.5 3 l3 1.5 l-3 1.5 l-1.5 3 l-1.5 -3 l-3 -1.5 l3 -1.5z" fill="currentColor" stroke-width=".8"/>`,
  tiros:`<path d="M50 80 Q30 64 24 36 M50 80 L50 26 M50 80 Q70 64 76 36" stroke-width="1.6" stroke-dasharray="3 4" opacity=".75"/>
    <path fill="url(#g-cristal)" d="M50 70 L56 80 L50 94 L44 80Z"/><path d="M50 70 V94" stroke-width="1" opacity=".6"/>
    <g transform="translate(22 32)"><path fill="url(#g-cristal)" d="M0 -14 L3 -3 L14 0 L3 3 L0 14 L-3 3 L-14 0 L-3 -3Z"/></g>
    <g transform="translate(50 20)"><path fill="url(#g-cristal)" d="M0 -17 L3.5 -3.5 L17 0 L3.5 3.5 L0 17 L-3.5 3.5 L-17 0 L-3.5 -3.5Z"/><circle r="2.5" fill="currentColor"/></g>
    <g transform="translate(78 32)"><path fill="url(#g-cristal)" d="M0 -14 L3 -3 L14 0 L3 3 L0 14 L-3 3 L-14 0 L-3 -3Z"/></g>
    <circle cx="50" cy="82" r="14" stroke-width="1" opacity=".45"/>`,
  ima:`<path d="M24 22 Q8 50 30 76 M76 22 Q92 50 70 76" stroke-width="1" stroke-dasharray="2 3" opacity=".6"/>
    <path fill="url(#g-cristal)" d="M24 58 V34 A26 26 0 0 1 76 34 V58 H62 V34 A12 12 0 0 0 38 34 V58Z"/>
    <path d="M24 58 H38 V70 H24Z M62 58 H76 V70 H62Z" fill="currentColor"/>
    <path d="M28 40 H34 M66 40 H72" stroke-width="1.2" opacity=".7"/>
    <g fill="currentColor" stroke-width="1"><path d="M50 80 l5 6 l-5 6 l-5 -6z"/><path d="M30 86 l3.5 4.5 l-3.5 4.5 l-3.5 -4.5z" opacity=".7"/><path d="M70 86 l3.5 4.5 l-3.5 4.5 l-3.5 -4.5z" opacity=".7"/></g>
    <path d="M50 76 V72 M35 82 L39 76 M65 82 L61 76" stroke-width="1.6" opacity=".8"/>`,
  adaga:`<path d="M8 54 Q50 18 92 54 Q50 90 8 54Z" fill="url(#g-cristal)"/>
    <path d="M20 42 L14 34 M32 34 L28 25 M50 30 V20 M68 34 L72 25 M80 42 L86 34" stroke-width="1.6" opacity=".85"/>
    <circle cx="50" cy="54" r="14" stroke-width="2"/><circle cx="50" cy="54" r="8" stroke-width="1" opacity=".7"/>
    <path d="M50 2 L57 18 V64 H43 V18Z" fill="#0e2a33"/><path d="M50 8 V60" stroke-width="1.2" opacity=".75"/>
    <path d="M34 66 Q42 62 50 66 Q58 62 66 66 Q58 70 50 68 Q42 70 34 66Z" fill="currentColor" stroke-width="1.5"/>
    <path d="M50 68 V86" stroke-width="5"/><path d="M47 72 H53 M47 78 H53" stroke="#0e2a33" stroke-width="1.2"/>
    <circle cx="50" cy="92" r="4.5" fill="url(#g-gema)"/>`,
  pulso:`<circle cx="50" cy="50" r="40" fill="url(#g-cristal)" opacity=".35"/>
    <path d="M50 14 V86 M18.8 32 L81.2 68 M18.8 68 L81.2 32" stroke-width="4" stroke-linecap="round"/>
    <path d="M42 22 L50 30 L58 22 M42 78 L50 70 L58 78 M22 41 L33 44 L30 33 M78 59 L67 56 L70 67 M22 59 L33 56 L30 67 M78 41 L67 44 L70 33" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="50" cy="50" r="7" fill="currentColor"/>`,
  area:`<circle cx="50" cy="50" r="44" stroke-width="1.4" stroke-dasharray="3 4" opacity=".7"/>
    <circle cx="50" cy="50" r="26" fill="url(#g-cristal)" opacity=".45"/>
    <path d="M50 34 V66 M36 42 L64 58 M36 58 L64 42" stroke-width="3" stroke-linecap="round"/>
    <path d="M50 2 L44 10 H56Z M50 98 L44 90 H56Z M2 50 L10 44 V56Z M98 50 L90 44 V56Z" fill="currentColor" stroke-width="1"/>
    <path d="M50 12 V22 M50 78 V88 M12 50 H22 M78 50 H88" stroke-width="2" stroke-linecap="round"/>`,
  frio:`<path d="M50 10 V90 M15.4 30 L84.6 70 M15.4 70 L84.6 30" stroke-width="4" stroke-linecap="round"/>
    <path d="M42 18 L50 26 L58 18 M42 82 L50 74 L58 82 M20 40 L31 43 L28 32 M80 60 L69 57 L72 68 M20 60 L31 57 L28 68 M80 40 L69 43 L72 32" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="50" cy="50" r="9" fill="url(#g-cristal)"/>
    <path d="M4 22 H22 M0 34 H16 M6 78 H24" stroke-width="2.6" stroke-linecap="round" opacity=".8"/>`,
  salto:`<path d="M8 78 L34 34 L58 66 L82 24" stroke-width="2.2" stroke-dasharray="4 5" opacity=".75"/>
    <circle cx="34" cy="34" r="9" stroke-width="1.4" opacity=".7"/><circle cx="58" cy="66" r="9" stroke-width="1.4" opacity=".7"/>
    <circle cx="34" cy="34" r="3" fill="currentColor"/><circle cx="58" cy="66" r="3" fill="currentColor"/>
    <g transform="translate(82 24)"><path fill="url(#g-cristal)" d="M0 -17 L3.5 -3.5 L17 0 L3.5 3.5 L0 17 L-3.5 3.5 L-17 0 L-3.5 -3.5Z"/><circle r="2.5" fill="currentColor"/></g>`,
  forca:`<path fill="url(#g-cristal)" d="M50 8 L58 42 L92 50 L58 58 L50 92 L42 58 L8 50 L42 42Z"/>
    <path d="M50 20 V80 M20 50 H80" stroke-width="1.2" opacity=".6"/><circle cx="50" cy="50" r="6" fill="currentColor"/>
    <path d="M24 24 L34 34 M76 24 L66 34 M24 76 L34 66 M76 76 L66 66" stroke-width="3.4"/>`,
};
