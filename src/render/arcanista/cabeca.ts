import * as T from "three";

/*
 * A cabeça da Arcanista, no estilo anime 3D: esculpida por perfis (testa, órbita, nariz, queixo),
 * com os traços projetados de frente e uma sombra suave que segue uma forma lisa, não o relevo.
 * Medidas em alturas de cabeça: 0 é o queixo e 1 é o alto do crânio.
 */
export const ALTURA = 0.5;
const suave = (a: number, b: number, x: number) => T.MathUtils.smoothstep(x, a, b);
/** O rosto de baixo é curto: do olho ao queixo tudo encolhe um pouco. */
const curta = (v: number) => (v < 0.44 ? 0.44 + (v - 0.44) * 0.83 : v);
const sino = (x: number, s: number) => Math.exp(-((x / s) ** 2));

/** Curva lisa que passa por pontos [altura, valor]. */
function perfil(pontos: readonly (readonly [number, number])[]) {
  const curva = new T.CubicInterpolant(Float32Array.from(pontos, (p) => p[0]), Float32Array.from(pontos, (p) => p[1]), 1, new Float32Array(1));
  return (v: number) => Number(curva.evaluate(T.MathUtils.clamp(v, 0, 1))[0]);
}
const largura = perfil([[0, 0.002], [0.012, 0.055], [0.035, 0.092], [0.09, 0.176], [0.17, 0.27], [0.26, 0.338], [0.36, 0.377], [0.47, 0.392], [0.6, 0.41], [0.72, 0.4], [0.83, 0.345], [0.93, 0.225], [1, 0.004]]);
const frente = perfil([[0, 0.31], [0.012, 0.34], [0.035, 0.358], [0.09, 0.372], [0.17, 0.376], [0.26, 0.386], [0.36, 0.386], [0.47, 0.384], [0.6, 0.4], [0.72, 0.392], [0.83, 0.34], [0.93, 0.22], [1, 0.004]]);
const tras = perfil([[0, 0.306], [0.012, 0.26], [0.035, 0.22], [0.09, 0.12], [0.17, -0.04], [0.26, -0.21], [0.36, -0.33], [0.47, -0.4], [0.6, -0.43], [0.72, -0.37], [0.83, -0.25], [0.93, -0.12], [1, -0.004]]);

/** Um ponto da cabeça: "a" gira em volta (0 é a frente), "v" é a altura e "solto" afasta da pele. */
export function noCranio(a: number, v: number, solto = 0): T.Vector3 {
  const f = frente(v), t = tras(v), meio = (f + t) / 2, fundo = (f - t) / 2, s = Math.sin(a), c = Math.cos(a), n = 0.9;
  const x = Math.sign(s) * Math.abs(s) ** n * largura(v); let z = meio + Math.sign(c) * Math.abs(c) ** n * fundo;
  if (c > 0 && solto === 0) {
    // Nariz pequeno: sobe manso desde os olhos e fecha rápido embaixo da ponta.
    const dv = v - 0.262; z += 0.036 * sino(x, 0.024 + 0.02 * suave(0, 0.12, dv)) * (dv > 0 ? sino(dv, 0.085) : sino(dv, 0.022));
    z -= 0.016 * sino(Math.abs(x) - 0.17, 0.085) * sino(v - 0.45, 0.075); // órbita
    z += 0.007 * sino(x, 0.05) * (sino(v - 0.182, 0.014) + sino(v - 0.148, 0.014)); // lábios
    z += 0.01 * sino(Math.abs(x) - 0.2, 0.09) * sino(v - 0.3, 0.09); // maçã
  }
  return new T.Vector3(x * ALTURA + s * solto, curta(v) * ALTURA + (v > 0.7 ? ((v - 0.7) / 0.3) * solto : 0), z * ALTURA + c * solto);
}

