import * as T from "three";

/* ------------------------------------------------------------------ */
/* A arte da carta da Adaga Mental: uma adaga fantasma em 3D.          */
/* Lâmina de dois gumes com seção em losango (o fio e o bisel aparecem */
/* quando ela gira), guarda curva, cabo enrolado e pomo. Translúcida,  */
/* com as bordas acendendo mais que o meio, flutuando e girando de vez */
/* em quando, com fumaça escorrendo do pomo.                           */
/* ------------------------------------------------------------------ */

/** O fundo da janela: escuro, com névoa passando e um facho de luz de cima. */
const FUNDO = `<svg class="ilustra" viewBox="0 0 172 142" preserveAspectRatio="xMidYMid slice">
  <defs>
    <radialGradient id="af-fundo" cx=".55" cy=".45" r=".8"><stop offset="0" stop-color="#14292b"/><stop offset=".5" stop-color="#091317"/><stop offset="1" stop-color="#020507"/></radialGradient>
    <linearGradient id="af-facho" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#eafff7" stop-opacity=".42"/><stop offset=".7" stop-color="#9ff5d6" stop-opacity=".1"/><stop offset="1" stop-color="#9ff5d6" stop-opacity="0"/></linearGradient>
    <radialGradient id="af-nevoa"><stop offset="0" stop-color="#bff7e6" stop-opacity=".5"/><stop offset="1" stop-color="#bff7e6" stop-opacity="0"/></radialGradient>
    <filter id="af-difuso" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="3"/></filter>
  </defs>
  <rect width="172" height="142" fill="url(#af-fundo)"/>
  <g class="af-nevoa"><ellipse cx="40" cy="120" rx="60" ry="16" fill="url(#af-nevoa)"/><ellipse cx="140" cy="128" rx="54" ry="12" fill="url(#af-nevoa)" opacity=".7"/></g>
  <g class="af-nevoa dois"><ellipse cx="120" cy="40" rx="40" ry="10" fill="url(#af-nevoa)" opacity=".35"/></g>
  <path class="af-facho" d="M72 -4 L104 -4 L132 142 L42 142Z" fill="url(#af-facho)" filter="url(#af-difuso)"/>
  <g fill="#eafff7">${[[80, 30, 0.7, 0], [96, 52, 0.5, 1.2], [74, 100, 0.6, 0.6], [104, 92, 0.5, 2], [88, 18, 0.4, 1.6], [18, 24, 0.6, 0.3], [150, 20, 0.5, 0.9], [160, 90, 0.7, 1.4]]
    .map(([x, y, r, d]) => `<circle cx="${x}" cy="${y}" r="${r}" class="af-poeira" style="animation-delay:${d}s"/>`).join("")}</g>
  <ellipse cx="88" cy="132" rx="34" ry="5" fill="#bff7e6" opacity=".14" filter="url(#af-difuso)"/>
</svg>`;

/** Escurece as bordas da janela, por cima da adaga. */
const VINHETA = `<svg class="ilustra" viewBox="0 0 172 142" preserveAspectRatio="none">
  <defs><radialGradient id="af-vinheta" cx=".5" cy=".55" r=".72"><stop offset=".45" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".85"/></radialGradient></defs>
  <rect width="172" height="142" fill="url(#af-vinheta)"/>
</svg>`;

// ---------- geometria ----------
const LAMINA = 1.25, LARG = 0.15, ESP = 0.045;

