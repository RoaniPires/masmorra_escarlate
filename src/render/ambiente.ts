import { BackSide, Mesh, PMREMGenerator, Scene, ShaderMaterial, SphereGeometry, type Texture, type WebGLRenderer } from "three";

/** O que os materiais molhados refletem: o céu escuro da Tormenta, e não a sala branca de estúdio. */
export function criarAmbiente(tela: WebGLRenderer): Texture {
  const cena = new Scene();
  cena.add(new Mesh(new SphereGeometry(10, 32, 16), new ShaderMaterial({
    side: BackSide,
    vertexShader: "varying vec3 vD; void main() { vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: `varying vec3 vD; void main() { vec3 d = normalize(vD);
      vec3 c = mix(vec3(.10, .025, .035), vec3(.05, .055, .085), smoothstep(-.1, .8, d.y));
      c += vec3(.55, .13, .08) * exp(-pow((d.y - .12) / .16, 2.)) * (.45 + .55 * smoothstep(-.4, 1., -d.z));
      c += vec3(.55, .62, .8) * smoothstep(.86, 1., dot(d, normalize(vec3(-.6, .75, -.55))));
      gl_FragColor = vec4(c, 1.); }`,
  })));
  return new PMREMGenerator(tela).fromScene(cena, 0.02).texture;
}
