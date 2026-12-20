// Sky, partículas, post-proceso y compute (WGSL).
import { GLOBAL_WGSL } from './shaders.js';

export const SKY_WGSL = GLOBAL_WGSL + /* wgsl */`
@group(0) @binding(0) var<uniform> G: Global;
@group(0) @binding(1) var envTex: texture_2d<f32>;
@group(0) @binding(2) var envSampler: sampler;
struct VSOut { @builtin(position) clip: vec4f, @location(0) ndc: vec2f };
@vertex fn vsSky(@builtin(vertex_index) vi: u32) -> VSOut {
  var out: VSOut;
  let p = vec2f(f32((vi << 1u) & 2u), f32(vi & 2u));
  out.ndc = p * 2.0 - 1.0;
  out.clip = vec4f(out.ndc, 1.0, 1.0);
  return out;
}
@fragment fn fsSky(in: VSOut) -> @location(0) vec4f {
  let farPoint = G.invViewProj * vec4f(in.ndc, 1.0, 1.0);
  let dir = normalize(farPoint.xyz / farPoint.w - G.camPos.xyz);
  let sunDir = -G.sunDir.xyz;
  let mu = max(dot(dir, sunDir), 0.0);
  let t = clamp(dir.y, -1.0, 1.0);
  // atmósfera analítica simplificada (gradiente + dispersión hacia el sol)
  // Horizonte cálido (niebla teñida hacia el sol) y cenit azul saturado:
  // el azul baja hasta cerca del horizonte (exponente 0.42) para que el
  // cielo no salga grisáceo.
  let warm = clamp(pow(mu, 3.0) * 0.85 + 0.15, 0.0, 1.0);
  let horizon = mix(G.fog.rgb * 0.95, G.fog.rgb * vec3f(1.22, 0.94, 0.66), warm);
  let zenith = G.sky.rgb * 1.5;
  // Banda de horizonte fina: a 13 grados de elevación ya domina el azul.
  var col = mix(horizon, zenith, pow(clamp(t * 5.0, 0.0, 1.0), 0.60));
  col = mix(col, G.fog.rgb * 0.80, 1.0 - smoothstep(-0.25, 0.0, t));
  if (G.env.y > 0.001) {
    // Apex 10: cielo HDRI real (equirect tonemapeado del HDRI CC0),
    // atenuado de noche y con niebla de horizonte para coser con el mundo.
    let envCol = textureSampleLevel(envTex, envSampler, envUV(dir, G.env.x), 0.0).rgb;
    let dayFade = clamp(sunDir.y * 3.0 + 0.55, 0.08, 1.0);
    var hdri = envCol * G.env.y * 1.7 * dayFade;
    hdri = mix(hdri, G.fog.rgb, (1.0 - smoothstep(-0.02, 0.16, t)) * 0.45);
    col = mix(col, hdri, 0.92);
  }
  col += G.sunColor.rgb * pow(mu, 8.0) * 0.16 * G.sunDir.w;
  col += G.sunColor.rgb * pow(mu, 90.0) * 0.55 * G.sunDir.w;
  // disco solar (contenido: brilla para el bloom sin convertirse en mancha)
  let disc = smoothstep(0.99955, 0.99985, mu);
  col += G.sunColor.rgb * disc * 8.0 * G.sunDir.w;
  // nubes fbm en plano proyectado
  let cloudCover = G.misc.z;
  if (dir.y > 0.015 && cloudCover > 0.01) {
    let cuv = dir.xz / (dir.y + 0.12) * 0.55 + vec2f(G.camPos.w * 0.004, G.camPos.w * 0.0016);
    let n = fbm(cuv * 1.6);
    let n2 = fbm(cuv * 4.2 + 7.3);
    var density = smoothstep(1.0 - cloudCover * 0.85, 1.15 - cloudCover * 0.85, n * 0.75 + n2 * 0.35);
    density *= smoothstep(0.015, 0.22, dir.y);
    let cloudLight = mix(vec3f(0.42, 0.46, 0.55), vec3f(1.05, 1.0, 0.95), clamp(mu * 1.4 + 0.35, 0.0, 1.0));
    let cloudCol = cloudLight * (0.55 + 0.65 * n2) * (0.30 + G.sunDir.w * 0.30);
    col = mix(col, cloudCol, clamp(density, 0.0, 1.0) * select(0.88, 0.45, G.env.y > 0.001));
  }
  // estrellas cuando el sol está bajo
  let night = clamp(-sunDir.y * 2.2, 0.0, 1.0);
  if (night > 0.01 && dir.y > 0.0) {
    let sp = dir.xz / (dir.y + 0.4) * 90.0;
    let star = step(0.9985, hash12(floor(sp))) * night;
    col += vec3f(star) * (0.6 + 0.4 * sin(G.camPos.w * 3.0 + hash12(floor(sp) + 4.0) * 40.0));
  }
  return vec4f(col, 1.0);
}
`;

