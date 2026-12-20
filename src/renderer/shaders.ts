// Shaders WGSL como módulos de texto tipados. Sin dependencias.
export const GLOBAL_WGSL = /* wgsl */`
struct Global {
  viewProj: mat4x4f,
  invViewProj: mat4x4f,
  prevViewProj: mat4x4f,
  view: mat4x4f,
  camPos: vec4f,
  sunDir: vec4f,
  sunColor: vec4f,
  ambient: vec4f,
  fog: vec4f,
  fogParams: vec4f,
  screen: vec4f,
  misc: vec4f,
  cascadeSplits: vec4f,
  lightVP0: mat4x4f,
  lightVP1: mat4x4f,
  lightVP2: mat4x4f,
  lightVP3: mat4x4f,
  windDir: vec4f,
  sky: vec4f,
  // Apex 10: entorno HDRI (rotación, fuerza, IBL difuso, IBL especular)
  env: vec4f,
  sh: array<vec4f, 9>,
};
struct Obj {
  model: mat4x4f,
  albedo: vec4f,
  pbr: vec4f,
  pbr2: vec4f,
  emissive: vec4f,
  sheenColor: vec4f,
  flags: vec4f,
  flags2: vec4f,
  bounds: vec4f,
  // Apex 10: (alphaTest, translucidez hoja, recibe sombra, libre)
  extra: vec4f,
};
fn hash12(p: vec2f) -> f32 {
  var p3 = fract(vec3f(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
fn noise2(p: vec2f) -> f32 {
  let i = floor(p); let f = fract(p);
  let u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2f(1.0, 0.0)), u.x),
             mix(hash12(i + vec2f(0.0, 1.0)), hash12(i + vec2f(1.0, 1.0)), u.x), u.y);
}
fn fbm(p: vec2f) -> f32 {
  var v = 0.0; var a = 0.5; var q = p;
  for (var i = 0; i < 5; i++) { v += a * noise2(q); q = q * 2.03 + vec2f(17.3, 9.1); a *= 0.5; }
  return v;
}
fn envUV(dir: vec3f, rot: f32) -> vec2f {
  let c = cos(rot); let sn = sin(rot);
  let d = vec3f(c * dir.x - sn * dir.z, dir.y, sn * dir.x + c * dir.z);
  return vec2f(atan2(d.x, d.z) / 6.2831853 + 0.5, acos(clamp(d.y, -1.0, 1.0)) / 3.14159265);
}
fn quatRotate(q: vec4f, v: vec3f) -> vec3f {
  return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v);
}
`;

