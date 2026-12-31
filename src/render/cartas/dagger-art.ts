import * as T from "three";

/*
 * The art of the Mind Dagger card: a ghostly dagger in 3D. A double-edged blade with a diamond section
 * (the edge and the bevel show when it turns), a curved guard, a wrapped grip and a pommel. Translucent,
 * with edges brighter than the middle, floating and turning now and then, with smoke dripping from the
 * pommel.
 */

/** The window's backdrop: dark, with mist passing by and a beam of light from above. */
const BACKDROP = `<svg class="illustration" viewBox="0 0 172 142" preserveAspectRatio="xMidYMid slice">
  <defs>
    <radialGradient id="dagger-backdrop" cx=".55" cy=".45" r=".8"><stop offset="0" stop-color="#14292b"/><stop offset=".5" stop-color="#091317"/><stop offset="1" stop-color="#020507"/></radialGradient>
    <linearGradient id="dagger-beam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#eafff7" stop-opacity=".42"/><stop offset=".7" stop-color="#9ff5d6" stop-opacity=".1"/><stop offset="1" stop-color="#9ff5d6" stop-opacity="0"/></linearGradient>
    <radialGradient id="dagger-mist"><stop offset="0" stop-color="#bff7e6" stop-opacity=".5"/><stop offset="1" stop-color="#bff7e6" stop-opacity="0"/></radialGradient>
    <filter id="dagger-blur" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="3"/></filter>
  </defs>
  <rect width="172" height="142" fill="url(#dagger-backdrop)"/>
  <g class="dagger-mist"><ellipse cx="40" cy="120" rx="60" ry="16" fill="url(#dagger-mist)"/><ellipse cx="140" cy="128" rx="54" ry="12" fill="url(#dagger-mist)" opacity=".7"/></g>
  <g class="dagger-mist second"><ellipse cx="120" cy="40" rx="40" ry="10" fill="url(#dagger-mist)" opacity=".35"/></g>
  <path class="dagger-beam" d="M72 -4 L104 -4 L132 142 L42 142Z" fill="url(#dagger-beam)" filter="url(#dagger-blur)"/>
  <g fill="#eafff7">${[[80, 30, 0.7, 0], [96, 52, 0.5, 1.2], [74, 100, 0.6, 0.6], [104, 92, 0.5, 2], [88, 18, 0.4, 1.6], [18, 24, 0.6, 0.3], [150, 20, 0.5, 0.9], [160, 90, 0.7, 1.4]]
    .map(([x, y, r, d]) => `<circle cx="${x}" cy="${y}" r="${r}" class="dagger-dust" style="animation-delay:${d}s"/>`).join("")}</g>
  <ellipse cx="88" cy="132" rx="34" ry="5" fill="#bff7e6" opacity=".14" filter="url(#dagger-blur)"/>
</svg>`;

/** Darkens the window's edges, on top of the dagger. */
const VIGNETTE = `<svg class="illustration" viewBox="0 0 172 142" preserveAspectRatio="none">
  <defs><radialGradient id="dagger-vignette" cx=".5" cy=".55" r=".72"><stop offset=".45" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".85"/></radialGradient></defs>
  <rect width="172" height="142" fill="url(#dagger-vignette)"/>
</svg>`;

const BLADE_LENGTH = 1.25, BLADE_WIDTH = 0.15, BLADE_THICKNESS = 0.045;