export const PARTICLE_WGSL = GLOBAL_WGSL + /* wgsl */`
@group(0) @binding(0) var<uniform> G: Global;
struct PParams { color: vec4f, colorEnd: vec4f, misc: vec4f };
@group(0) @binding(1) var<uniform> P: PParams;
@group(0) @binding(2) var<storage, read> particles: array<vec4f>;
// particles: 2 vec4 por partícula: (pos, life01), (size, seed, 0, 0)
struct VSOut { @builtin(position) clip: vec4f, @location(0) uv: vec2f, @location(1) life: f32, @location(2) seed: f32 };
@vertex fn vsParticle(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> VSOut {
  var out: VSOut;
  let p = particles[ii * 2u];
  let q = particles[ii * 2u + 1u];
  let corner = vec2f(f32(vi & 1u), f32((vi >> 1u) & 1u)) * 2.0 - 1.0;
  // billboard en espacio de vista
  let viewPos = (G.view * vec4f(p.xyz, 1.0)).xyz;
  let size = q.x * P.misc.x * (0.6 + p.w * 0.8);
  let vp = viewPos + vec3f(corner * size, 0.0);
  // proyectar usando viewProj * invView aproximado: reconstruir con ejes de cámara
  let right = vec3f(G.view[0][0], G.view[1][0], G.view[2][0]);
  let up = vec3f(G.view[0][1], G.view[1][1], G.view[2][1]);
  let wp = p.xyz + (right * corner.x + up * corner.y) * size;
  out.clip = G.viewProj * vec4f(wp, 1.0);
  out.uv = corner;
  out.life = p.w;
  out.seed = q.y;
  return out;
}
@fragment fn fsParticle(in: VSOut) -> @location(0) vec4f {
  let d = length(in.uv);
  if (d > 1.0) { discard; }
  let soft = 1.0 - smoothstep(0.15, 1.0, d);
  let flicker = 0.85 + 0.3 * sin(G.camPos.w * 11.0 + in.seed * 43.0);
  let col = mix(P.colorEnd.rgb, P.color.rgb, in.life) * flicker;
  let alpha = soft * P.color.a * clamp(in.life * 1.6, 0.0, 1.0);
  return vec4f(col * P.misc.y, alpha);
}
`;

export const FULLSCREEN_VS = /* wgsl */`
struct VSOut { @builtin(position) clip: vec4f, @location(0) uv: vec2f };
@vertex fn vsFull(@builtin(vertex_index) vi: u32) -> VSOut {
  var out: VSOut;
  let p = vec2f(f32((vi << 1u) & 2u), f32(vi & 2u));
  // uv con origen arriba-izquierda (convención de texturas WebGPU):
  // p.y=1 es clip y=+1 (arriba) y debe dar uv.y=0. Sin el volteo, cada
  // pasada fullscreen espejaba verticalmente bloom/AO/historia TAA.
  out.uv = vec2f(p.x, 1.0 - p.y);
  out.clip = vec4f(p * 2.0 - 1.0, 0.0, 1.0);
  return out;
}
`;