function lamina(): T.BufferGeometry {
  // perfil: largura ao longo do comprimento (folha levemente abaulada, afinando até a ponta)
  const N = 24, pos: number[] = [];
  // seção em losango: 0 gume esquerdo, 1 crista da frente, 2 gume direito, 3 crista de trás
  const ponto = (i: number, k: number): number[] => {
    const t = i / N, y = t * LAMINA;
    const w = LARG * (t < 0.08 ? 0.86 + t * 1.7 : Math.pow(1 - (t - 0.08) / 0.92, 0.72) * (1 + 0.1 * Math.sin(t * Math.PI)));
    const e = ESP * (1 - t * 0.85);
    return [[-w, y, 0], [0, y, e], [w, y, 0], [0, y, -e]][k % 4] ?? [0, y, 0];
  };
  for (let i = 0; i < N; i++) {
    for (let k = 0; k < 4; k++) {
      pos.push(...ponto(i, k), ...ponto(i + 1, k), ...ponto(i + 1, k + 1), ...ponto(i, k), ...ponto(i + 1, k + 1), ...ponto(i, k + 1));
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals(); // não indexada: cada face com a sua normal, facetas nítidas
  return g;
}

function guarda(): T.BufferGeometry[] {
  const curva = new T.CatmullRomCurve3([
    new T.Vector3(-0.34, -0.09, 0), new T.Vector3(-0.18, -0.01, 0), new T.Vector3(0, 0, 0),
    new T.Vector3(0.18, -0.01, 0), new T.Vector3(0.34, -0.09, 0),
  ]);
  const barra = new T.TubeGeometry(curva, 40, 0.03, 10, false);
  const ponta = (x: number) => new T.SphereGeometry(0.046, 14, 10).translate(x, -0.09, 0);
  const meio = new T.BoxGeometry(0.13, 0.08, 0.075).translate(0, -0.01, 0);
  return [barra, ponta(-0.34), ponta(0.34), meio];
}

function cabo(): T.BufferGeometry[] {
  const c = new T.CylinderGeometry(0.048, 0.056, 0.52, 14, 1).translate(0, -0.31, 0);
  const voltas = Array.from({ length: 7 }, (_, i) =>
    new T.TorusGeometry(0.055, 0.009, 6, 18).rotateX(Math.PI / 2).rotateZ(0.18).translate(0, -0.1 - i * 0.07, 0));
  const pomo = new T.SphereGeometry(0.085, 18, 14).translate(0, -0.64, 0);
  const anel = new T.TorusGeometry(0.075, 0.014, 8, 24).translate(0, -0.64, 0);
  return [c, ...voltas, pomo, anel];
}

// ---------- material de fantasma ----------
function fantasma(tempo: { value: number }, forca = 1): T.ShaderMaterial {
  return new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.FrontSide, blending: T.AdditiveBlending,
    uniforms: { uTempo: tempo, uForca: { value: forca } },
    vertexShader: `
      varying vec3 vN; varying vec3 vV; varying float vY;
      void main(){
        vec4 mv = modelViewMatrix * vec4(position,1.);
        vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); vY = position.y;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform float uTempo; uniform float uForca;
      varying vec3 vN; varying vec3 vV; varying float vY;
      void main(){
        vec3 n = normalize(vN); if(!gl_FrontFacing) n = -n;
        float f = pow(1. - abs(dot(n, vV)), 2.2);            // borda acende
        vec3 luz = normalize(vec3(-.5,.8,.6));
        float esp = pow(max(dot(reflect(-luz,n), vV),0.), 28.); // brilho do metal
        float faixa = smoothstep(.12,0.,abs(fract(vY*.55 - uTempo*.35)-.5)); // brilho que corre
        vec3 cor = mix(vec3(.35,.85,.70), vec3(.92,1.,.97), f) + esp*vec3(1.) + faixa*.25*vec3(.75,1.,.9);
        float a = (.12 + f*.9 + esp*.8 + faixa*.15) * uForca;
        gl_FragColor = vec4(cor, a); // mistura aditiva: soma por cima, como luz
      }`,
  });
}

// ---------- montagem: um renderizador só, criado na primeira vez e reaproveitado ----------

/**
 * Pinta a Adaga Mental na janela da carta. O renderizador, a cena e o canvas nascem na
 * primeira vez e depois só mudam de carta. A animação só roda enquanto a carta aparece.
 */
export function criarArteDaAdaga(): (janela: HTMLElement) => void {
  let pronta: ((janela: HTMLElement) => void) | null = null;
  return (janela) => {
    pronta ??= montar();
    pronta(janela);
  };
}

