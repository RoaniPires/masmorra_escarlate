import {
  CanvasTexture, Color, DodecahedronGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial,
  PlaneGeometry, PointLight, Quaternion, ShaderMaterial, Vector3, Euler,
} from "three";
import { criarSorteio } from "./ruido";

/** Lado do desenho no chão, em casas. O buraco ocupa pouco mais de um terço. */
const LADO = 10;
export const RAIO_DO_BURACO = 1.75;

export interface Cratera {
  grupo: Group;
  /** A luz da brasa. Vai direto na cena, fora do grupo. */
  luz: PointLight;
  /** Até onde as rachaduras foram, de 0 a 1. */
  fenda: { value: number };
  /** Tamanho do buraco, de 0 a 1. */
  buraco: { value: number };
  /** Força da brasa dentro das rachaduras. */
  brasa: { value: number };
  atualizar: () => void;
}

/** O chão rachado por onde o Guardião sai. */
export function criarCratera(): Cratera {
  const fenda = { value: 0 };
  const buraco = { value: 0 };
  const brasa = { value: 0 };

  const chao = new Mesh(
    new PlaneGeometry(LADO, LADO).rotateX(-Math.PI / 2),
    new ShaderMaterial({
      uniforms: { uMapa: { value: desenharRachaduras() }, uFenda: fenda, uBuraco: buraco, uBrasa: brasa },
      transparent: true,
      depthWrite: false,
      vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
      fragmentShader: `
        uniform sampler2D uMapa; uniform float uFenda, uBuraco, uBrasa; varying vec2 vUv;
        void main() {
          vec2 p = (vUv - .5) * 2.; float d = length(p), a = atan(p.y, p.x);
          float risco = texture2D(uMapa, vUv).r * smoothstep(uFenda + .03, uFenda - .07, d);
          float raio = uBuraco * (.33 + .035 * sin(a * 7.) + .025 * sin(a * 13. + 1.) + .015 * sin(a * 29.));
          float dentro = smoothstep(raio, raio - .025, d) * step(.01, uBuraco);
          vec3 quente = vec3(1., .22, .05) * uBrasa;
          vec3 cor = vec3(.035, .008, .012) + quente * risco * risco * max(0., 1.1 - d);
          cor = mix(cor, vec3(.012, .002, .005) + quente * .35 * smoothstep(raio * .55, raio, d), dentro);
          gl_FragColor = vec4(cor, max(risco, dentro));
          #include <colorspace_fragment>
        }`,
    }),
  );
  chao.position.y = 0.03;

  const pedras = empilharPedras();
  const luz = new PointLight("#ff3a1a", 0, 10);
  const grupo = new Group().add(chao, pedras);

  return {
    // A luz fica fora do grupo e nunca some, só apaga: se o número de luzes da cena mudasse,
    // o three.js recompilaria todos os materiais de uma vez e o jogo travaria.
    grupo, luz, fenda, buraco, brasa,
    atualizar: () => {
      luz.position.set(grupo.position.x, 1.2, grupo.position.z);
      pedras.visible = buraco.value > 0.01;
      pedras.scale.set(0.6 + buraco.value * 0.4, Math.max(0.01, buraco.value), 0.6 + buraco.value * 0.4);
      luz.intensity = grupo.visible ? brasa.value * 28 : 0;
    },
  };
}

/** Pedaços de laje levantados em volta do buraco. */
function empilharPedras(): InstancedMesh {
  const sortear = criarSorteio(23);
  const quantas = 24;
  const pedras = new InstancedMesh(
    new DodecahedronGeometry(0.5, 0),
    new MeshStandardMaterial({ roughness: 1, flatShading: true }),
    quantas,
  );
  const giro = new Quaternion();
  for (let i = 0; i < quantas; i++) {
    const volta = ((i + sortear() * 0.7) / quantas) * Math.PI * 2;
    const longe = RAIO_DO_BURACO + sortear() * 0.45;
    const tamanho = 0.45 + sortear() * 0.75;
    giro.setFromEuler(new Euler(Math.sin(volta) * 0.7, sortear() * 6, -Math.cos(volta) * 0.7));
    pedras.setMatrixAt(i, new Matrix4().compose(
      new Vector3(Math.cos(volta) * longe, 0.05, Math.sin(volta) * longe),
      giro,
      new Vector3(tamanho, tamanho * 0.45, tamanho * 0.8),
    ));
    pedras.setColorAt(i, new Color("#6d4d53").multiplyScalar(0.65 + sortear() * 0.5));
  }
  pedras.castShadow = true;
  pedras.receiveShadow = true;
  return pedras;
}

/** Rachaduras que saem do centro, entortam e se dividem. */
function desenharRachaduras(): CanvasTexture {
  const sortear = criarSorteio(11);
  const lado = 512;
  const tela = document.createElement("canvas");
  tela.width = lado;
  tela.height = lado;
  const c = tela.getContext("2d");

  function rachar(x: number, y: number, rumo: number, largura: number): void {
    if (!c || largura < 0.8) return;
    const passo = 9 + sortear() * 16;
    const novoRumo = rumo + (sortear() - 0.5) * 0.95;
    const nx = x + Math.cos(novoRumo) * passo;
    const ny = y + Math.sin(novoRumo) * passo;
    c.lineWidth = largura;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(nx, ny);
    c.stroke();
    if (sortear() < 0.24) rachar(nx, ny, novoRumo + (sortear() < 0.5 ? -0.8 : 0.8), largura * 0.65);
    rachar(nx, ny, novoRumo * 0.8 + rumo * 0.2, largura * 0.93);
  }

  if (c) {
    c.fillRect(0, 0, lado, lado);
    c.strokeStyle = "#fff";
    c.lineCap = "round";
    for (let i = 0; i < 11; i++) {
      const rumo = ((i + sortear() * 0.6) / 11) * Math.PI * 2;
      rachar(lado / 2, lado / 2, rumo, 7 + sortear() * 4);
    }
  }
  return new CanvasTexture(tela);
}