export function esculpirCabeca(): T.BufferGeometry {
  const A = 112, L = 96, pos: number[] = [], indices: number[] = [];
  for (let j = 0; j <= L; j++) for (let i = 0; i <= A; i++) {
    const u = (i / A) * 2 - 1, a = Math.PI * (0.62 * u + 0.38 * u ** 3); // mais malha na frente
    noCranio(a, j / L).toArray(pos, pos.length);
  }
  for (let j = 0; j < L; j++) for (let i = 0; i < A; i++) { const p = j * (A + 1) + i, q = p + A + 1; indices.push(p, p + 1, q, p + 1, q + 1, q); }
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setIndex(indices); g.computeVertexNormals();
  // A sombra segue uma bola alongada; do relevo de verdade fica só um pouco, para o nariz e o queixo.
  const p = g.getAttribute("position"), n = g.getAttribute("normal"), b = new T.Vector3(), r = new T.Vector3();
  for (let i = 0; i < p.count; i++) { b.set(p.getX(i) / 0.05, (p.getY(i) - 0.5 * ALTURA) / 0.09, (p.getZ(i) + 0.02) / 0.05).normalize(); r.fromBufferAttribute(n, i); b.lerp(r, 0.3).normalize(); n.setXYZ(i, b.x, b.y, b.z); }
  return g;
}

/** Uma mecha da franja: gira de "de" até "ate", acaba na altura "fim"; "volta" acima de 1 faz a ponta curvar para dentro. */
type Mecha = { de: number; ate: number; fim: number; larg: number; solto: number; volta: number };
const m = (de: number, ate: number, fim: number, larg: number, solto: number, volta = 0.74): Mecha => ({ de, ate, fim, larg, solto, volta });
export const FRANJA: readonly Mecha[] = [
  m(-0.8, -1.02, -0.06, 0.044, 0.03, 1.75), m(0.8, 1.04, -0.1, 0.044, 0.03, 1.75), m(-0.68, -0.96, 0.17, 0.05, 0.026, 1.3), m(0.68, 0.98, 0.14, 0.05, 0.026, 1.3),
  m(-0.52, -0.86, 0.36, 0.046, 0.032, 0.95), m(0.54, 0.9, 0.34, 0.046, 0.032, 0.95), m(-0.4, -0.7, 0.49, 0.044, 0.024), m(0.42, 0.72, 0.48, 0.044, 0.024),
  m(-0.29, -0.52, 0.555, 0.042, 0.034), m(0.3, 0.55, 0.56, 0.042, 0.034), m(-0.18, -0.36, 0.53, 0.04, 0.025), m(0.2, 0.36, 0.56, 0.038, 0.025), m(-0.08, -0.17, 0.57, 0.038, 0.036), m(0.1, 0.2, 0.52, 0.04, 0.034),
  m(0.0, -0.03, 0.41, 0.036, 0.028), m(0.04, 0.07, 0.47, 0.022, 0.042), m(-0.2, -0.44, 0.47, 0.017, 0.046), m(0.24, 0.62, 0.43, 0.017, 0.046), m(-0.46, -0.8, 0.26, 0.018, 0.044, 1),
];
export function caminhoDaFranja({ de, ate, fim, solto, volta }: Mecha): T.Vector3[] {
  const g = (k: number) => de + (ate - de) * k;
  return [noCranio(g(0), 0.91, 0.008), noCranio(g(0.32), 0.81, solto + 0.014), noCranio(g(volta), 0.81 + (fim - 0.81) * 0.52, solto + 0.014), noCranio(ate, fim, solto)];
}
export const larguraDaFranja = ({ larg }: Mecha, k: number) => larg * (0.45 + 0.55 * suave(0, 0.4, k)) * (1 - suave(0.42, 1.03, k)) ** 0.8 + 0.0008;