function montar(): (janela: HTMLElement) => void {
  const canvas = document.createElement("canvas");
  const r = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: "low-power" });
  r.setClearColor(0x000000, 1); // fundo preto: o canvas entra na carta com mix-blend-mode: screen
  r.setPixelRatio(Math.min(devicePixelRatio, 2));
  const cena = new T.Scene();
  const cam = new T.PerspectiveCamera(26, 172 / 142, 0.1, 20);
  cam.position.set(0, 0, 5.6);

  const tempo = { value: 0 };
  const mat = fantasma(tempo), halo = fantasma(tempo, 0.35);
  const adaga = new T.Group();
  const geoLamina = lamina();
  const pecas = [geoLamina, ...guarda(), ...cabo()];
  for (const g of pecas) adaga.add(new T.Mesh(g, mat));
  // o fio e as cristas da lâmina, acesos: é o que mostra a espessura quando ela gira
  adaga.add(new T.LineSegments(new T.EdgesGeometry(geoLamina, 25),
    new T.LineBasicMaterial({ color: 0xeafff7, transparent: true, opacity: 0.85, blending: T.AdditiveBlending, depthWrite: false })));
  // halo: a mesma adaga, um pouco maior e bem fraca, para o brilho espectral em volta
  const contorno = new T.Group();
  for (const g of pecas) contorno.add(new T.Mesh(g, halo));
  contorno.scale.setScalar(1.06);
  adaga.add(contorno);
  adaga.position.y = -0.14;

  // fumaça que escorre do pomo
  const QTD = 40, pp = new Float32Array(QTD * 3), vida = new Float32Array(QTD);
  for (let i = 0; i < QTD; i++) vida[i] = i / QTD;
  const fumacaG = new T.BufferGeometry();
  const atribPos = new T.BufferAttribute(pp, 3), atribVida = new T.BufferAttribute(vida, 1);
  fumacaG.setAttribute("position", atribPos);
  fumacaG.setAttribute("aVida", atribVida);
  const fumaca = new T.Points(fumacaG, new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    uniforms: { uEscala: { value: r.getPixelRatio() } },
    vertexShader: `attribute float aVida; varying float vV; uniform float uEscala;
      void main(){ vV=aVida; vec4 mv=modelViewMatrix*vec4(position,1.); gl_PointSize=(10.+aVida*26.)*uEscala; gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `varying float vV; void main(){ float d=length(gl_PointCoord-.5); float a=smoothstep(.5,0.,d)*(1.-vV)*.09; gl_FragColor=vec4(vec3(.75,1.,.9),a); }`,
  }));

  const eixo = new T.Group(); // inclinação na tela
  eixo.rotation.z = -0.42;
  eixo.rotation.x = 0.18;
  eixo.add(adaga);
  cena.add(eixo, fumaca);

  const GIRO = 5.5, DUR = 1.3, pomo = new T.Vector3();
  let rodando = false, inicio = -1;
  const quadro = (agora: number): void => {
    // para sozinha quando a carta sai da tela: nada roda com o jogo andando
    if (!canvas.isConnected || canvas.offsetParent === null) { rodando = false; return; }
    if (inicio < 0) inicio = agora;
    const t = (agora - inicio) / 1000;
    eixo.position.y = Math.sin(t * 1.75) * 0.06;
    // balança de leve o tempo todo; a cada GIRO segundos, dá uma volta inteira no próprio eixo
    const c = (t % GIRO) - (GIRO - DUR);
    const volta = c > 0 ? ((1 - Math.cos((Math.PI * c) / DUR)) / 2) * Math.PI * 2 : 0;
    adaga.rotation.y = Math.sin(t * 0.9) * 0.45 + volta;
    tempo.value = t;
    // fumaça: nasce no pomo e desce se espalhando
    adaga.localToWorld(pomo.set(0, -0.68, 0));
    for (let i = 0; i < QTD; i++) {
      let v = (vida[i] ?? 0) + 0.008 + (i % 5) * 0.001;
      if (v > 1) v = 0;
      vida[i] = v;
      const s = Math.sin(i * 12.9 + t * 1.3);
      pp[i * 3] = pomo.x + s * v * 0.18 + v * 0.1;
      pp[i * 3 + 1] = pomo.y - v * 0.75;
      pp[i * 3 + 2] = pomo.z;
    }
    atribPos.needsUpdate = true;
    atribVida.needsUpdate = true;
    r.render(cena, cam);
    requestAnimationFrame(quadro);
  };

  return (janela) => {
    janela.insertAdjacentHTML("beforeend", FUNDO);
    janela.append(canvas);
    janela.insertAdjacentHTML("beforeend", VINHETA);
    r.setSize(172, 142, false);
    inicio = -1;
    if (!rodando) {
      rodando = true;
      requestAnimationFrame(quadro);
    }
  };
}