function createBlade(): T.BufferGeometry {
  // profile: width along the length (a slightly bulging blade, tapering to the tip)
  const N = 24, positions: number[] = [];
  // diamond section: 0 left edge, 1 front ridge, 2 right edge, 3 back ridge
  const pointAt = (i: number, k: number): number[] => {
    const t = i / N, y = t * BLADE_LENGTH;
    const w = BLADE_WIDTH * (t < 0.08 ? 0.86 + t * 1.7 : Math.pow(1 - (t - 0.08) / 0.92, 0.72) * (1 + 0.1 * Math.sin(t * Math.PI)));
    const e = BLADE_THICKNESS * (1 - t * 0.85);
    return [[-w, y, 0], [0, y, e], [w, y, 0], [0, y, -e]][k % 4] ?? [0, y, 0];
  };
  for (let i = 0; i < N; i++) {
    for (let k = 0; k < 4; k++) {
      positions.push(...pointAt(i, k), ...pointAt(i + 1, k), ...pointAt(i + 1, k + 1), ...pointAt(i, k), ...pointAt(i + 1, k + 1), ...pointAt(i, k + 1));
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  g.computeVertexNormals(); // not indexed: each face with its own normal, for crisp facets
  return g;
}

function createGuard(): T.BufferGeometry[] {
  const curve = new T.CatmullRomCurve3([
    new T.Vector3(-0.34, -0.09, 0), new T.Vector3(-0.18, -0.01, 0), new T.Vector3(0, 0, 0),
    new T.Vector3(0.18, -0.01, 0), new T.Vector3(0.34, -0.09, 0),
  ]);
  const bar = new T.TubeGeometry(curve, 40, 0.03, 10, false);
  const tip = (x: number) => new T.SphereGeometry(0.046, 14, 10).translate(x, -0.09, 0);
  const middle = new T.BoxGeometry(0.13, 0.08, 0.075).translate(0, -0.01, 0);
  return [bar, tip(-0.34), tip(0.34), middle];
}

function createGrip(): T.BufferGeometry[] {
  const c = new T.CylinderGeometry(0.048, 0.056, 0.52, 14, 1).translate(0, -0.31, 0);
  const wraps = Array.from({ length: 7 }, (_, i) =>
    new T.TorusGeometry(0.055, 0.009, 6, 18).rotateX(Math.PI / 2).rotateZ(0.18).translate(0, -0.1 - i * 0.07, 0));
  const pommel = new T.SphereGeometry(0.085, 18, 14).translate(0, -0.64, 0);
  const ring = new T.TorusGeometry(0.075, 0.014, 8, 24).translate(0, -0.64, 0);
  return [c, ...wraps, pommel, ring];
}

function createGhostMaterial(time: { value: number }, strength = 1): T.ShaderMaterial {
  return new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.FrontSide, blending: T.AdditiveBlending,
    uniforms: { uTime: time, uStrength: { value: strength } },
    vertexShader: `
      varying vec3 vN; varying vec3 vV; varying float vY;
      void main(){
        vec4 mv = modelViewMatrix * vec4(position,1.);
        vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); vY = position.y;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform float uTime; uniform float uStrength;
      varying vec3 vN; varying vec3 vV; varying float vY;
      void main(){
        vec3 n = normalize(vN); if(!gl_FrontFacing) n = -n;
        float f = pow(1. - abs(dot(n, vV)), 2.2);            // the edge lights up
        vec3 light = normalize(vec3(-.5,.8,.6));
        float shine = pow(max(dot(reflect(-light,n), vV),0.), 28.); // metal shine
        float band = smoothstep(.12,0.,abs(fract(vY*.55 - uTime*.35)-.5)); // running shine
        vec3 color = mix(vec3(.35,.85,.70), vec3(.92,1.,.97), f) + shine*vec3(1.) + band*.25*vec3(.75,1.,.9);
        float a = (.12 + f*.9 + shine*.8 + band*.15) * uStrength;
        gl_FragColor = vec4(color, a); // additive blending: adds on top, like light
      }`,
  });
}


/**
 * Paints the Mind Dagger in the card's window. The renderer, the scene and the canvas are created the
 * first time and then only move from card to card. The animation only runs while the card is showing.
 */
export function createDaggerArt(): (window: HTMLElement) => void {
  let paint: ((window: HTMLElement) => void) | null = null;
  return (window) => {
    paint ??= buildStage();
    paint(window);
  };
}

