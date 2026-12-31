import type { Material } from "three";
import type { ReadonlyWorld } from "../mundo/world";

/** O gelo só aparece com o Pulso Glacial: a paralisia da Adaga Mental não congela. */
export function haNevasca(world: ReadonlyWorld): boolean {
  for (const { weapon } of world.with("player", "weapon")) if (weapon.pulse) return true;
  return false;
}

/**
 * Quem a nevasca esfria vai ganhando cor e detalhes de gelo, conforme o frio (0 a 1). Todo
 * congelado, a pose para onde estava.
 */
export function congelar(q: { gelo?: number; pausa?: number }, frio: number, agora: number, dt: number): void {
  const antes = q.gelo ?? 0;
  if (antes < CONGELADO) q.pausa = agora;
  q.gelo = antes < frio ? Math.min(frio, antes + dt / 0.12) : Math.max(frio, antes - dt / 0.35);
}

/** A partir de quanto gelo a pose para. */
const CONGELADO = 0.97;

const RUIDO = `
float gS(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float gN(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(gS(i), gS(i + vec3(1,0,0)), f.x), mix(gS(i + vec3(0,1,0)), gS(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(gS(i + vec3(0,0,1)), gS(i + vec3(1,0,1)), f.x), mix(gS(i + vec3(0,1,1)), gS(i + vec3(1,1,1)), f.x), f.y), f.z); }
`;

export function congelavel(material: Material): void {
  const antes = material.onBeforeCompile.bind(material);
  const chave = material.customProgramCacheKey();
  material.customProgramCacheKey = () => chave + "-gelo";
  material.onBeforeCompile = (programa, tela) => {
    antes(programa, tela);
    let v = programa.vertexShader;
    v = v.replace(/void dobrar\(inout vec3 p, inout vec3 n\) \{/, (m) => `${m}\n  uTi = aGelo.x > .97 ? aGelo.y : uT; vGelo = aGelo.x;`);
    // dentro de dobrar, o relógio vira o relógio de cada um (parado enquanto congelado)
    const ini = v.indexOf("void dobrar(");
    v = v.slice(0, ini) + v.slice(ini).replace(/\buT\b(?! [*]? ?=)/g, "uTi").replace("uTi = aGelo.x > .97 ? aGelo.y : uTi;", "uTi = aGelo.x > .97 ? aGelo.y : uT;");
    if (v.includes("rastros das garras")) v = v.replace("uTi = aGelo.x > .97 ? aGelo.y : uT; vGelo = aGelo.x;", "uTi = aGelo.x > .97 ? aGelo.y : uT; vGelo = aGelo.x;\n  if (aGelo.x > .97 && aPeca.x > 10.5) { p = vec3(0.); return; }");
    programa.vertexShader = "attribute vec2 aGelo; varying float vGelo; float uTi;\n" + v;
    if (!programa.fragmentShader.includes("#include <lights_physical_fragment>")) {
      programa.fragmentShader = "varying float vGelo;\n" + programa.fragmentShader;
      return;
    }
    programa.fragmentShader = "varying float vGelo;\n" + RUIDO + programa.fragmentShader
      .replace("#include <lights_physical_fragment>", `
        float geada_ = 0.;
        if (vGelo > .001) {
          vec3 lp = vLocal * 6.;
          geada_ = smoothstep(.6, .78, gN(lp) * .65 + gN(lp * 3.3 + 7.) * .35);
          float lum = dot(diffuseColor.rgb, vec3(.3, .59, .11));
          vec3 gelado = mix(vec3(.05, .14, .26), vec3(.55, .80, .95), clamp(lum * 1.8, 0., 1.));
          diffuseColor.rgb = mix(diffuseColor.rgb, mix(gelado, vec3(.92, .97, 1.), geada_ * .85), vGelo);
          roughnessFactor = mix(roughnessFactor, mix(.12, .55, geada_), vGelo);
        }
        #include <lights_physical_fragment>`)
      .replace("#include <lights_fragment_begin>", `
        if (vGelo > .001) {
          float borda_ = pow(1. - clamp(abs(dot(normal, normalize(vViewPosition))), 0., 1.), 2.4);
          float cintila_ = smoothstep(.9, 1., gN(vLocal * 38.)) * (1. - geada_ * .5);
          vec3 frio_ = vec3(.25, .7, 1.) * borda_ * .45 + vec3(.85, .97, 1.) * cintila_ * 1.2;
          totalEmissiveRadiance = mix(totalEmissiveRadiance, frio_, vGelo * .9);
        }
        #include <lights_fragment_begin>`);
  };
}