export const SSAO_WGSL = GLOBAL_WGSL + FULLSCREEN_VS + /* wgsl */`
@group(0) @binding(0) var<uniform> G: Global;
@group(0) @binding(1) var depthTex: texture_depth_2d;
struct Params { misc: vec4f };
@group(0) @binding(2) var<uniform> P: Params;
fn worldFromDepth(uv: vec2f, depth: f32) -> vec3f {
  let ndc = vec4f(uv.x * 2.0 - 1.0, 1.0 - uv.y * 2.0, depth, 1.0);
  let wp = G.invViewProj * ndc;
  return wp.xyz / wp.w;
}
@fragment fn fsSSAO(in: VSOut) -> @location(0) vec4f {
  let dims = vec2f(textureDimensions(depthTex));
  let coord = vec2i(in.uv * dims);
  let depth = textureLoad(depthTex, coord, 0);
  let wp = worldFromDepth(in.uv, min(depth, 0.99999));
  let viewPos = (G.view * vec4f(wp, 1.0)).xyz;
  // normal desde derivadas de la posición mundial (flujo uniforme)
  let dpx = dpdx(wp); let dpy = dpdy(wp);
  if (depth >= 0.99999) { return vec4f(1.0); }
  var N = normalize(cross(dpy, dpx));
  if (dot(N, G.camPos.xyz - wp) < 0.0) { N = -N; }
  let radius = P.misc.x;
  let intensity = P.misc.y;
  var occlusion = 0.0;
  let samples = 12;
  let rot = hash12(in.uv * dims) * 6.2831;
  for (var i = 0; i < samples; i++) {
    let fi = f32(i);
    let ang = rot + fi * 2.39996;
    let r = radius * (0.25 + 0.75 * (fi + 0.5) / f32(samples));
    // dirección hemisférica construida con tangentes arbitrarias
    let tangent = normalize(cross(N, vec3f(0.0, 1.0, 0.001)));
    let bitangent = cross(N, tangent);
    let dir = normalize(tangent * cos(ang) + bitangent * sin(ang) + N * 1.4);
    let sampleWorld = wp + dir * r;
    let clip = G.viewProj * vec4f(sampleWorld, 1.0);
    if (clip.w <= 0.0) { continue; }
    let suv = vec2f(clip.x / clip.w * 0.5 + 0.5, 0.5 - clip.y / clip.w * 0.5);
    if (suv.x < 0.0 || suv.x > 1.0 || suv.y < 0.0 || suv.y > 1.0) { continue; }
    let sDepth = textureLoad(depthTex, vec2i(suv * dims), 0);
    let sWorld = worldFromDepth(suv, sDepth);
    let sViewZ = -(G.view * vec4f(sWorld, 1.0)).z;
    let sampleViewZ = -(G.view * vec4f(sampleWorld, 1.0)).z;
    let rangeCheck = smoothstep(0.0, 1.0, radius / max(abs(-viewPos.z - sViewZ), 0.001));
    if (sViewZ < sampleViewZ - 0.03) { occlusion += rangeCheck; }
  }
  let ao = clamp(1.0 - (occlusion / f32(samples)) * intensity, 0.0, 1.0);
  return vec4f(ao, ao, ao, 1.0);
}
`;

export const BLUR_WGSL = FULLSCREEN_VS + /* wgsl */`
@group(0) @binding(0) var tex: texture_2d<f32>;
@group(0) @binding(1) var samp: sampler;
struct Params { dir: vec4f };
@group(0) @binding(2) var<uniform> P: Params;
@fragment fn fsBlur(in: VSOut) -> @location(0) vec4f {
  let texel = P.dir.xy;
  var sum = textureSample(tex, samp, in.uv).rgb * 0.227;
  sum += textureSample(tex, samp, in.uv + texel * 1.3846).rgb * 0.316;
  sum += textureSample(tex, samp, in.uv - texel * 1.3846).rgb * 0.316;
  sum += textureSample(tex, samp, in.uv + texel * 3.2308).rgb * 0.0703;
  sum += textureSample(tex, samp, in.uv - texel * 3.2308).rgb * 0.0703;
  return vec4f(sum, 1.0);
}
`;

export const BLOOM_DOWN_WGSL = FULLSCREEN_VS + /* wgsl */`
@group(0) @binding(0) var tex: texture_2d<f32>;
@group(0) @binding(1) var samp: sampler;
struct Params { misc: vec4f };
@group(0) @binding(2) var<uniform> P: Params;
// misc: texelX, texelY, threshold, knee
fn bright(c: vec3f) -> vec3f {
  let lum = dot(c, vec3f(0.2126, 0.7152, 0.0722));
  let soft = clamp((lum - P.misc.z + P.misc.w) / (2.0 * P.misc.w), 0.0, 1.0);
  let w = max(soft * soft, step(P.misc.z, lum));
  return c * w;
}
@fragment fn fsBloomDown(in: VSOut) -> @location(0) vec4f {
  let t = P.misc.xy;
  var sum = vec3f(0.0);
  // dual-Kawase simplificado 5 taps con pesos
  sum += textureSample(tex, samp, in.uv).rgb * 4.0;
  sum += textureSample(tex, samp, in.uv + vec2f(-t.x, -t.y)).rgb;
  sum += textureSample(tex, samp, in.uv + vec2f(t.x, -t.y)).rgb;
  sum += textureSample(tex, samp, in.uv + vec2f(-t.x, t.y)).rgb;
  sum += textureSample(tex, samp, in.uv + vec2f(t.x, t.y)).rgb;
  sum /= 8.0;
  if (P.misc.z > 0.0) { sum = bright(sum); }
  return vec4f(sum, 1.0);
}
`;