function buildStage(): (window: HTMLElement) => void {
  const canvas = document.createElement("canvas");
  const r = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: "low-power" });
  r.setClearColor(0x000000, 1); // black background: the canvas enters the card with mix-blend-mode: screen
  r.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(26, 172 / 142, 0.1, 20);
  camera.position.set(0, 0, 5.6);

  const time = { value: 0 };
  const material = createGhostMaterial(time), halo = createGhostMaterial(time, 0.35);
  const dagger = new T.Group();
  const blade = createBlade();
  const parts = [blade, ...createGuard(), ...createGrip()];
  for (const g of parts) dagger.add(new T.Mesh(g, material));
  // the edge and the ridges of the blade, lit: they show its thickness when it turns
  dagger.add(new T.LineSegments(new T.EdgesGeometry(blade, 25),
    new T.LineBasicMaterial({ color: 0xeafff7, transparent: true, opacity: 0.85, blending: T.AdditiveBlending, depthWrite: false })));
  // halo: the same dagger, a little larger and very faint, for the spectral glow around it
  const outline = new T.Group();
  for (const g of parts) outline.add(new T.Mesh(g, halo));
  outline.scale.setScalar(1.06);
  dagger.add(outline);
  dagger.position.y = -0.14;

  // smoke dripping from the pommel
  const SMOKE_COUNT = 40, smokePositions = new Float32Array(SMOKE_COUNT * 3), ages = new Float32Array(SMOKE_COUNT);
  for (let i = 0; i < SMOKE_COUNT; i++) ages[i] = i / SMOKE_COUNT;
  const smokeGeometry = new T.BufferGeometry();
  const positionAttribute = new T.BufferAttribute(smokePositions, 3), ageAttribute = new T.BufferAttribute(ages, 1);
  smokeGeometry.setAttribute("position", positionAttribute);
  smokeGeometry.setAttribute("aAge", ageAttribute);
  const smoke = new T.Points(smokeGeometry, new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    uniforms: { uScale: { value: r.getPixelRatio() } },
    vertexShader: `attribute float aAge; varying float vV; uniform float uScale;
      void main(){ vV=aAge; vec4 mv=modelViewMatrix*vec4(position,1.); gl_PointSize=(10.+aAge*26.)*uScale; gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `varying float vV; void main(){ float d=length(gl_PointCoord-.5); float a=smoothstep(.5,0.,d)*(1.-vV)*.09; gl_FragColor=vec4(vec3(.75,1.,.9),a); }`,
  }));

  const axis = new T.Group(); // tilt on the screen
  axis.rotation.z = -0.42;
  axis.rotation.x = 0.18;
  axis.add(dagger);
  scene.add(axis, smoke);

  const TURN_EVERY = 5.5, TURN_DURATION = 1.3, pommel = new T.Vector3();
  let running = false, start = -1;
  const frame = (now: number): void => {
    // stops by itself when the card leaves the screen: nothing runs while the game is being played
    if (!canvas.isConnected || canvas.offsetParent === null) { running = false; return; }
    if (start < 0) start = now;
    const t = (now - start) / 1000;
    axis.position.y = Math.sin(t * 1.75) * 0.06;
    // sways gently all the time; every TURN_EVERY seconds, makes a full turn around its own axis
    const c = (t % TURN_EVERY) - (TURN_EVERY - TURN_DURATION);
    const turn = c > 0 ? ((1 - Math.cos((Math.PI * c) / TURN_DURATION)) / 2) * Math.PI * 2 : 0;
    dagger.rotation.y = Math.sin(t * 0.9) * 0.45 + turn;
    time.value = t;
    // smoke: starts at the pommel and spreads as it falls
    dagger.localToWorld(pommel.set(0, -0.68, 0));
    for (let i = 0; i < SMOKE_COUNT; i++) {
      let v = (ages[i] ?? 0) + 0.008 + (i % 5) * 0.001;
      if (v > 1) v = 0;
      ages[i] = v;
      const s = Math.sin(i * 12.9 + t * 1.3);
      smokePositions[i * 3] = pommel.x + s * v * 0.18 + v * 0.1;
      smokePositions[i * 3 + 1] = pommel.y - v * 0.75;
      smokePositions[i * 3 + 2] = pommel.z;
    }
    positionAttribute.needsUpdate = true;
    ageAttribute.needsUpdate = true;
    r.render(scene, camera);
    requestAnimationFrame(frame);
  };

  return (window) => {
    window.insertAdjacentHTML("beforeend", BACKDROP);
    window.append(canvas);
    window.insertAdjacentHTML("beforeend", VIGNETTE);
    r.setSize(172, 142, false);
    start = -1;
    if (!running) {
      running = true;
      requestAnimationFrame(frame);
    }
  };
}