export const LUZ_DE_ANIME = "normalize(vec3(-.36, .56, .75))";
type Uniforme = { value: number };
/** Pele com luz de anime: dois tons, passagem macia e sombra rosada. Com "rosto", recebe os traços desenhados. */
export function peleDeAnime(clarao: Uniforme, rosto?: { value: T.Texture }, sombra = 0) {
  const m = new T.MeshBasicMaterial({ color: "#fddfce", toneMapped: false });
  m.onBeforeCompile = (s) => {
    s.uniforms["uClarao"] = clarao; if (rosto) s.uniforms["uRosto"] = rosto;
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vN_, vV_, vP_;").replace("#include <project_vertex>", "#include <project_vertex>\nvN_ = normalMatrix * normal; vV_ = -mvPosition.xyz; vP_ = position;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vN_, vV_, vP_; uniform float uClarao; ${rosto ? "uniform sampler2D uRosto;" : ""}`)
      .replace("#include <opaque_fragment>", `
        vec3 n_ = normalize(vN_); float luz_ = smoothstep(-.12, .42, dot(n_, ${LUZ_DE_ANIME})) * ${(1 - sombra).toFixed(2)};
        outgoingLight = diffuseColor.rgb * mix(vec3(.92, .68, .68), vec3(1.), luz_);
        float fio_ = pow(1. - clamp(dot(n_, normalize(vV_)), 0., 1.), 4.); outgoingLight = mix(outgoingLight, diffuseColor.rgb * vec3(.72, .36, .34), fio_ * .45);
        ${rosto ? `if (vP_.z > 0.) { vec4 t_ = texture2D(uRosto, vec2(vP_.x / ${(ALTURA * 0.84).toFixed(3)} + .5, (vP_.y / ${ALTURA.toFixed(3)} + .02) / .84)); outgoingLight = mix(outgoingLight, t_.rgb, t_.a); }` : ""}
        ${rosto ? `outgoingLight = mix(outgoingLight, vec3(.5, .44, .74) * mix(.75, 1., luz_), smoothstep(.76, .8, vP_.y / ${ALTURA.toFixed(3)}));` : ""} // couro cabeludo da cor do cabelo
        outgoingLight = mix(outgoingLight, vec3(1.), uClarao);
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `pele-anime-${rosto ? "rosto" : ""}-${sombra}`;
  return m;
}
/** Cabelo com a mesma luz: sombra lilás, faixa de brilho e a borda de cada mecha mais escura. */
/** "vento" traz lado, trás, passo e força: a mecha dobra cada vez mais da raiz à ponta, com a onda correndo por ela. */
export function cabeloDeAnime(clarao: Uniforme, vento: { value: T.Vector4 }, leve: number) {
  const m = new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  m.onBeforeCompile = (s) => {
    s.uniforms["uClarao"] = clarao; s.uniforms["uVento"] = vento;
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vN_, vV_; varying vec2 vF_; uniform vec4 uVento;").replace("#include <begin_vertex>", `#include <begin_vertex>
        float k_ = uv.x * uv.x * ${leve.toFixed(2)}, f_ = position.x * 9. + position.z * 5.;
        float tras_ = uVento.y + sin(uVento.z * 2. - uv.x * 4.5 + f_) * .085 * uVento.w, lado_ = uVento.x + sin(uVento.z - uv.x * 3.8 + f_ * .6) * .1 * uVento.w;
        transformed += vec3(lado_, .5 * abs(tras_) + .25 * abs(lado_), -tras_) * k_;`).replace("#include <project_vertex>", "#include <project_vertex>\nvN_ = normalMatrix * normal; vV_ = -mvPosition.xyz; vF_ = uv;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vN_, vV_; varying vec2 vF_; uniform float uClarao;")
      .replace("#include <opaque_fragment>", `
        vec3 n_ = normalize(vN_), v_ = normalize(vV_); float luz_ = smoothstep(-.15, .55, dot(n_, ${LUZ_DE_ANIME}));
        float mecha_ = sin(vF_.y * 44. + sin(vF_.x * 5.) * .8) * .5 + sin(vF_.y * 101. + 1.7) * .5; // fios desenhados ao longo da mecha
        luz_ = clamp(luz_ - .3 * smoothstep(.15, .8, mecha_) * (1. - .5 * luz_), 0., 1.);
        outgoingLight = .9 * diffuseColor.rgb * mix(vec3(.55, .5, .76), vec3(1.), luz_);
        float fio_ = pow(1. - clamp(dot(n_, v_), 0., 1.), 2.6); outgoingLight = mix(outgoingLight, diffuseColor.rgb * vec3(.4, .36, .66), fio_ * .7);
        outgoingLight = mix(outgoingLight, vec3(1.), uClarao);
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `cabelo-anime-${leve}`; return m;
}

export type Expressao = "aberto" | "piscando" | "dor" | "tonto";
const LADO = 1024, PX = LADO / 0.84;
const px = (x: number) => LADO / 2 + x * PX, py = (v: number) => LADO - (curta(v) + 0.02) * PX;

/** Os traços, vistos de frente: olhos na metade da cabeça, a um olho de distância um do outro. */
export function desenharRosto(expr: Expressao): T.CanvasTexture {
  const tela = document.createElement("canvas"); tela.width = tela.height = LADO; const g = tela.getContext("2d");
  const tex = new T.CanvasTexture(tela); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8; tex.premultiplyAlpha = false;
  if (!g) return tex;
  g.lineCap = g.lineJoin = "round";
  const cilio = "#2b2342", sobr = "#776ba6";
  const linha = (cor: string, larg: number, d: string) => { g.strokeStyle = cor; g.lineWidth = larg; g.stroke(new Path2D(d)); };
  const cheio = (cor: string | CanvasGradient, d: string) => { g.fillStyle = cor; g.fill(new Path2D(d)); };
  const bola = (cor: string | CanvasGradient, x: number, y: number, rx: number, ry: number) => { g.fillStyle = cor; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); };
  // Sombra da franja: uma névoa na testa e o recorte de cada mecha, caído um pouco para baixo e para o lado.
  const franja = g.createLinearGradient(0, py(0.74), 0, py(0.52)); franja.addColorStop(0, "rgba(222,150,142,.85)"); franja.addColorStop(0.6, "rgba(226,156,146,.42)"); franja.addColorStop(1, "rgba(230,160,150,0)"); g.fillStyle = franja; g.fillRect(0, py(0.82), LADO, py(0.52) - py(0.82));
  const recorte = document.createElement("canvas"); recorte.width = recorte.height = LADO; const h = recorte.getContext("2d");
  if (h) { h.fillStyle = "#e79d93"; for (const mecha of FRANJA) { const c = new T.CatmullRomCurve3(caminhoDaFranja(mecha)); for (let i = 0; i <= 90; i++) { const q = c.getPointAt(i / 90); h.beginPath(); h.arc(px(q.x / ALTURA) + 9, LADO - (q.y / ALTURA + 0.02) * PX + 17, (larguraDaFranja(mecha, i / 90) / ALTURA) * PX * 0.95 + 1, 0, 7); h.fill(); } } g.globalAlpha = 0.72; g.filter = "blur(3px)"; g.drawImage(recorte, 0, 0); g.filter = "none"; g.globalAlpha = 1; }
  for (const l of [-1, 1]) {
    g.save(); g.translate(px(0.205 * l), py(0.3)); g.scale(82, 40); const cora = g.createRadialGradient(0, 0, 0, 0, 0, 1); cora.addColorStop(0, "rgba(255,120,124,.46)"); cora.addColorStop(1, "rgba(255,135,130,0)"); g.fillStyle = cora; g.fillRect(-1, -1, 2, 2); g.restore();
    g.save(); g.translate(px(0.18 * l), py(0.43)); g.scale(1.4 * l, 1.3); g.rotate(-0.045);
    if (expr === "aberto") {
      const olho = "M-90 22 C-80 -34 -46 -70 2 -76 C48 -80 86 -56 100 -12 C94 38 62 70 14 73 C-36 74 -72 56 -90 22 Z";
      cheio("#fbf7fb", olho); g.save(); g.clip(new Path2D(olho));
      const iris = g.createLinearGradient(0, -78, 0, 80); iris.addColorStop(0, "#1d2466"); iris.addColorStop(0.36, "#2a52b8"); iris.addColorStop(0.68, "#3d9be8"); iris.addColorStop(1, "#9beefb");
      bola("#1a1d52", 5, -2, 73, 86); bola(iris, 5, -1, 67, 80);
      // Raios finos da íris e o arco claro de baixo.
      for (let i = 0; i < 26; i++) { const a = (i / 26) * Math.PI * 2; g.strokeStyle = i % 2 ? "rgba(190,240,255,.2)" : "rgba(16,24,90,.2)"; g.lineWidth = 3; g.beginPath(); g.moveTo(6 + Math.cos(a) * 28, 4 + Math.sin(a) * 36); g.lineTo(6 + Math.cos(a) * 61, 5 + Math.sin(a) * 73); g.stroke(); }
      const arco = g.createRadialGradient(6, 52, 2, 6, 44, 46); arco.addColorStop(0, "rgba(214,255,255,.9)"); arco.addColorStop(1, "rgba(130,235,255,0)"); bola(arco, 6, 44, 44, 30);
      bola("#12163f", 6, 0, 24, 34); linha("rgba(120,190,255,.55)", 3, "M-14 8 Q6 40 26 8");
      const palpebra = g.createLinearGradient(0, -82, 0, -14); palpebra.addColorStop(0, "rgba(30,20,78,.85)"); palpebra.addColorStop(1, "rgba(38,26,84,0)"); g.fillStyle = palpebra; g.fillRect(-110, -90, 230, 80);
      g.restore();
      g.save(); g.translate(6, 0); g.scale(l, 1); bola("#ffffff", -23, -34, 15, 19); g.translate(24, 34); cheio("#ffffff", "M0 -15 Q2 -2 11 0 Q2 2 0 15 Q-2 2 -11 0 Q-2 -2 0 -15 Z"); g.restore();
      // Cílio de cima: nasce fino no canto de dentro e engrossa até a ponta de fora.
      cheio(cilio, "M-98 30 C-92 -36 -52 -90 4 -97 C54 -101 92 -76 108 -36 C113 -32 121 -39 126 -47 C126 -30 119 -16 108 -10 C112 -9 117 -10 121 -13 C117 0 108 8 97 8 C94 -38 54 -64 4 -61 C-42 -57 -78 -26 -88 24 C-90 33 -97 38 -98 32 Z");
      linha("rgba(96,60,92,.8)", 5, "M94 22 C84 52 58 74 22 78"); linha("rgba(150,90,100,.35)", 4, "M22 78 C-16 80 -50 70 -70 52");
      linha("rgba(176,98,100,.7)", 5, "M-60 -90 C-34 -114 28 -126 82 -92");
    } else if (expr === "piscando") {
      cheio(cilio, "M-92 22 C-50 54 44 60 96 16 C104 14 114 8 120 0 C120 14 112 26 100 32 C48 74 -54 70 -92 30 Z"); linha("rgba(176,98,100,.6)", 5, "M-60 -20 C-20 -40 44 -40 82 -20");
    } else if (expr === "dor") { linha(cilio, 15, "M84 -40 L-46 8 L80 44"); }
    else { cheio(cilio, "M-84 8 C-46 44 44 48 90 6 C98 6 106 2 112 -4 C110 12 102 20 92 24 C44 62 -48 58 -84 18 Z"); }
    const alto = expr === "dor" || expr === "tonto";
    cheio(sobr, alto ? "M-74 -172 C-30 -170 30 -150 92 -118 C36 -140 -26 -156 -76 -160 Z" : "M-66 -112 C-26 -138 36 -158 102 -138 C40 -141 -20 -121 -62 -96 C-71 -92 -74 -106 -66 -112 Z");
    g.restore();
  }
  // Nariz: a ponta é relevo; aqui só a sombrinha de um lado. Boca pequena, de canto erguido.
  const y = py(0.166);
  cheio("rgba(214,132,122,.75)", `M512 ${py(0.243)} q9 -1 13 -9 q0 12 -13 9 Z`);
  if (expr === "dor") { cheio("#9a4450", `M480 ${y + 10} Q512 ${y - 24} 544 ${y + 10} Q512 ${y + 20} 480 ${y + 10} Z`); }
  else if (expr === "tonto") bola("#9a4450", 512, y, 13, 15);
  else {
    linha("#b4585c", 7, `M458 ${y - 11} Q484 ${y + 7} 512 ${y + 4} Q540 ${y + 7} 566 ${y - 11}`); linha("#8e3f48", 8, `M494 ${y + 4} Q512 ${y + 6} 530 ${y + 4}`);
    linha("rgba(226,140,130,.6)", 6, `M496 ${y + 23} Q512 ${y + 28} 528 ${y + 23}`);
  }
  return tex;
}