export const BLOOM_UP_WGSL = FULLSCREEN_VS + /* wgsl */`
@group(0) @binding(0) var tex: texture_2d<f32>;
@group(0) @binding(1) var samp: sampler;
struct Params { misc: vec4f };
@group(0) @binding(2) var<uniform> P: Params;
@fragment fn fsBloomUp(in: VSOut) -> @location(0) vec4f {
  let t = P.misc.xy;
  var sum = vec3f(0.0);
  sum += textureSample(tex, samp, in.uv + vec2f(-t.x * 2.0, 0.0)).rgb;
  sum += textureSample(tex, samp, in.uv + vec2f(-t.x, t.y)).rgb * 2.0;
  sum += textureSample(tex, samp, in.uv + vec2f(0.0, t.y * 2.0)).rgb;
  sum += textureSample(tex, samp, in.uv + vec2f(t.x, t.y)).rgb * 2.0;
  sum += textureSample(tex, samp, in.uv + vec2f(t.x * 2.0, 0.0)).rgb;
  sum += textureSample(tex, samp, in.uv + vec2f(t.x, -t.y)).rgb * 2.0;
  sum += textureSample(tex, samp, in.uv + vec2f(0.0, -t.y * 2.0)).rgb;
  sum += textureSample(tex, samp, in.uv + vec2f(-t.x, -t.y)).rgb * 2.0;
  return vec4f(sum / 12.0 * P.misc.z, 1.0);
}
`;

export const COMPOSITE_WGSL = GLOBAL_WGSL + FULLSCREEN_VS + /* wgsl */`
@group(0) @binding(0) var<uniform> G: Global;
@group(0) @binding(1) var hdrTex: texture_2d<f32>;
@group(0) @binding(2) var bloomTex: texture_2d<f32>;
@group(0) @binding(3) var aoTex: texture_2d<f32>;
@group(0) @binding(4) var depthTex: texture_depth_2d;
@group(0) @binding(5) var historyTex: texture_2d<f32>;
@group(0) @binding(6) var samp: sampler;
struct Params {
  misc: vec4f,   // exposure, tonemapMode(0 AgX 1 ACES), bloomStrength, aoStrength
  misc2: vec4f,  // vignette, saturation, godRayStrength, taaBlend (0 = off)
  sunScreen: vec4f, // xy uv del sol, z visible, w aspect
  grade: vec4f,  // contraste, temperatura, tinte, gamma
};
@group(0) @binding(7) var<uniform> P: Params;

fn aces(x: vec3f) -> vec3f {
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), vec3f(0.0), vec3f(1.0));
}
fn agx(x: vec3f) -> vec3f {
  // AgX aproximado: matriz de entrada, curva sigmoide en log2, matriz de salida
  let m1 = mat3x3f(
    vec3f(0.842479062253094, 0.0423282422610123, 0.0423756549057051),
    vec3f(0.0784335999999992, 0.878468636469772, 0.0784336),
    vec3f(0.0792237451477643, 0.0791661274605434, 0.879142973793104));
  let m2 = mat3x3f(
    vec3f(1.19687900512017, -0.0528968517574562, -0.0529716355144438),
    vec3f(-0.0980208811401368, 1.15190312990417, -0.0980434501171241),
    vec3f(-0.0990297440797205, -0.0989611768448433, 1.15107367264116));
  var c = m1 * max(x, vec3f(0.0));
  let minEv = -12.47393; let maxEv = 4.026069;
  c = clamp(log2(max(c, vec3f(1e-10))), vec3f(minEv), vec3f(maxEv));
  c = (c - minEv) / (maxEv - minEv);
  let c2 = c * c; let c4 = c2 * c2;
  c = 15.5 * c4 * c2 - 40.14 * c4 * c + 31.96 * c4 - 6.868 * c2 * c + 0.4298 * c2 + 0.1191 * c - 0.00232;
  c = m2 * c;
  return clamp(c, vec3f(0.0), vec3f(1.0));
}
struct CompositeOut { @location(0) history: vec4f, @location(1) full: vec4f };
@fragment fn fsComposite(in: VSOut) -> CompositeOut {
  var hdr = textureSampleLevel(hdrTex, samp, in.uv, 0.0).rgb;
  // TAA: reproyección por profundidad + clamp de vecindario
  if (P.misc2.w > 0.001) {
    let dims = vec2f(textureDimensions(depthTex));
    let depth = textureLoad(depthTex, vec2i(in.uv * dims), 0);
    let ndc = vec4f(in.uv.x * 2.0 - 1.0, 1.0 - in.uv.y * 2.0, depth, 1.0);
    let wp4 = G.invViewProj * ndc;
    let wp = wp4.xyz / wp4.w;
    let prevClip = G.prevViewProj * vec4f(wp, 1.0);
    if (prevClip.w > 0.0) {
      let prevUv = vec2f(prevClip.x / prevClip.w * 0.5 + 0.5, 0.5 - prevClip.y / prevClip.w * 0.5);
      if (prevUv.x >= 0.0 && prevUv.x <= 1.0 && prevUv.y >= 0.0 && prevUv.y <= 1.0) {
        var history = textureSampleLevel(historyTex, samp, prevUv, 0.0).rgb;
        // clamp al rango del vecindario 3x3 actual
        let texel = 1.0 / vec2f(textureDimensions(hdrTex));
        var mn = hdr; var mx = hdr;
        for (var y = -1; y <= 1; y++) {
          for (var x = -1; x <= 1; x++) {
            let s = textureSampleLevel(hdrTex, samp, in.uv + vec2f(f32(x), f32(y)) * texel, 0.0).rgb;
            mn = min(mn, s); mx = max(mx, s);
          }
        }
        history = clamp(history, mn, mx);
        hdr = mix(hdr, history, P.misc2.w);
      }
    }
  }
  var out: CompositeOut;
  out.history = vec4f(hdr, 1.0);
  let ao = textureSampleLevel(aoTex, samp, in.uv, 0.0).r;
  hdr *= mix(1.0, ao, P.misc.w);
  hdr += textureSampleLevel(bloomTex, samp, in.uv, 0.0).rgb * P.misc.z;
  // god rays radiales hacia el sol
  if (P.misc2.z > 0.001 && P.sunScreen.z > 0.5) {
    let delta = (P.sunScreen.xy - in.uv) / 24.0;
    var pos = in.uv;
    var rays = vec3f(0.0);
    var decay = 1.0;
    for (var i = 0; i < 24; i++) {
      pos += delta;
      let s = textureSampleLevel(hdrTex, samp, pos, 0.0).rgb;
      let lum = dot(s, vec3f(0.2126, 0.7152, 0.0722));
      // Solo brillos reales (disco solar, fuego): el cielo con niebla
      // (~0.6-1.0) no debe generar un velo de god rays sobre todo el frame.
      rays += s * smoothstep(1.4, 3.5, lum) * decay;
      decay *= 0.92;
    }
    hdr += rays / 24.0 * P.misc2.z;
  }
  // history = solo escena resuelta por TAA (sin bloom/AO: sin realimentación)
  out.full = vec4f(hdr, 1.0);
  return out;
}
`;