export const MESH_WGSL = GLOBAL_WGSL + /* wgsl */`
@group(0) @binding(0) var<uniform> G: Global;
// IBL difuso: irradiancia SH L2 derivada del HDRI real (coeficientes en
// G.sh, base 1,y,x,z,xy,yz,3z²-1,xz,x²-y² integrados sobre la esfera).
fn shIrradiance(n: vec3f) -> vec3f {
  var e = 0.25 * G.sh[0].rgb;
  e += 0.5 * (G.sh[1].rgb * n.y + G.sh[2].rgb * n.x + G.sh[3].rgb * n.z);
  e += 0.234375 * (G.sh[4].rgb * n.x * n.y + G.sh[5].rgb * n.y * n.z + G.sh[7].rgb * n.x * n.z)
     + 0.078125 * G.sh[6].rgb * (3.0 * n.z * n.z - 1.0)
     + 0.1171875 * G.sh[8].rgb * (n.x * n.x - n.y * n.y);
  return max(e, vec3f(0.0));
}
@group(0) @binding(1) var<uniform> O: Obj;
@group(0) @binding(2) var familyTex: texture_2d_array<f32>;
@group(0) @binding(3) var linSampler: sampler;
@group(0) @binding(4) var albedoTex: texture_2d<f32>;
@group(0) @binding(5) var shadowTex: texture_depth_2d_array;
@group(0) @binding(6) var shadowSampler: sampler_comparison;
@group(0) @binding(7) var<storage, read> pointLights: array<vec4f>;
@group(0) @binding(8) var<storage, read> tileCounts: array<u32>;
@group(0) @binding(9) var<storage, read> tileIndices: array<u32>;
@group(0) @binding(10) var<storage, read> instances: array<vec4f>;
@group(0) @binding(11) var normalTex: texture_2d<f32>;
@group(0) @binding(12) var familyNR: texture_2d_array<f32>; // Apex 9: normal RGB + roughness A
@group(0) @binding(13) var envTex: texture_2d<f32>; // Apex 10: cielo HDRI equirect

struct VSIn {
  @location(0) position: vec3f,
  @location(1) normal: vec3f,
  @location(2) uv: vec2f,
  @location(3) color: vec3f,
  @builtin(instance_index) instanceIndex: u32,
};
struct VSOut {
  @builtin(position) clip: vec4f,
  @location(0) worldPos: vec3f,
  @location(1) normal: vec3f,
  @location(2) uv: vec2f,
  @location(3) color: vec3f,
  @location(4) viewZ: f32,
};
@vertex fn vsMain(in: VSIn) -> VSOut {
  var out: VSOut;
  var local = in.position;
  var nrm = in.normal;
  var instColor = vec3f(1.0);
  var phase = 0.0;
  if (O.flags2.z > 0.5) {
    let b = in.instanceIndex * 4u;
    let p0 = instances[b]; let q = instances[b + 1u];
    let s = instances[b + 2u]; let c = instances[b + 3u];
    phase = p0.w;
    local = quatRotate(q, local * s.xyz) + p0.xyz;
    nrm = quatRotate(q, nrm / max(s.xyz, vec3f(0.0001)));
    instColor = c.rgb;
  }
  // viento: balanceo proporcional a la altura local y a la fase de instancia
  let windAmt = O.flags2.y * G.fogParams.y;
  if (windAmt > 0.001) {
    let sway = sin(G.camPos.w * 1.7 + phase * 6.2831 + local.x * 0.15 + local.z * 0.11);
    let h = clamp(in.position.y * 0.25, 0.0, 1.5);
    local += G.windDir.xyz * sway * windAmt * h * 0.12;
  }
  let wp = (O.model * vec4f(local, 1.0)).xyz;
  let wn = normalize((O.model * vec4f(nrm, 0.0)).xyz);
  out.clip = G.viewProj * vec4f(wp, 1.0);
  out.worldPos = wp;
  out.normal = wn;
  out.uv = in.uv;
  out.color = in.color * instColor;
  out.viewZ = -(G.view * vec4f(wp, 1.0)).z;
  return out;
}

fn distributionGGX(NdotH: f32, rough: f32) -> f32 {
  let a = rough * rough;
  let a2 = a * a;
  let d = NdotH * NdotH * (a2 - 1.0) + 1.0;
  return a2 / max(3.14159265 * d * d, 1e-6);
}
fn geometrySmith(NdotV: f32, NdotL: f32, rough: f32) -> f32 {
  let k = (rough + 1.0) * (rough + 1.0) / 8.0;
  let gv = NdotV / max(NdotV * (1.0 - k) + k, 1e-6);
  let gl = NdotL / max(NdotL * (1.0 - k) + k, 1e-6);
  return gv * gl;
}
fn fresnelSchlick(cosT: f32, F0: vec3f) -> vec3f {
  return F0 + (vec3f(1.0) - F0) * pow(clamp(1.0 - cosT, 0.0, 1.0), 5.0);
}
// Perturbación por gradiente de altura con diferencias finitas (sin dpdx en
// ramas no uniformes): dpx/dpy/dux/duy se calculan en flujo uniforme.
fn perturbNormal(N: vec3f, dpx: vec3f, dpy: vec3f, dux: vec2f, duy: vec2f, heightGrad: vec2f, strength: f32) -> vec3f {
  let det = dux.x * duy.y - duy.x * dux.y;
  if (abs(det) < 1e-8) { return N; }
  let T = normalize((dpx * duy.y - dpy * dux.y) / det);
  let B = normalize(cross(N, T));
  let dhx = heightGrad.x * dux.x + heightGrad.y * dux.y;
  let dhy = heightGrad.x * duy.x + heightGrad.y * duy.y;
  let grad = (T * dhx + B * dhy) * strength;
  return normalize(N - grad);
}
fn familyHeightGrad(uv: vec2f, layer: i32) -> vec2f {
  let e = 1.0 / 256.0;
  let hx = textureSampleLevel(familyTex, linSampler, uv + vec2f(e, 0.0), layer, 0.0).g
         - textureSampleLevel(familyTex, linSampler, uv - vec2f(e, 0.0), layer, 0.0).g;
  let hy = textureSampleLevel(familyTex, linSampler, uv + vec2f(0.0, e), layer, 0.0).g
         - textureSampleLevel(familyTex, linSampler, uv - vec2f(0.0, e), layer, 0.0).g;
  return vec2f(hx, hy) / (2.0 * e) * 0.02;
}
fn shadowFactor(wp: vec3f, viewZ: f32, NdotL: f32) -> f32 {
  if (G.sunColor.w < 0.5) { return 1.0; }
  var cascade = 3;
  if (viewZ < G.cascadeSplits.x) { cascade = 0; }
  else if (viewZ < G.cascadeSplits.y) { cascade = 1; }
  else if (viewZ < G.cascadeSplits.z) { cascade = 2; }
  var vp = G.lightVP3;
  if (cascade == 0) { vp = G.lightVP0; }
  else if (cascade == 1) { vp = G.lightVP1; }
  else if (cascade == 2) { vp = G.lightVP2; }
  let lp = vp * vec4f(wp, 1.0);
  let ndc = lp.xyz / lp.w;
  let uv = vec2f(ndc.x * 0.5 + 0.5, 0.5 - ndc.y * 0.5);
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0 || ndc.z < 0.0 || ndc.z > 1.0) { return 1.0; }
  let bias = max(0.0018 * (1.0 - NdotL), 0.0004) * (1.0 + f32(cascade) * 0.7);
  let texel = 1.0 / 2048.0;
  var sum = 0.0;
  for (var y = -1; y <= 1; y++) {
    for (var x = -1; x <= 1; x++) {
      sum += textureSampleCompareLevel(shadowTex, shadowSampler, uv + vec2f(f32(x), f32(y)) * texel, cascade, ndc.z - bias);
    }
  }
  return sum / 9.0;
}
fn skyApprox(dir: vec3f) -> vec3f {
  let t = clamp(dir.y * 2.2, 0.0, 1.0);
  let horizon = G.fog.rgb * 0.95;
  let zenith = G.sky.rgb * 1.2;
  var col = mix(horizon, zenith, pow(t, 0.60));
  let sunAmt = pow(max(dot(dir, -G.sunDir.xyz), 0.0), 220.0);
  col += G.sunColor.rgb * sunAmt * 1.2;
  if (G.env.y > 0.001) {
    // Reflejo del HDRI real, desenfocado por mip según uso (nivel 2).
    let envCol = textureSampleLevel(envTex, linSampler, envUV(dir, G.env.x), 2.0).rgb;
    col = mix(col, envCol * G.env.y * 1.6, 0.85);
  }
  return col;
}

struct LightResult { diffuse: vec3f, specular: vec3f };
fn evalLight(N: vec3f, V: vec3f, L: vec3f, radiance: vec3f, albedo: vec3f, metallic: f32, rough: f32, F0: vec3f, clearcoat: f32, ccRough: f32, sheen: f32, sheenCol: vec3f, subsurface: f32) -> LightResult {
  var r: LightResult;
  let H = normalize(V + L);
  let NdotL = max(dot(N, L), 0.0);
  let NdotV = max(dot(N, V), 0.001);
  let NdotH = max(dot(N, H), 0.0);
  let VdotH = max(dot(V, H), 0.0);
  let D = distributionGGX(NdotH, rough);
  let Gg = geometrySmith(NdotV, NdotL, rough);
  let F = fresnelSchlick(VdotH, F0);
  var spec = (D * Gg * F) / max(4.0 * NdotV * NdotL, 0.001);
  // clearcoat: segundo lóbulo GGX con F0=0.04
  if (clearcoat > 0.001) {
    let Dc = distributionGGX(NdotH, ccRough);
    let Gc = geometrySmith(NdotV, NdotL, ccRough);
    let Fc = fresnelSchlick(VdotH, vec3f(0.04));
    spec += clearcoat * (Dc * Gc * Fc) / max(4.0 * NdotV * NdotL, 0.001);
  }
  let kd = (vec3f(1.0) - F) * (1.0 - metallic);
  // subsurface: wrap difuso
  let wrap = subsurface * 0.6;
  let diffWrap = clamp((dot(N, L) + wrap) / (1.0 + wrap), 0.0, 1.0);
  var diff = kd * albedo / 3.14159265 * mix(NdotL, diffWrap, subsurface);
  // sheen: retrorreflexión suave en bordes rasantes
  if (sheen > 0.001) {
    let sheenAmt = pow(1.0 - NdotV, 3.0) * pow(1.0 - NdotL, 2.0) * sheen;
    diff += sheenCol * sheenAmt * 0.6;
  }
  r.diffuse = diff * radiance;
  r.specular = spec * radiance * NdotL;
  return r;
}

@fragment fn fsMain(in: VSOut, @builtin(front_facing) frontFacing: bool) -> @location(0) vec4f {
  let time = G.camPos.w;
  let dpx = dpdx(in.worldPos); let dpy = dpdy(in.worldPos);
  let duvX = dpdx(in.uv); let duvY = dpdy(in.uv);
  var albedo = O.albedo.rgb;
  if (O.flags2.x > 0.5) { albedo *= in.color; }
  var metallic = O.pbr.x;
  var roughness = clamp(O.pbr.y, 0.03, 1.0);
  let ao = O.pbr.z;
  var N = normalize(in.normal);
  if (!frontFacing) { N = -N; }
  let V = normalize(G.camPos.xyz - in.worldPos);
  let shaderType = O.flags.x;
  var alpha = O.albedo.a;

  if (shaderType > 1.5) {
    // ---- terreno: splat por altura/pendiente/humedad ----
    let slope = clamp(1.0 - N.y, 0.0, 1.0);
    let hN = clamp((in.worldPos.y - G.fogParams.x) / 14.0, 0.0, 1.0);
    let moisture = fbm(in.worldPos.xz * 0.02 + 3.7);
    var sand = 1.0 - smoothstep(-0.03, 0.025, hN);
    var rock = smoothstep(0.30, 0.60, slope * 1.6);
    var snow = smoothstep(0.68, 0.92, hN) * (1.0 - smoothstep(0.25, 0.55, slope * 1.6));
    var grass = clamp(1.0 - sand - rock - snow, 0.0, 1.0);
    let sum = max(grass + rock + sand + snow, 1e-4);
    grass /= sum; rock /= sum; sand /= sum; snow /= sum;
    // Apex 9: splat con texturas PBR reales (hierba 1, roca 4, arena 7, suelo 0)
    let uvw = in.worldPos.xz * 0.055 * O.flags.z;
    let gx = dpx.xz * 0.055 * O.flags.z; let gy = dpy.xz * 0.055 * O.flags.z;
    let gTex = textureSampleGrad(familyTex, linSampler, uvw, 1, gx, gy).rgb;
    let rTex = textureSampleGrad(familyTex, linSampler, uvw * 0.7, 4, gx * 0.7, gy * 0.7).rgb;
    let aTex = textureSampleGrad(familyTex, linSampler, uvw * 1.6, 7, gx * 1.6, gy * 1.6).rgb;
    let sTex = textureSampleGrad(familyTex, linSampler, uvw * 1.4, 0, gx * 1.4, gy * 1.4).rgb;
    // macro-variación para romper la repetición del tile
    let macroVar = 0.82 + fbm(in.worldPos.xz * 0.008) * 0.42;
    var grassCol = gTex * mix(vec3f(0.82, 1.18, 0.58), vec3f(0.58, 1.05, 0.5), moisture);
    let soilMix = smoothstep(0.55, 0.85, moisture) * 0.55;
    grassCol = mix(grassCol, sTex * vec3f(1.05, 0.92, 0.78), soilMix);
    let rockCol = rTex * vec3f(1.06, 1.02, 0.98);
    let sandCol = aTex * vec3f(1.08, 1.02, 0.92);
    let snowCol = vec3f(0.92, 0.95, 1.0) * (0.8 + sTex.g * 0.3);
    albedo = (grassCol * grass + rockCol * rock + sandCol * sand + snowCol * snow) * macroVar;
    albedo *= in.color;
    let gNR = textureSampleGrad(familyNR, linSampler, uvw, 1, gx, gy);
    let rNR = textureSampleGrad(familyNR, linSampler, uvw * 0.7, 4, gx * 0.7, gy * 0.7);
    roughness = clamp(mix(gNR.a, rNR.a, rock) - snow * 0.35, 0.35, 1.0);
    metallic = 0.0;
    let tnT = normalize(mix(gNR.rgb, rNR.rgb, rock) * 2.0 - 1.0);
    N = perturbNormal(N, dpx, dpy, gx, gy, vec2f(tnT.x, tnT.y) * (0.35 + rock * 0.45), 0.55 * O.flags.w);
  } else if (shaderType > 0.5) {
    // ---- agua: normales animadas, fresnel, reflejo analítico de cielo/sol ----
    let uvw = in.worldPos.xz * 0.045 * O.flags.z;
    let w1 = textureSampleGrad(familyTex, linSampler, uvw + vec2f(time * 0.018, time * 0.011), 6, dpx.xz * 0.045 * O.flags.z, dpy.xz * 0.045 * O.flags.z).rgb;
    let w2 = textureSampleGrad(familyTex, linSampler, uvw * 2.3 - vec2f(time * 0.013, time * 0.02), 6, dpx.xz * 0.1035 * O.flags.z, dpy.xz * 0.1035 * O.flags.z).rgb;
    let waveH = w1.g * 0.6 + w2.g * 0.4 + sin(in.worldPos.x * 0.35 + time * 1.3) * 0.03 + cos(in.worldPos.z * 0.3 + time * 1.1) * 0.03;
    N = perturbNormal(vec3f(0.0, 1.0, 0.0), dpx, dpy, dpx.xz * 0.045 * O.flags.z, dpy.xz * 0.045 * O.flags.z,
      familyHeightGrad(uvw + vec2f(time * 0.018, time * 0.011), 6) * 1.6 + vec2f(cos(in.worldPos.x * 0.35 + time * 1.3) * 0.02, -sin(in.worldPos.z * 0.3 + time * 1.1) * 0.02),
      1.4 * O.flags.w);
    let fres = pow(1.0 - max(dot(N, V), 0.0), 5.0);
    let reflectDir = reflect(-V, N);
    let skyRef = skyApprox(reflectDir);
    let deep = O.albedo.rgb;
    var col = mix(deep, skyRef, clamp(0.10 + fres * 0.62, 0.0, 1.0));
    // espuma por ruido (aproximación; sin profundidad de escena en este pase)
    let foamN = fbm(in.worldPos.xz * 0.35 + vec2f(time * 0.25, -time * 0.18));
    let foam = smoothstep(0.72, 0.92, foamN) * 0.18;
    col = mix(col, vec3f(0.9, 0.95, 0.97), foam);
    // brillo especular del sol
    let L = -G.sunDir.xyz;
    let H = normalize(V + L);
    col += G.sunColor.rgb * pow(max(dot(N, H), 0.0), 240.0) * G.sunDir.w * 2.2;
    alpha = clamp(O.albedo.a + fres * 0.25, 0.0, 1.0);
    return vec4f(applyFog(col, in.worldPos), alpha);
  } else {
    // ---- PBR estándar ----
    let mapCol = textureSampleGrad(albedoTex, linSampler, in.uv, duvX, duvY);
    if (O.extra.x > 0.001 && O.flags.y < 0.0 && mapCol.a < O.extra.x) { discard; }
    albedo *= mapCol.rgb;
    let nTex = textureSampleGrad(normalTex, linSampler, in.uv, duvX, duvY).rgb;
    if (O.flags.y >= 0.0) {
      // Apex 9: albedo/normal/roughness reales de la familia PBR
      let fam = textureSampleGrad(familyTex, linSampler, in.uv * O.flags.z, i32(O.flags.y), duvX * O.flags.z, duvY * O.flags.z);
      let nr = textureSampleGrad(familyNR, linSampler, in.uv * O.flags.z, i32(O.flags.y), duvX * O.flags.z, duvY * O.flags.z);
      // Apex 10: alpha-test de tarjetas de follaje (recorte real, sin blend)
      if (O.extra.x > 0.001 && fam.a < O.extra.x) { discard; }
      albedo *= fam.rgb * 1.35;
      roughness = clamp(mix(roughness, nr.a, 0.7), 0.03, 1.0);
      let tn = normalize(nr.rgb * 2.0 - 1.0);
      N = perturbNormal(N, dpx, dpy, duvX * O.flags.z, duvY * O.flags.z, vec2f(tn.x, tn.y) * 0.4, 0.6 * O.flags.w);
    }
    if (nTex.b > 0.01 && length(nTex - vec3f(0.5, 0.5, 1.0)) > 0.01) {
      let tn = normalize(nTex * 2.0 - 1.0);
      N = perturbNormal(N, dpx, dpy, duvX, duvY, vec2f(tn.x, tn.y) * 0.35, O.flags.w * 0.8);
    }
  }

  let F0 = mix(vec3f(0.04), albedo, metallic);
  let clearcoat = O.pbr.w;
  let ccRough = clamp(O.pbr2.x, 0.03, 1.0);
  let sheen = O.pbr2.y;
  let subsurface = O.pbr2.z;

  // sol con CSM
  let Lsun = -G.sunDir.xyz;
  let shadow = shadowFactor(in.worldPos, in.viewZ, max(dot(N, Lsun), 0.0));
  let sunRad = G.sunColor.rgb * G.sunDir.w * shadow;
  var lit = evalLight(N, V, Lsun, sunRad, albedo, metallic, roughness, F0, clearcoat, ccRough, sheen, O.sheenColor.rgb, subsurface);
  var color = lit.diffuse + lit.specular;

  // ambiente: IBL difuso SH del HDRI real + hemisférico de respaldo
  let hemi = mix(G.ambient.rgb * 0.45, G.ambient.rgb * 1.25, N.y * 0.5 + 0.5);
  var ambientCol = hemi * G.ambient.w;
  if (G.env.z > 0.001) {
    ambientCol = mix(ambientCol, shIrradiance(N) * G.env.z, 0.55);
  }
  color += albedo * ambientCol * ao * (1.0 - metallic * 0.7);
  let envF = fresnelSchlick(max(dot(N, V), 0.0), F0);
  var envSpec = skyApprox(reflect(-V, N));
  if (G.env.w > 0.001) {
    // IBL especular: HDRI prefiltrado por mip según rugosidad.
    let lod = roughness * 6.0;
    envSpec = textureSampleLevel(envTex, linSampler, envUV(reflect(-V, N), G.env.x), lod).rgb * G.env.w * 1.6;
  }
  color += envSpec * envF * pow(1.0 - roughness, 2.0) * ao * 0.55;
  // Apex 10: translucidez de hoja a contraluz (sol tras la tarjeta)
  if (O.extra.y > 0.001) {
    let back = pow(max(dot(V, -Lsun), 0.0), 3.0) * O.extra.y;
    color += albedo * G.sunColor.rgb * back * shadow * 0.9;
  }

  // luces puntuales por tile (compute culling)
  let tileX = u32(in.clip.x) / 16u;
  let tileY = u32(in.clip.y) / 16u;
  let tileIdx = tileY * u32(G.misc.y) + tileX;
  let lightCount = tileCounts[tileIdx];
  for (var i = 0u; i < lightCount; i++) {
    let li = tileIndices[tileIdx * 64u + i];
    let lp = pointLights[li * 2u];
    let lc = pointLights[li * 2u + 1u];
    let toL = lp.xyz - in.worldPos;
    let dist = length(toL);
    if (dist > lp.w) { continue; }
    let atten = pow(clamp(1.0 - dist / lp.w, 0.0, 1.0), 2.0) / max(dist * dist, 0.05);
    let rad = lc.rgb * lc.w * atten;
    let res = evalLight(N, V, toL / max(dist, 1e-4), rad, albedo, metallic, roughness, F0, clearcoat, ccRough, sheen, O.sheenColor.rgb, subsurface);
    color += res.diffuse + res.specular;
  }

  color += O.emissive.rgb * O.emissive.w;
  // transmisión aproximada: tinte translúcido hacia el sol (no es refracción real)
  if (O.pbr2.w > 0.001) {
    let through = pow(max(dot(V, -Lsun), 0.0), 3.0) * O.pbr2.w;
    color += albedo * G.sunColor.rgb * through * 0.8;
    alpha = clamp(alpha * (1.0 - O.pbr2.w * 0.55), 0.05, 1.0);
  }
  return vec4f(applyFog(color, in.worldPos), alpha);
}
fn applyFog(color: vec3f, wp: vec3f) -> vec3f {
  let dist = length(G.camPos.xyz - wp);
  let density = G.fog.w;
  var fogFactor = 1.0 - exp(-density * density * dist * dist * 90.0);
  // niebla por altura: más densa cerca del suelo
  let heightFog = exp(-max(wp.y, 0.0) * 0.06) * clamp(dist * 0.0022, 0.0, 0.34) * step(0.0001, density);
  // Techo 0.88: ni la silueta más lejana se convierte en niebla plana.
  fogFactor = clamp(max(fogFactor, heightFog * min(density * 140.0, 1.0)), 0.0, 0.88);
  return mix(color, G.fog.rgb, fogFactor);
}
`;

