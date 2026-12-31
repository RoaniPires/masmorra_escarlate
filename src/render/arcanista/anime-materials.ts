import * as T from "three";
import { HEIGHT } from "./head";

/** Where the light of the drawing comes from, seen by the camera. */
const ANIME_LIGHT = "normalize(vec3(-.36, .56, .75))";
type Uniform = { value: number };

/**
 * Skin with anime light: two tones, soft transition and a pinkish shade. With "face", it receives the
 * drawn features.
 */
export function animeSkin(flash: Uniform, face?: { value: T.Texture }, shade = 0) {
  const m = new T.MeshBasicMaterial({ color: "#fddfce", toneMapped: false });
  m.onBeforeCompile = (s) => {
    s.uniforms["uFlash"] = flash;
    if (face) s.uniforms["uFace"] = face;
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vNormal_, vView_, vPosition_;").replace("#include <project_vertex>", "#include <project_vertex>\nvNormal_ = normalMatrix * normal; vView_ = -mvPosition.xyz; vPosition_ = position;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vNormal_, vView_, vPosition_; uniform float uFlash; ${face ? "uniform sampler2D uFace;" : ""}`)
      .replace("#include <opaque_fragment>", `
        vec3 normal_ = normalize(vNormal_); float light_ = smoothstep(-.12, .42, dot(normal_, ${ANIME_LIGHT})) * ${(1 - shade).toFixed(2)};
        outgoingLight = diffuseColor.rgb * mix(vec3(.92, .68, .68), vec3(1.), light_);
        float rim_ = pow(1. - clamp(dot(normal_, normalize(vView_)), 0., 1.), 4.); outgoingLight = mix(outgoingLight, diffuseColor.rgb * vec3(.72, .36, .34), rim_ * .45);
        ${face ? `if (vPosition_.z > 0.) { vec4 features_ = texture2D(uFace, vec2(vPosition_.x / ${(HEIGHT * 0.84).toFixed(3)} + .5, (vPosition_.y / ${HEIGHT.toFixed(3)} + .02) / .84)); outgoingLight = mix(outgoingLight, features_.rgb, features_.a); }` : ""}
        ${face ? `outgoingLight = mix(outgoingLight, vec3(.5, .44, .74) * mix(.75, 1., light_), smoothstep(.76, .8, vPosition_.y / ${HEIGHT.toFixed(3)}));` : ""} // Scalp in the color of the hair.
        outgoingLight = mix(outgoingLight, vec3(1.), uFlash);
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `skin-anime-${face ? "face" : ""}-${shade}`;
  return m;
}

/**
 * Hair with the same light: lilac shade, shine band and a darker edge on each lock. "wind" holds side,
 * back, stride and strength: the lock bends more and more from root to tip, with the wave running along
 * it.
 */
export function animeHair(flash: Uniform, wind: { value: T.Vector4 }, looseness: number) {
  const m = new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  m.onBeforeCompile = (s) => {
    s.uniforms["uFlash"] = flash;
    s.uniforms["uWind"] = wind;
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vNormal_, vView_; varying vec2 vUv_; uniform vec4 uWind;").replace("#include <begin_vertex>", `#include <begin_vertex>
        float bend_ = uv.x * uv.x * ${looseness.toFixed(2)}, phase_ = position.x * 9. + position.z * 5.;
        float back_ = uWind.y + sin(uWind.z * 2. - uv.x * 4.5 + phase_) * .085 * uWind.w, side_ = uWind.x + sin(uWind.z - uv.x * 3.8 + phase_ * .6) * .1 * uWind.w;
        transformed += vec3(side_, .5 * abs(back_) + .25 * abs(side_), -back_) * bend_;`).replace("#include <project_vertex>", "#include <project_vertex>\nvNormal_ = normalMatrix * normal; vView_ = -mvPosition.xyz; vUv_ = uv;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vNormal_, vView_; varying vec2 vUv_; uniform float uFlash;")
      .replace("#include <opaque_fragment>", `
        vec3 normal_ = normalize(vNormal_), view_ = normalize(vView_); float light_ = smoothstep(-.15, .55, dot(normal_, ${ANIME_LIGHT}));
        float strand_ = sin(vUv_.y * 44. + sin(vUv_.x * 5.) * .8) * .5 + sin(vUv_.y * 101. + 1.7) * .5; // Strands drawn along the lock.
        light_ = clamp(light_ - .3 * smoothstep(.15, .8, strand_) * (1. - .5 * light_), 0., 1.);
        outgoingLight = .9 * diffuseColor.rgb * mix(vec3(.55, .5, .76), vec3(1.), light_);
        float rim_ = pow(1. - clamp(dot(normal_, view_), 0., 1.), 2.6); outgoingLight = mix(outgoingLight, diffuseColor.rgb * vec3(.4, .36, .66), rim_ * .7);
        outgoingLight = mix(outgoingLight, vec3(1.), uFlash);
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `hair-anime-${looseness}`;
  return m;
}