export const GRADE_WGSL = FULLSCREEN_VS + /* wgsl */`
@group(0) @binding(0) var tex: texture_2d<f32>;
@group(0) @binding(1) var samp: sampler;
struct Params {
  misc: vec4f,
  misc2: vec4f,
  sunScreen: vec4f,
  grade: vec4f,
};
@group(0) @binding(2) var<uniform> P: Params;
fn aces(x: vec3f) -> vec3f {
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), vec3f(0.0), vec3f(1.0));
}
fn agx(x: vec3f) -> vec3f {
  let m1 = mat3x3f(
    vec3f(0.842479062253094, 0.0423282422610123, 0.0423756549057051),
    vec3f(0.0784335999999992, 0.878468636469772, 0.0784336),
    vec3f(0.0792237451477643, 0.0791661274605434, 0.879142973793104));
  let m2 = mat3x3f(
    vec3f(1.19687900512017, -0.0528968517574562, -0.0529716355144438),
    vec3f(-0.0980208811401368, 1.15190312990417, -0.0980434501171241),
    vec3f(-0.0990297440797205, -0.0989611768448433, 1.15107367264116));
  var c = m1 * max(x, vec3f(0.0));
  let minEv = -12.47393; let maxEv = 4.026069;
  c = clamp(log2(max(c, vec3f(1e-10))), vec3f(minEv), vec3f(maxEv));
  c = (c - minEv) / (maxEv - minEv);
  let c2 = c * c; let c4 = c2 * c2;
  c = 15.5 * c4 * c2 - 40.14 * c4 * c + 31.96 * c4 - 6.868 * c2 * c + 0.4298 * c2 + 0.1191 * c - 0.00232;
  c = m2 * c;
  return clamp(c, vec3f(0.0), vec3f(1.0));
}
@fragment fn fsGrade(in: VSOut) -> @location(0) vec4f {
  let hdr = textureSampleLevel(tex, samp, in.uv, 0.0).rgb;
  var col = hdr * P.misc.x;
  if (P.misc.y < 0.5) { col = agx(col); } else { col = aces(col); }
  let lum = dot(col, vec3f(0.2126, 0.7152, 0.0722));
  col = mix(vec3f(lum), col, P.misc2.y);
  col = (col - 0.5) * P.grade.x + 0.5;
  col *= vec3f(1.0 + P.grade.y * 0.12, 1.0 + P.grade.z * 0.06, 1.0 - P.grade.y * 0.12);
  col = pow(clamp(col, vec3f(0.0), vec3f(1.0)), vec3f(1.0 / max(P.grade.w, 0.2)));
  let d = distance(in.uv, vec2f(0.5));
  col *= 1.0 - P.misc2.x * smoothstep(0.45, 0.95, d);
  // Apex 10: grano fílmico sutil (misc2.z = fuerza, misc2.w = semilla tiempo)
  if (P.misc2.z > 0.001) {
    let g = fract(sin(dot(in.uv * vec2f(1920.0, 1080.0) + P.misc2.w, vec2f(12.9898, 78.233))) * 43758.5453);
    col += (g - 0.5) * P.misc2.z * (1.0 - lum * 0.6);
  }
  return vec4f(clamp(col, vec3f(0.0), vec3f(1.0)), 1.0);
}
`;