export const DEPTH_WGSL = GLOBAL_WGSL + /* wgsl */`
@group(0) @binding(0) var<uniform> G: Global;
@group(0) @binding(1) var<uniform> O: Obj;
@group(0) @binding(2) var familyTex: texture_2d_array<f32>;
@group(0) @binding(3) var linSampler: sampler;
@group(0) @binding(10) var<storage, read> instances: array<vec4f>;
struct VSIn {
  @location(0) position: vec3f,
  @location(2) uv: vec2f,
  @builtin(instance_index) instanceIndex: u32,
};
struct DepthOut { @builtin(position) clip: vec4f, @location(0) uv: vec2f };
fn transformLocal(in: VSIn) -> vec3f {
  var local = in.position;
  if (O.flags2.z > 0.5) {
    let b = in.instanceIndex * 4u;
    let p0 = instances[b]; let q = instances[b + 1u]; let s = instances[b + 2u];
    local = quatRotate(q, local * s.xyz) + p0.xyz;
  }
  let windAmt = O.flags2.y * G.fogParams.y;
  if (windAmt > 0.001) {
    var phase = 0.0;
    if (O.flags2.z > 0.5) { phase = instances[in.instanceIndex * 4u].w; }
    let sway = sin(G.camPos.w * 1.7 + phase * 6.2831 + local.x * 0.15 + local.z * 0.11);
    let h = clamp(in.position.y * 0.25, 0.0, 1.5);
    local += G.windDir.xyz * sway * windAmt * h * 0.12;
  }
  return (O.model * vec4f(local, 1.0)).xyz;
}
@vertex fn vsDepth(in: VSIn) -> @builtin(position) vec4f {
  return G.viewProj * vec4f(transformLocal(in), 1.0);
}
@fragment fn fsDepth() {}
`;

export const SHADOW_WGSL = GLOBAL_WGSL + /* wgsl */`
struct Cascade { vp: mat4x4f, misc: vec4f };
@group(0) @binding(0) var<uniform> C: Cascade;
@group(0) @binding(1) var<uniform> O: Obj;
@group(0) @binding(10) var<storage, read> instances: array<vec4f>;
struct VSIn {
  @location(0) position: vec3f,
  @builtin(instance_index) instanceIndex: u32,
};
@vertex fn vsShadow(in: VSIn) -> @builtin(position) vec4f {
  var local = in.position;
  if (O.flags2.z > 0.5) {
    let b = in.instanceIndex * 4u;
    let p0 = instances[b]; let q = instances[b + 1u]; let s = instances[b + 2u];
    local = quatRotate(q, local * s.xyz) + p0.xyz;
  }
  let wp = (O.model * vec4f(local, 1.0)).xyz;
  return C.vp * vec4f(wp, 1.0);
}
@fragment fn fsShadow() {}
`;