export const FXAA_WGSL = FULLSCREEN_VS + /* wgsl */`
@group(0) @binding(0) var tex: texture_2d<f32>;
@group(0) @binding(1) var samp: sampler;
struct Params { misc: vec4f };
@group(0) @binding(2) var<uniform> P: Params;
fn luma(c: vec3f) -> f32 { return dot(c, vec3f(0.299, 0.587, 0.114)); }
@fragment fn fsFXAA(in: VSOut) -> @location(0) vec4f {
  let t = P.misc.xy;
  let c = textureSampleLevel(tex, samp, in.uv, 0.0).rgb;
  let nw = textureSampleLevel(tex, samp, in.uv + vec2f(-t.x, -t.y), 0.0).rgb;
  let ne = textureSampleLevel(tex, samp, in.uv + vec2f(t.x, -t.y), 0.0).rgb;
  let sw = textureSampleLevel(tex, samp, in.uv + vec2f(-t.x, t.y), 0.0).rgb;
  let se = textureSampleLevel(tex, samp, in.uv + vec2f(t.x, t.y), 0.0).rgb;
  let lc = luma(c);
  let lMin = min(lc, min(min(luma(nw), luma(ne)), min(luma(sw), luma(se))));
  let lMax = max(lc, max(max(luma(nw), luma(ne)), max(luma(sw), luma(se))));
  if (lMax - lMin < 0.0312) { return vec4f(c, 1.0); }
  var dir = vec2f(-((luma(nw) + luma(ne)) - (luma(sw) + luma(se))),
                   ((luma(nw) + luma(sw)) - (luma(ne) + luma(se))));
  let reduce = max((luma(nw) + luma(ne) + luma(sw) + luma(se)) * 0.03125, 0.0078125);
  let rcpMin = 1.0 / (min(abs(dir.x), abs(dir.y)) + reduce);
  dir = clamp(dir * rcpMin, vec2f(-8.0), vec2f(8.0)) * t;
  let a = 0.5 * (textureSampleLevel(tex, samp, in.uv + dir * (1.0 / 3.0 - 0.5), 0.0).rgb +
                 textureSampleLevel(tex, samp, in.uv + dir * (2.0 / 3.0 - 0.5), 0.0).rgb);
  let b = a * 0.5 + 0.25 * (textureSampleLevel(tex, samp, in.uv + dir * -0.5, 0.0).rgb +
                             textureSampleLevel(tex, samp, in.uv + dir * 0.5, 0.0).rgb);
  if (luma(b) < lMin || luma(b) > lMax) { return vec4f(a, 1.0); }
  return vec4f(b, 1.0);
}
`;

export const LIGHT_CULL_WGSL = GLOBAL_WGSL + /* wgsl */`
@group(0) @binding(0) var<uniform> G: Global;
@group(0) @binding(1) var<storage, read> pointLights: array<vec4f>;
@group(0) @binding(2) var<storage, read_write> tileCounts: array<atomic<u32>>;
@group(0) @binding(3) var<storage, read_write> tileIndices: array<u32>;
fn tileRay(ndc: vec2f) -> vec3f {
  let p = G.invViewProj * vec4f(ndc, 1.0, 1.0);
  return normalize(p.xyz / p.w - G.camPos.xyz);
}
@compute @workgroup_size(64) fn csLightCull(@builtin(global_invocation_id) gid: vec3u) {
  let tilesX = u32(G.misc.y);
  let tilesY = u32(ceil(G.screen.y / 16.0));
  let tileIdx = gid.x;
  if (tileIdx >= tilesX * tilesY) { return; }
  let tx = tileIdx % tilesX;
  let ty = tileIdx / tilesX;
  let x0 = f32(tx * 16u) / G.screen.x * 2.0 - 1.0;
  let x1 = f32((tx + 1u) * 16u) / G.screen.x * 2.0 - 1.0;
  let y0 = 1.0 - f32(ty * 16u) / G.screen.y * 2.0;
  let y1 = 1.0 - f32((ty + 1u) * 16u) / G.screen.y * 2.0;
  let r00 = tileRay(vec2f(x0, y0));
  let r10 = tileRay(vec2f(x1, y0));
  let r01 = tileRay(vec2f(x0, y1));
  let r11 = tileRay(vec2f(x1, y1));
  let centerDir = normalize(r00 + r11);
  // 4 planos por el origen de cámara, normales hacia el interior del tile
  var planes: array<vec3f, 4>;
  planes[0] = normalize(cross(r01, r00));
  planes[1] = normalize(cross(r10, r11));
  planes[2] = normalize(cross(r00, r10));
  planes[3] = normalize(cross(r11, r01));
  for (var i = 0; i < 4; i++) {
    if (dot(planes[i], centerDir) < 0.0) { planes[i] = -planes[i]; }
  }
  atomicStore(&tileCounts[tileIdx], 0u);
  let lightCount = u32(G.misc.x);
  for (var li = 0u; li < lightCount; li++) {
    let lp = pointLights[li * 2u];
    let rel = lp.xyz - G.camPos.xyz;
    let dist = length(rel);
    if (dist - lp.w > G.fogParams.w) { continue; }
    var inside = true;
    for (var i = 0; i < 4; i++) {
      if (dot(planes[i], rel) < -lp.w) { inside = false; break; }
    }
    if (!inside) { continue; }
    let slot = atomicAdd(&tileCounts[tileIdx], 1u);
    if (slot < 64u) {
      tileIndices[tileIdx * 64u + slot] = li;
    } else {
      atomicStore(&tileCounts[tileIdx], 64u);
    }
  }
}
`;

export const INSTANCE_CULL_WGSL = /* wgsl */`
struct CullParams {
  model: mat4x4f,
  planes: array<vec4f, 6>,
  camPosDist: vec4f,
  bounds: vec4f,
  counts: vec4f,
};
@group(0) @binding(0) var<uniform> P: CullParams;
@group(0) @binding(1) var<storage, read> src: array<vec4f>;
@group(0) @binding(2) var<storage, read_write> dst: array<vec4f>;
struct Indirect { indexCount: u32, instanceCount: atomic<u32>, firstIndex: u32, baseVertex: i32, firstInstance: u32 };
@group(0) @binding(3) var<storage, read_write> indirect: Indirect;
@compute @workgroup_size(64) fn csInstanceCull(@builtin(global_invocation_id) gid: vec3u) {
  let i = gid.x;
  if (i >= u32(P.counts.x)) { return; }
  let b = i * 4u;
  let p0 = src[b];
  let s = src[b + 2u];
  let centerLocal = p0.xyz + P.bounds.xyz * s.xyz;
  let center = (P.model * vec4f(centerLocal, 1.0)).xyz;
  let maxScale = max(s.x, max(s.y, s.z));
  let modelScale = max(length(P.model[0].xyz), max(length(P.model[1].xyz), length(P.model[2].xyz)));
  let radius = P.bounds.w * maxScale * modelScale;
  if (P.camPosDist.w > 0.0 && distance(center, P.camPosDist.xyz) - radius > P.camPosDist.w) { return; }
  for (var k = 0; k < 6; k++) {
    let plane = P.planes[k];
    if (dot(plane.xyz, center) + plane.w < -radius) { return; }
  }
  let slot = atomicAdd(&indirect.instanceCount, 1u);
  let d = slot * 4u;
  dst[d] = src[b];
  dst[d + 1u] = src[b + 1u];
  dst[d + 2u] = src[b + 2u];
  dst[d + 3u] = src[b + 3u];
}
`;

export const LUMINANCE_WGSL = /* wgsl */`
@group(0) @binding(0) var tex: texture_2d<f32>;
@group(0) @binding(1) var samp: sampler;
@group(0) @binding(2) var<storage, read_write> accum: array<atomic<u32>, 2>;
@compute @workgroup_size(8, 8) fn csLuminance(@builtin(global_invocation_id) gid: vec3u) {
  if (gid.x >= 32u || gid.y >= 32u) { return; }
  let uv = (vec2f(gid.xy) + 0.5) / 32.0;
  let c = textureSampleLevel(tex, samp, uv, 0.0).rgb;
  let lum = dot(c, vec3f(0.2126, 0.7152, 0.0722));
  let logLum = clamp(log2(max(lum, 1e-4)), -10.0, 10.0);
  atomicAdd(&accum[0], u32((logLum + 10.0) * 1024.0));
  atomicAdd(&accum[1], 1u);
}
`;

// AO estocástico guiado por Abel: preview 2 spp + extra por píxel del plan
// Trinity (textura r8unorm media resolución, valor = extra/14). La rotación
// aleatoria cambia por frame; Adán denoisea después.
export const STOCH_AO_WGSL = GLOBAL_WGSL + FULLSCREEN_VS + /* wgsl */`
@group(0) @binding(0) var<uniform> G: Global;
@group(0) @binding(1) var depthTex: texture_depth_2d;
@group(0) @binding(2) var planTex: texture_2d<f32>;
struct Params { misc: vec4f };
@group(0) @binding(3) var<uniform> P: Params;
fn worldFromDepth(uv: vec2f, depth: f32) -> vec3f {
  let ndc = vec4f(uv.x * 2.0 - 1.0, 1.0 - uv.y * 2.0, depth, 1.0);
  let wp = G.invViewProj * ndc;
  return wp.xyz / wp.w;
}
@fragment fn fsStochAO(in: VSOut) -> @location(0) vec4f {
  let dims = vec2f(textureDimensions(depthTex));
  let coord = vec2i(in.uv * dims);
  let depth = textureLoad(depthTex, coord, 0);
  let wp = worldFromDepth(in.uv, min(depth, 0.99999));
  let viewPos = (G.view * vec4f(wp, 1.0)).xyz;
  let dpx = dpdx(wp); let dpy = dpdy(wp);
  if (depth >= 0.99999) { return vec4f(1.0); }
  var N = normalize(cross(dpy, dpx));
  if (dot(N, G.camPos.xyz - wp) < 0.0) { N = -N; }
  let radius = P.misc.x;
  let intensity = P.misc.y;
  let frameSeed = P.misc.z;
  let planDims = vec2i(textureDimensions(planTex));
  let extra = textureLoad(planTex, vec2i(in.uv * vec2f(planDims)), 0).r * 14.0;
  let samples = i32(clamp(2.0 + extra, 2.0, 16.0));
  var occlusion = 0.0;
  let rot = hash12(in.uv * dims + frameSeed * 17.31) * 6.2831;
  let tangent = normalize(cross(N, vec3f(0.0, 1.0, 0.001)));
  let bitangent = cross(N, tangent);
  for (var i = 0; i < 16; i++) {
    if (i >= samples) { break; }
    let fi = f32(i);
    let ang = rot + fi * 2.39996;
    let r = radius * (0.25 + 0.75 * (fi + 0.5) / f32(samples));
    let dir = normalize(tangent * cos(ang) + bitangent * sin(ang) + N * 1.4);
    let sampleWorld = wp + dir * r;
    let clip = G.viewProj * vec4f(sampleWorld, 1.0);
    if (clip.w <= 0.0) { continue; }
    let suv = vec2f(clip.x / clip.w * 0.5 + 0.5, 0.5 - clip.y / clip.w * 0.5);
    if (suv.x < 0.0 || suv.x > 1.0 || suv.y < 0.0 || suv.y > 1.0) { continue; }
    let sDepth = textureLoad(depthTex, vec2i(suv * dims), 0);
    let sWorld = worldFromDepth(suv, sDepth);
    let sViewZ = -(G.view * vec4f(sWorld, 1.0)).z;
    let sampleViewZ = -(G.view * vec4f(sampleWorld, 1.0)).z;
    let rangeCheck = smoothstep(0.0, 1.0, radius / max(abs(-viewPos.z - sViewZ), 0.001));
    if (sViewZ < sampleViewZ - 0.03) { occlusion += rangeCheck; }
  }
  let ao = clamp(1.0 - (occlusion / f32(samples)) * intensity, 0.0, 1.0);
  return vec4f(ao, ao, ao, 1.0);
}
`;
// Denoise de Adán: filtro 3x3 que respeta bordes (pesos del original Rattle,
// centro x2, caída 1/(1+(d/0.12)^2)) guiado además por profundidad.
export const ADAN_DENOISE_WGSL = FULLSCREEN_VS + /* wgsl */`
@group(0) @binding(0) var tex: texture_2d<f32>;
@group(0) @binding(1) var depthTex: texture_depth_2d;
struct Params { misc: vec4f };
@group(0) @binding(2) var<uniform> P: Params;
@fragment fn fsAdanDenoise(in: VSOut) -> @location(0) vec4f {
  let dims = vec2i(textureDimensions(tex));
  let coord = vec2i(in.uv * vec2f(dims));
  let c = textureLoad(tex, coord, 0).r;
  let depthDims = vec2f(textureDimensions(depthTex));
  let cDepth = textureLoad(depthTex, vec2i(in.uv * depthDims), 0);
  var sw = 0.0;
  var s = 0.0;
  for (var dy = -1; dy <= 1; dy++) {
    for (var dx = -1; dx <= 1; dx++) {
      let qCoord = clamp(coord + vec2i(dx, dy), vec2i(0), dims - vec2i(1));
      let q = textureLoad(tex, qCoord, 0).r;
      let qUv = (vec2f(qCoord) + 0.5) / vec2f(dims);
      let qDepth = textureLoad(depthTex, vec2i(qUv * depthDims), 0);
      let dd = (q - c) / 0.12;
      let depthW = 1.0 / (1.0 + abs(qDepth - cDepth) * 400.0);
      let base = select(1.0, 2.0, dx == 0 && dy == 0);
      let wt = base / (1.0 + dd * dd) * depthW;
      sw += wt;
      s += wt * q;
    }
  }
  let denoised = s / max(sw, 0.0001);
  let ao = mix(c, denoised, P.misc.x);
  return vec4f(ao, ao, ao, 1.0);
}
`;
