// Backend WebGL2 de respaldo real: forward PBR, sombra PCF, cielo, terreno/agua,
// instancing (ambos layouts), HDR si EXT_color_buffer_float, bloom simple y FXAA.
import { collectScene, computeCascades, familyIndex, prepareScene, proceduralFamilyData, proceduralFamilyNormalRough, loadFamilyPBR, REAL_TEXTURE_FAMILIES, shaderType, weatherParams, SharedState, RendererOptions, DrawItem } from './common.js';
import { TEXTURE_FAMILIES } from './core.js';
import { convertInstancesToCanonical, mat4Invert, mat4Multiply, ResolutionGovernor } from './pure.js';
import type { ParticleDrawData } from './particles.js';

const MAX_LIGHTS_GL = 32;

// Tonemapping idéntico al de WebGPU (shaders2.ts): antes WebGL2 usaba solo
// ACES y WebGPU AgX+grade, y la misma escena se veía lavada en un backend
// y rica en el otro. mode: 0 = AgX, 1 = ACES.
const GLSL_TONEMAP = `
vec3 acesCurve(vec3 x) { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), vec3(0.0), vec3(1.0)); }
vec3 agxCurve(vec3 x) {
  mat3 m1 = mat3(
    0.842479062253094, 0.0423282422610123, 0.0423756549057051,
    0.0784335999999992, 0.878468636469772, 0.0784336,
    0.0792237451477643, 0.0791661274605434, 0.879142973793104);
  mat3 m2 = mat3(
    1.19687900512017, -0.0528968517574562, -0.0529716355144438,
    -0.0980208811401368, 1.15190312990417, -0.0980434501171241,
    -0.0990297440797205, -0.0989611768448433, 1.15107367264116);
  vec3 c = m1 * max(x, vec3(0.0));
  float minEv = -12.47393; float maxEv = 4.026069;
  c = clamp(log2(max(c, vec3(1e-10))), vec3(minEv), vec3(maxEv));
  c = (c - minEv) / (maxEv - minEv);
  vec3 c2 = c * c; vec3 c4 = c2 * c2;
  c = 15.5 * c4 * c2 - 40.14 * c4 * c + 31.96 * c4 - 6.868 * c2 * c + 0.4298 * c2 + 0.1191 * c - 0.00232;
  return clamp(m2 * c, vec3(0.0), vec3(1.0));
}
vec3 tonemapCurve(vec3 x, float mode) { return mode < 0.5 ? agxCurve(x) : acesCurve(x); }
`;

const MESH_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec2 uv;
layout(location=3) in vec3 color;
layout(location=4) in vec4 instPosPhase;
layout(location=5) in vec4 instQuat;
layout(location=6) in vec4 instScale;
layout(location=7) in vec4 instColor;
uniform mat4 uViewProj;
uniform mat4 uModel;
uniform mat4 uLightVP;
uniform float uTime;
uniform float uWindStrength;
uniform vec3 uWindDir;
uniform float uInstanced;
uniform float uMaterialWind;
out vec3 vWorldPos;
out vec3 vNormal;
out vec2 vUv;
out vec3 vColor;
out vec4 vLightClip;
out float vViewZ;
uniform mat4 uView;
vec3 quatRotate(vec4 q, vec3 v) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
void main() {
  vec3 local = position;
  vec3 nrm = normal;
  vec3 instCol = vec3(1.0);
  float phase = 0.0;
  if (uInstanced > 0.5) {
    phase = instPosPhase.w;
    local = quatRotate(instQuat, local * instScale.xyz) + instPosPhase.xyz;
    nrm = quatRotate(instQuat, nrm / max(instScale.xyz, vec3(0.0001)));
    instCol = instColor.rgb;
  }
  float windAmt = uMaterialWind * uWindStrength;
  if (windAmt > 0.001) {
    float sway = sin(uTime * 1.7 + phase * 6.2831 + local.x * 0.15 + local.z * 0.11);
    float h = clamp(position.y * 0.25, 0.0, 1.5);
    local += uWindDir * sway * windAmt * h * 0.12;
  }
  vec4 wp = uModel * vec4(local, 1.0);
  vWorldPos = wp.xyz;
  vNormal = normalize(mat3(uModel) * nrm);
  vUv = uv;
  vColor = color * instCol;
  vLightClip = uLightVP * wp;
  vViewZ = -(uView * wp).z;
  gl_Position = uViewProj * wp;
}`;

const MESH_FS = `#version 300 es
precision highp float;
precision highp sampler2DArray;
precision highp sampler2DShadow;
in vec3 vWorldPos;
in vec3 vNormal;
in vec2 vUv;
in vec3 vColor;
in vec4 vLightClip;
in float vViewZ;
out vec4 fragColor;
uniform vec3 uCamPos;
uniform float uTime;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform float uSunIntensity;
uniform vec3 uAmbient;
uniform float uAmbientIntensity;
uniform vec3 uFogColor;
uniform float uFogDensity;
uniform vec3 uSkyColor;
uniform float uWaterLevel;
uniform vec4 uAlbedo;
uniform vec4 uPbr;
uniform vec4 uPbr2;
uniform vec4 uEmissive;
uniform vec3 uSheenColor;
uniform vec4 uFlags;
uniform vec4 uFlags2;
uniform sampler2DArray uFamilyTex;
uniform sampler2DArray uFamilyNR;
uniform sampler2D uAlbedoTex;
uniform sampler2D uNormalTex;
uniform sampler2DShadow uShadowTex;
uniform float uShadowEnabled;
uniform vec4 uLightPos[${MAX_LIGHTS_GL}];
uniform vec4 uLightColor[${MAX_LIGHTS_GL}];
uniform int uLightCount;
uniform float uTonemapInShader;
uniform float uTonemapMode;
uniform float uExposure;
uniform sampler2D uEnvTex;
uniform vec4 uEnvParams; // rotación, fuerza cielo, IBL difuso, IBL especular
uniform vec3 uSh[9];
uniform vec2 uExtra; // alphaTest, translucidez hoja
${GLSL_TONEMAP}
vec2 envUV(vec3 dir, float rot) {
  float c = cos(rot); float sn = sin(rot);
  vec3 d = vec3(c * dir.x - sn * dir.z, dir.y, sn * dir.x + c * dir.z);
  return vec2(atan(d.x, d.z) / 6.2831853 + 0.5, acos(clamp(d.y, -1.0, 1.0)) / 3.14159265);
}
vec3 shIrradiance(vec3 n) {
  vec3 e = 0.25 * uSh[0];
  e += 0.5 * (uSh[1] * n.y + uSh[2] * n.x + uSh[3] * n.z);
  e += 0.234375 * (uSh[4] * n.x * n.y + uSh[5] * n.y * n.z + uSh[7] * n.x * n.z)
     + 0.078125 * uSh[6] * (3.0 * n.z * n.z - 1.0)
     + 0.1171875 * uSh[8] * (n.x * n.x - n.y * n.y);
  return max(e, vec3(0.0));
}
float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float noise2(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1,0)), u.x), mix(hash12(i + vec2(0,1)), hash12(i + vec2(1,1)), u.x), u.y);
}
float fbm(vec2 p) { float v = 0.0; float a = 0.5; for (int i = 0; i < 5; i++) { v += a * noise2(p); p = p * 2.03 + vec2(17.3, 9.1); a *= 0.5; } return v; }
vec3 applyFog(vec3 color, vec3 wp) {
  float dist = length(uCamPos - wp);
  float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist * 90.0);
  float heightFog = exp(-max(wp.y, 0.0) * 0.06) * clamp(dist * 0.0022, 0.0, 0.34) * step(0.0001, uFogDensity);
  fogFactor = clamp(max(fogFactor, heightFog * min(uFogDensity * 140.0, 1.0)), 0.0, 0.88);
  return mix(color, uFogColor, fogFactor);
}
vec3 perturbNormal(vec3 N, vec3 wp, vec2 uv, float height, float strength) {
  vec3 dpx = dFdx(wp); vec3 dpy = dFdy(wp);
  vec2 dux = dFdx(uv); vec2 duy = dFdy(uv);
  float det = dux.x * duy.y - duy.x * dux.y;
  if (abs(det) < 1e-8) return N;
  vec3 T = normalize((dpx * duy.y - dpy * dux.y) / det);
  vec3 B = normalize(cross(N, T));
  return normalize(N - (T * dFdx(height) + B * dFdy(height)) * strength);
}
float shadowFactor(float NdotL) {
  if (uShadowEnabled < 0.5) return 1.0;
  vec3 ndc = vLightClip.xyz / vLightClip.w;
  vec2 uv = ndc.xy * 0.5 + 0.5;
  float depth = ndc.z * 0.5 + 0.5;
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0 || depth < 0.0 || depth > 1.0) return 1.0;
  float bias = max(0.0018 * (1.0 - NdotL), 0.0004);
  float texel = 1.0 / 2048.0;
  float sum = 0.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    sum += texture(uShadowTex, vec3(uv + vec2(float(x), float(y)) * texel, depth - bias));
  }
  return sum / 9.0;
}
float distributionGGX(float NdotH, float rough) {
  float a = rough * rough; float a2 = a * a;
  float d = NdotH * NdotH * (a2 - 1.0) + 1.0;
  return a2 / max(3.14159265 * d * d, 1e-6);
}
float geometrySmith(float NdotV, float NdotL, float rough) {
  float k = (rough + 1.0) * (rough + 1.0) / 8.0;
  return (NdotV / max(NdotV * (1.0 - k) + k, 1e-6)) * (NdotL / max(NdotL * (1.0 - k) + k, 1e-6));
}
vec3 fresnelSchlick(float cosT, vec3 F0) { return F0 + (vec3(1.0) - F0) * pow(clamp(1.0 - cosT, 0.0, 1.0), 5.0); }
vec3 skyApprox(vec3 dir) {
  float t = clamp(dir.y * 2.2, 0.0, 1.0);
  vec3 col = mix(uFogColor * 0.95, uSkyColor * 1.2, pow(t, 0.60));
  col += uSunColor * pow(max(dot(dir, -uSunDir), 0.0), 220.0) * 1.2;
  if (uEnvParams.y > 0.001) {
    vec3 envCol = textureLod(uEnvTex, envUV(dir, uEnvParams.x), 2.0).rgb;
    col = mix(col, envCol * uEnvParams.y * 1.6, 0.85);
  }
  return col;
}
vec3 evalLight(vec3 N, vec3 V, vec3 L, vec3 radiance, vec3 albedo, float metallic, float rough, vec3 F0) {
  vec3 H = normalize(V + L);
  float NdotL = max(dot(N, L), 0.0);
  float NdotV = max(dot(N, V), 0.001);
  float NdotH = max(dot(N, H), 0.0);
  float VdotH = max(dot(V, H), 0.0);
  float D = distributionGGX(NdotH, rough);
  float Gg = geometrySmith(NdotV, NdotL, rough);
  vec3 F = fresnelSchlick(VdotH, F0);
  vec3 spec = (D * Gg * F) / max(4.0 * NdotV * NdotL, 0.001);
  float clearcoat = uPbr.w;
  if (clearcoat > 0.001) {
    float ccRough = clamp(uPbr2.x, 0.03, 1.0);
    spec += clearcoat * (distributionGGX(NdotH, ccRough) * geometrySmith(NdotV, NdotL, ccRough) * fresnelSchlick(VdotH, vec3(0.04))) / max(4.0 * NdotV * NdotL, 0.001);
  }
  vec3 kd = (vec3(1.0) - F) * (1.0 - metallic);
  float wrap = uPbr2.z * 0.6;
  float diffWrap = clamp((dot(N, L) + wrap) / (1.0 + wrap), 0.0, 1.0);
  vec3 diff = kd * albedo / 3.14159265 * mix(NdotL, diffWrap, uPbr2.z);
  if (uPbr2.y > 0.001) diff += uSheenColor * pow(1.0 - NdotV, 3.0) * pow(1.0 - NdotL, 2.0) * uPbr2.y * 0.6;
  return (diff + spec * NdotL) * radiance;
}
void main() {
  vec3 albedo = uAlbedo.rgb;
  if (uFlags2.x > 0.5) albedo *= vColor;
  float metallic = uPbr.x;
  float roughness = clamp(uPbr.y, 0.03, 1.0);
  float ao = uPbr.z;
  vec3 N = normalize(vNormal);
  if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(uCamPos - vWorldPos);
  float alpha = uAlbedo.a;
  float shaderType = uFlags.x;
  if (shaderType > 1.5) {
    float slope = clamp(1.0 - N.y, 0.0, 1.0);
    float hN = clamp((vWorldPos.y - uWaterLevel) / 14.0, 0.0, 1.0);
    float moisture = fbm(vWorldPos.xz * 0.02 + 3.7);
    float sand = 1.0 - smoothstep(-0.03, 0.025, hN);
    float rock = smoothstep(0.30, 0.60, slope * 1.6);
    float snow = smoothstep(0.68, 0.92, hN) * (1.0 - smoothstep(0.25, 0.55, slope * 1.6));
    float grass = clamp(1.0 - sand - rock - snow, 0.0, 1.0);
    float sum = max(grass + rock + sand + snow, 1e-4);
    grass /= sum; rock /= sum; sand /= sum; snow /= sum;
    // Apex 9: splat con texturas PBR reales (hierba 1, roca 4, arena 7, suelo 0)
    vec2 uvw = vWorldPos.xz * 0.055 * uFlags.z;
    vec3 gTex = texture(uFamilyTex, vec3(uvw, 1.0)).rgb;
    vec3 rTex = texture(uFamilyTex, vec3(uvw * 0.7, 4.0)).rgb;
    vec3 aTex = texture(uFamilyTex, vec3(uvw * 1.6, 7.0)).rgb;
    vec3 sTex = texture(uFamilyTex, vec3(uvw * 1.4, 0.0)).rgb;
    float macro = 0.82 + fbm(vWorldPos.xz * 0.008) * 0.42;
    vec3 grassCol = gTex * mix(vec3(0.82,1.18,0.58), vec3(0.58,1.05,0.5), moisture);
    grassCol = mix(grassCol, sTex * vec3(1.05,0.92,0.78), smoothstep(0.55, 0.85, moisture) * 0.55);
    albedo = (grassCol * grass + rTex * vec3(1.06,1.02,0.98) * rock
      + aTex * vec3(1.08,1.02,0.92) * sand
      + vec3(0.92,0.95,1.0) * (0.8 + sTex.g * 0.3) * snow) * macro;
    albedo *= vColor;
    vec4 gNR = texture(uFamilyNR, vec3(uvw, 1.0));
    vec4 rNR = texture(uFamilyNR, vec3(uvw * 0.7, 4.0));
    roughness = clamp(mix(gNR.a, rNR.a, rock) - snow * 0.35, 0.35, 1.0);
    metallic = 0.0;
    vec3 tnT = normalize(mix(gNR.rgb, rNR.rgb, rock) * 2.0 - 1.0);
    N = perturbNormal(N, vWorldPos, uvw, (tnT.x + tnT.y) * (0.2 + rock * 0.3), 0.55 * uFlags.w);
  } else if (shaderType > 0.5) {
    vec2 uvw = vWorldPos.xz * 0.045 * uFlags.z;
    vec3 w1 = texture(uFamilyTex, vec3(uvw + vec2(uTime * 0.018, uTime * 0.011), 6.0)).rgb;
    vec3 w2 = texture(uFamilyTex, vec3(uvw * 2.3 - vec2(uTime * 0.013, uTime * 0.02), 6.0)).rgb;
    float waveH = w1.g * 0.6 + w2.g * 0.4 + sin(vWorldPos.x * 0.35 + uTime * 1.3) * 0.03 + cos(vWorldPos.z * 0.3 + uTime * 1.1) * 0.03;
    N = perturbNormal(vec3(0,1,0), vWorldPos, uvw, waveH, 0.55 * uFlags.w);
    float fres = pow(1.0 - max(dot(N, V), 0.0), 5.0);
    vec3 col = mix(uAlbedo.rgb, skyApprox(reflect(-V, N)), clamp(0.10 + fres * 0.62, 0.0, 1.0));
    float foam = smoothstep(0.72, 0.92, fbm(vWorldPos.xz * 0.35 + vec2(uTime * 0.25, -uTime * 0.18))) * 0.10;
    col = mix(col, vec3(0.9, 0.95, 0.97), foam);
    vec3 H = normalize(V - uSunDir);
    col += uSunColor * pow(max(dot(N, H), 0.0), 240.0) * uSunIntensity * 2.2;
    alpha = clamp(uAlbedo.a + fres * 0.25, 0.0, 1.0);
    col = applyFog(col, vWorldPos);
    if (uTonemapInShader > 0.5) col = tonemapCurve(col * uExposure, uTonemapMode);
    fragColor = vec4(col, alpha);
    return;
  } else {
    vec4 mapCol = texture(uAlbedoTex, vUv);
    if (uExtra.x > 0.001 && uFlags.y < 0.0 && mapCol.a < uExtra.x) discard;
    albedo *= mapCol.rgb;
    if (uFlags.y >= 0.0) {
      // Apex 9/10: albedo/normal/roughness reales; alpha-test de tarjetas
      vec4 fam4 = texture(uFamilyTex, vec3(vUv * uFlags.z, uFlags.y));
      if (uExtra.x > 0.001 && fam4.a < uExtra.x) discard;
      vec3 fam = fam4.rgb;
      vec4 nr = texture(uFamilyNR, vec3(vUv * uFlags.z, uFlags.y));
      albedo *= fam * 1.35;
      roughness = clamp(mix(roughness, nr.a, 0.7), 0.03, 1.0);
      vec3 tn = normalize(nr.rgb * 2.0 - 1.0);
      N = perturbNormal(N, vWorldPos, vUv * uFlags.z, (tn.x + tn.y) * 0.25, 0.6 * uFlags.w);
    }
  }
  vec3 F0 = mix(vec3(0.04), albedo, metallic);
  vec3 Lsun = -uSunDir;
  float shadow = shadowFactor(max(dot(N, Lsun), 0.0));
  vec3 color = evalLight(N, V, Lsun, uSunColor * uSunIntensity * shadow, albedo, metallic, roughness, F0);
  vec3 hemi = mix(uAmbient * 0.45, uAmbient * 1.25, N.y * 0.5 + 0.5);
  vec3 ambientCol = hemi * uAmbientIntensity;
  if (uEnvParams.z > 0.001) ambientCol = mix(ambientCol, shIrradiance(N) * uEnvParams.z, 0.55);
  color += albedo * ambientCol * ao * (1.0 - metallic * 0.7);
  vec3 envF = fresnelSchlick(max(dot(N, V), 0.0), F0);
  vec3 envSpec = skyApprox(reflect(-V, N));
  if (uEnvParams.w > 0.001)
    envSpec = textureLod(uEnvTex, envUV(reflect(-V, N), uEnvParams.x), roughness * 6.0).rgb * uEnvParams.w * 1.6;
  color += envSpec * envF * pow(1.0 - roughness, 2.0) * ao * 0.55;
  if (uExtra.y > 0.001) {
    float back = pow(max(dot(V, -Lsun), 0.0), 3.0) * uExtra.y;
    color += albedo * uSunColor * back * shadowFactor(max(dot(N, Lsun), 0.0)) * 0.9;
  }
  for (int i = 0; i < ${MAX_LIGHTS_GL}; i++) {
    if (i >= uLightCount) break;
    vec3 toL = uLightPos[i].xyz - vWorldPos;
    float dist = length(toL);
    if (dist > uLightPos[i].w) continue;
    float atten = pow(clamp(1.0 - dist / uLightPos[i].w, 0.0, 1.0), 2.0) / max(dist * dist, 0.05);
    color += evalLight(N, V, toL / max(dist, 1e-4), uLightColor[i].rgb * uLightColor[i].w * atten, albedo, metallic, roughness, F0);
  }
  color += uEmissive.rgb * uEmissive.w;
  if (uPbr2.w > 0.001) {
    color += albedo * uSunColor * pow(max(dot(V, uSunDir), 0.0), 3.0) * uPbr2.w * 0.8;
    alpha = clamp(alpha * (1.0 - uPbr2.w * 0.55), 0.05, 1.0);
  }
  color = applyFog(color, vWorldPos);
  if (uTonemapInShader > 0.5) color = tonemapCurve(color * uExposure, uTonemapMode);
  fragColor = vec4(color, alpha);
}`;

const SKY_VS = `#version 300 es
precision highp float;
out vec2 vNdc;
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  vNdc = p * 2.0 - 1.0;
  gl_Position = vec4(vNdc, 1.0, 1.0);
}`;
const SKY_FS = `#version 300 es
precision highp float;
in vec2 vNdc;
out vec4 fragColor;
uniform mat4 uInvViewProj;
uniform vec3 uCamPos;
uniform float uTime;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform float uSunIntensity;
uniform vec3 uFogColor;
uniform vec3 uSkyColor;
uniform float uCloudCover;
uniform float uTonemapInShader;
uniform float uTonemapMode;
uniform float uExposure;
uniform sampler2D uEnvTex;
uniform vec4 uEnvParams;
${GLSL_TONEMAP}
vec2 envUV(vec3 dir, float rot) {
  float c = cos(rot); float sn = sin(rot);
  vec3 d = vec3(c * dir.x - sn * dir.z, dir.y, sn * dir.x + c * dir.z);
  return vec2(atan(d.x, d.z) / 6.2831853 + 0.5, acos(clamp(d.y, -1.0, 1.0)) / 3.14159265);
}
float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float noise2(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1,0)), u.x), mix(hash12(i + vec2(0,1)), hash12(i + vec2(1,1)), u.x), u.y); }
float fbm(vec2 p) { float v = 0.0; float a = 0.5; for (int i = 0; i < 5; i++) { v += a * noise2(p); p = p * 2.03 + vec2(17.3, 9.1); a *= 0.5; } return v; }
void main() {
  vec4 farPoint = uInvViewProj * vec4(vNdc, 1.0, 1.0);
  vec3 dir = normalize(farPoint.xyz / farPoint.w - uCamPos);
  vec3 sunDir = -uSunDir;
  float mu = max(dot(dir, sunDir), 0.0);
  float t = dir.y;
  float warm = clamp(pow(mu, 3.0) * 0.85 + 0.15, 0.0, 1.0);
  vec3 horizon = mix(uFogColor * 0.95, uFogColor * vec3(1.22, 0.94, 0.66), warm);
  vec3 col = mix(horizon, uSkyColor * 1.5, pow(clamp(t * 5.0, 0.0, 1.0), 0.60));
  col = mix(col, uFogColor * 0.80, smoothstep(0.0, -0.25, t));
  if (uEnvParams.y > 0.001) {
    vec3 envCol = texture(uEnvTex, envUV(dir, uEnvParams.x)).rgb;
    float dayFade = clamp(sunDir.y * 3.0 + 0.55, 0.08, 1.0);
    vec3 hdri = envCol * uEnvParams.y * 1.7 * dayFade;
    hdri = mix(hdri, uFogColor, (1.0 - smoothstep(-0.02, 0.16, t)) * 0.45);
    col = mix(col, hdri, 0.92);
  }
  col += uSunColor * pow(mu, 8.0) * 0.16 * uSunIntensity;
  col += uSunColor * pow(mu, 90.0) * 0.55 * uSunIntensity;
  col += uSunColor * smoothstep(0.99955, 0.99985, mu) * 8.0 * uSunIntensity;
  if (dir.y > 0.015 && uCloudCover > 0.01) {
    vec2 cuv = dir.xz / (dir.y + 0.12) * 0.55 + vec2(uTime * 0.004, uTime * 0.0016);
    float n = fbm(cuv * 1.6);
    float n2 = fbm(cuv * 4.2 + 7.3);
    float density = smoothstep(1.0 - uCloudCover * 0.85, 1.15 - uCloudCover * 0.85, n * 0.75 + n2 * 0.35);
    density *= smoothstep(0.015, 0.22, dir.y);
    vec3 cloudLight = mix(vec3(0.42,0.46,0.55), vec3(1.05,1.0,0.95), clamp(mu * 1.4 + 0.35, 0.0, 1.0));
    vec3 cloudCol = cloudLight * (0.55 + 0.65 * n2) * (0.30 + uSunIntensity * 0.30);
    col = mix(col, cloudCol, clamp(density, 0.0, 1.0) * (uEnvParams.y > 0.001 ? 0.45 : 0.88));
  }
  if (uTonemapInShader > 0.5) col = tonemapCurve(col * uExposure, uTonemapMode);
  fragColor = vec4(col, 1.0);
}`;

const DEPTH_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 position;
layout(location=2) in vec2 uv;
out vec2 vUv;
layout(location=4) in vec4 instPosPhase;
layout(location=5) in vec4 instQuat;
layout(location=6) in vec4 instScale;
uniform mat4 uLightVP;
uniform mat4 uModel;
uniform float uInstanced;
vec3 quatRotate(vec4 q, vec3 v) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
void main() {
  vec3 local = position;
  if (uInstanced > 0.5) local = quatRotate(instQuat, local * instScale.xyz) + instPosPhase.xyz;
  vUv = uv;
  gl_Position = uLightVP * uModel * vec4(local, 1.0);
}`;
const DEPTH_FS = `#version 300 es
precision highp float;
precision highp sampler2DArray;
in vec2 vUv;
out vec4 c;
uniform sampler2DArray uFamilyTex;
uniform vec4 uFlags;
uniform vec2 uExtra;
void main() {
  if (uExtra.x > 0.001 && uFlags.y >= 0.0 &&
      texture(uFamilyTex, vec3(vUv * uFlags.z, uFlags.y)).a < uExtra.x) discard;
  c = vec4(1.0);
}`;

const PARTICLE_VS = `#version 300 es
precision highp float;
layout(location=0) in vec4 posLife;
layout(location=1) in vec2 sizeSeed;
uniform mat4 uViewProj;
uniform mat4 uView;
uniform float uScale;
out vec2 vUv;
out float vLife;
out float vSeed;
void main() {
  vec2 corner = vec2(float(gl_VertexID & 1), float((gl_VertexID >> 1) & 1)) * 2.0 - 1.0;
  vec3 right = vec3(uView[0][0], uView[1][0], uView[2][0]);
  vec3 up = vec3(uView[0][1], uView[1][1], uView[2][1]);
  float size = sizeSeed.x * uScale * (0.6 + posLife.w * 0.8);
  vec3 wp = posLife.xyz + (right * corner.x + up * corner.y) * size;
  vUv = corner; vLife = posLife.w; vSeed = sizeSeed.y;
  gl_Position = uViewProj * vec4(wp, 1.0);
}`;
const PARTICLE_FS = `#version 300 es
precision highp float;
in vec2 vUv;
in float vLife;
in float vSeed;
out vec4 fragColor;
uniform vec4 uColor;
uniform vec4 uColorEnd;
uniform float uTime;
uniform float uIntensity;
uniform float uTonemapInShader;
uniform float uTonemapMode;
uniform float uExposure;
${GLSL_TONEMAP}
void main() {
  float d = length(vUv);
  if (d > 1.0) discard;
  float soft = smoothstep(1.0, 0.15, d);
  float flicker = 0.85 + 0.3 * sin(uTime * 11.0 + vSeed * 43.0);
  vec3 col = mix(uColorEnd.rgb, uColor.rgb, vLife) * flicker * uIntensity;
  if (uTonemapInShader > 0.5) col = tonemapCurve(col * uExposure, uTonemapMode);
  fragColor = vec4(col, soft * uColor.a * clamp(vLife * 1.6, 0.0, 1.0));
}`;

const POST_VS = `#version 300 es
precision highp float;
out vec2 vUv;
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  vUv = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;
const BLUR_FS = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uTex;
uniform vec2 uTexel;
uniform float uThreshold;
void main() {
  vec3 sum = texture(uTex, vUv).rgb * 4.0;
  sum += texture(uTex, vUv + vec2(-uTexel.x, -uTexel.y)).rgb;
  sum += texture(uTex, vUv + vec2(uTexel.x, -uTexel.y)).rgb;
  sum += texture(uTex, vUv + vec2(-uTexel.x, uTexel.y)).rgb;
  sum += texture(uTex, vUv + vec2(uTexel.x, uTexel.y)).rgb;
  sum /= 8.0;
  if (uThreshold > 0.0) {
    float lum = dot(sum, vec3(0.2126, 0.7152, 0.0722));
    float soft = clamp((lum - uThreshold + 0.35) / 0.7, 0.0, 1.0);
    sum *= max(soft * soft, step(uThreshold, lum));
  }
  fragColor = vec4(sum, 1.0);
}`;

const STOCH_AO_FS = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uDepth;
uniform sampler2D uPlan;
uniform mat4 uInvViewProj;
uniform mat4 uView;
uniform mat4 uViewProj;
uniform vec3 uCamPos;
uniform float uFrame;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
vec3 worldFromDepth(vec2 uv, float depth) {
  vec4 ndc = vec4(uv.x * 2.0 - 1.0, uv.y * 2.0 - 1.0, depth * 2.0 - 1.0, 1.0);
  vec4 wp = uInvViewProj * ndc;
  return wp.xyz / wp.w;
}
void main() {
  float depth = texture(uDepth, vUv).r;
  if (depth >= 0.99999) { fragColor = vec4(1.0); return; }
  vec3 wp = worldFromDepth(vUv, depth);
  vec3 dpx = dFdx(wp); vec3 dpy = dFdy(wp);
  vec3 N = normalize(cross(dpy, dpx));
  if (dot(N, uCamPos - wp) < 0.0) N = -N;
  float extra = texture(uPlan, vUv).r * 14.0;
  int samples = int(clamp(2.0 + extra, 2.0, 16.0));
  float radius = 1.6;
  float occlusion = 0.0;
  float rot = hash(vUv * 913.7 + uFrame * 17.31) * 6.2831;
  vec3 tangent = normalize(cross(N, vec3(0.0, 1.0, 0.001)));
  vec3 bitangent = cross(N, tangent);
  float viewZ = -(uView * vec4(wp, 1.0)).z;
  for (int i = 0; i < 16; i++) {
    if (i >= samples) break;
    float fi = float(i);
    float ang = rot + fi * 2.39996;
    float r = radius * (0.25 + 0.75 * (fi + 0.5) / float(samples));
    vec3 dir = normalize(tangent * cos(ang) + bitangent * sin(ang) + N * 1.4);
    vec3 sampleWorld = wp + dir * r;
    vec4 clip = uViewProj * vec4(sampleWorld, 1.0);
    if (clip.w <= 0.0) continue;
    vec2 suv = clip.xy / clip.w * 0.5 + 0.5;
    if (suv.x < 0.0 || suv.x > 1.0 || suv.y < 0.0 || suv.y > 1.0) continue;
    float sDepth = texture(uDepth, suv).r;
    vec3 sWorld = worldFromDepth(suv, sDepth);
    float sViewZ = -(uView * vec4(sWorld, 1.0)).z;
    float sampleViewZ = -(uView * vec4(sampleWorld, 1.0)).z;
    float rangeCheck = smoothstep(0.0, 1.0, radius / max(abs(viewZ - sViewZ), 0.001));
    if (sViewZ < sampleViewZ - 0.03) occlusion += rangeCheck;
  }
  float ao = clamp(1.0 - (occlusion / float(samples)) * 1.15, 0.0, 1.0);
  fragColor = vec4(ao, ao, ao, 1.0);
}`;
const ADAN_DENOISE_FS = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uTex;
uniform sampler2D uDepth;
uniform vec2 uTexel;
uniform float uStrength;
void main() {
  float c = texture(uTex, vUv).r;
  float cDepth = texture(uDepth, vUv).r;
  float sw = 0.0; float s = 0.0;
  for (int dy = -1; dy <= 1; dy++) for (int dx = -1; dx <= 1; dx++) {
    vec2 uv = vUv + vec2(float(dx), float(dy)) * uTexel;
    float q = texture(uTex, uv).r;
    float qDepth = texture(uDepth, uv).r;
    float dd = (q - c) / 0.12;
    float depthW = 1.0 / (1.0 + abs(qDepth - cDepth) * 400.0);
    float base = (dx == 0 && dy == 0) ? 2.0 : 1.0;
    float wt = base / (1.0 + dd * dd) * depthW;
    sw += wt; s += wt * q;
  }
  float ao = mix(c, s / max(sw, 0.0001), uStrength);
  fragColor = vec4(ao, ao, ao, 1.0);
}`;

const COMPOSITE_FS = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uTex;
uniform sampler2D uBloom;
uniform sampler2D uAO;
uniform float uAOStrength;
uniform vec2 uTexel;
uniform float uExposure;
uniform float uBloomStrength;
uniform float uTonemap;
uniform float uVignette;
uniform float uSaturation;
uniform float uFxaa;
uniform float uTonemapMode;
uniform float uContrast;
uniform float uTemperature;
uniform float uTint;
uniform float uGamma;
${GLSL_TONEMAP}
float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
vec3 sampleFxaa(vec2 uv) {
  vec3 c = texture(uTex, uv).rgb;
  if (uFxaa < 0.5) return c;
  vec3 nw = texture(uTex, uv + vec2(-uTexel.x, -uTexel.y)).rgb;
  vec3 ne = texture(uTex, uv + vec2(uTexel.x, -uTexel.y)).rgb;
  vec3 sw = texture(uTex, uv + vec2(-uTexel.x, uTexel.y)).rgb;
  vec3 se = texture(uTex, uv + vec2(uTexel.x, uTexel.y)).rgb;
  float lc = luma(c);
  float lMin = min(lc, min(min(luma(nw), luma(ne)), min(luma(sw), luma(se))));
  float lMax = max(lc, max(max(luma(nw), luma(ne)), max(luma(sw), luma(se))));
  if (lMax - lMin < 0.0312) return c;
  vec2 dir = vec2(-((luma(nw) + luma(ne)) - (luma(sw) + luma(se))), ((luma(nw) + luma(sw)) - (luma(ne) + luma(se))));
  float reduce = max((luma(nw) + luma(ne) + luma(sw) + luma(se)) * 0.03125, 0.0078125);
  dir = clamp(dir / (min(abs(dir.x), abs(dir.y)) + reduce), vec2(-8.0), vec2(8.0)) * uTexel;
  vec3 a = 0.5 * (texture(uTex, uv + dir * (1.0/3.0 - 0.5)).rgb + texture(uTex, uv + dir * (2.0/3.0 - 0.5)).rgb);
  vec3 b = a * 0.5 + 0.25 * (texture(uTex, uv - dir * 0.5).rgb + texture(uTex, uv + dir * 0.5).rgb);
  return (luma(b) < lMin || luma(b) > lMax) ? a : b;
}
void main() {
  vec3 hdr = sampleFxaa(vUv);
  hdr *= mix(1.0, texture(uAO, vUv).r, uAOStrength);
  hdr += texture(uBloom, vUv).rgb * uBloomStrength;
  vec3 col = hdr;
  if (uTonemap > 0.5) col = tonemapCurve(hdr * uExposure, uTonemapMode);
  float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = mix(vec3(lum), col, uSaturation);
  col = (col - 0.5) * uContrast + 0.5;
  col *= vec3(1.0 + uTemperature * 0.12, 1.0 + uTint * 0.06, 1.0 - uTemperature * 0.12);
  col = pow(clamp(col, vec3(0.0), vec3(1.0)), vec3(1.0 / max(uGamma, 0.2)));
  float d = distance(vUv, vec2(0.5));
  col *= 1.0 - uVignette * smoothstep(0.45, 0.95, d);
  fragColor = vec4(clamp(col, vec3(0.0), vec3(1.0)), 1.0);
}`;

interface Hooks { onError: (msg: string) => void; onLost: (reason: string) => void }

export class WebGL2Backend {
  backend = 'webgl2';
  ready = false;
  failed = false;
  failureReason = '';
  hdrFloat = false;
  private canvas: HTMLCanvasElement;
  private state: SharedState;
  private opts: RendererOptions;
  private hooks: Hooks;
  private gl: WebGL2RenderingContext | null = null;
  private programs: Record<string, { program: WebGLProgram; uniforms: Map<string, WebGLUniformLocation | null> }> = {};
  private geometryCache = new WeakMap<any, any>();
  private instanceCache = new WeakMap<any, any>();
  private imageCache = new WeakMap<any, any>();
  private familyTexture: WebGLTexture | null = null;
  private familyNRTexture: WebGLTexture | null = null;
  private familySize = 512;
  realTextureFamilies: string[] = [];
  private whiteTexture: WebGLTexture | null = null;
  private envTexture: WebGLTexture | null = null;
  private envLoadedUrl: string | null = null;
  private envReady = false;
  private shadowTexture: WebGLTexture | null = null;
  private shadowFbo: WebGLFramebuffer | null = null;
  private shadowSize = 2048;
  private cssW = 1; private cssH = 1;
  private internalW = 1; private internalH = 1;
  private governor = new ResolutionGovernor({ minScale: 0.5, maxScale: 1, targetMs: 16.7 });
  private lastFrameTime = 0;
  private frameIndex = 0;
  private targets: any = null;
  private aiPlanTex: WebGLTexture | null = null;
  private aiPlanVersion = -1;
  private particleVao: WebGLVertexArrayObject | null = null;
  private particleBuffer: WebGLBuffer | null = null;
  private warnedLegacy = false;
  materialReadyPromise: Promise<boolean> = Promise.resolve(true);

  constructor(canvas: HTMLCanvasElement, state: SharedState, opts: RendererOptions, hooks: Hooks) {
    this.canvas = canvas; this.state = state; this.opts = opts; this.hooks = hooks;
  }

  async init(): Promise<boolean> {
    const gl = this.canvas.getContext('webgl2', { antialias: false, alpha: false, depth: true, stencil: false, powerPreference: 'high-performance' }) as WebGL2RenderingContext | null;
    if (!gl) {
      this.failed = true;
      this.failureReason = 'WebGL2 no está disponible en este navegador';
      return false;
    }
    this.gl = gl;
    this.canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.hooks.onLost('Contexto WebGL2 perdido');
    });
    this.hdrFloat = !!gl.getExtension('EXT_color_buffer_float');
    gl.getExtension('OES_texture_float_linear');
    try {
      this.programs.mesh = this.makeProgram(MESH_VS, MESH_FS);
      this.programs.sky = this.makeProgram(SKY_VS, SKY_FS);
      this.programs.depth = this.makeProgram(DEPTH_VS, DEPTH_FS);
      this.programs.particle = this.makeProgram(PARTICLE_VS, PARTICLE_FS);
      this.programs.blur = this.makeProgram(POST_VS, BLUR_FS);
      this.programs.composite = this.makeProgram(POST_VS, COMPOSITE_FS);
      this.programs.stochAO = this.makeProgram(POST_VS, STOCH_AO_FS);
      this.programs.adanDenoise = this.makeProgram(POST_VS, ADAN_DENOISE_FS);
      this.createFamilyTexture();
      this.whiteTexture = this.solidTexture([255, 255, 255, 255]);
      this.envTexture = this.solidTexture([90, 120, 170, 255]);
      this.createShadowTarget();
      this.resize(this.canvas.clientWidth || this.canvas.width || 1280, this.canvas.clientHeight || this.canvas.height || 720);
      this.ready = true;
      this.state.materialReady = true;
      this.materialReadyPromise = this.loadMaterialAssets();
      return true;
    } catch (e: any) {
      this.failed = true;
      this.failureReason = `WebGL2: fallo de inicialización: ${e?.message ?? e}`;
      this.state.errors.push(this.failureReason);
      return false;
    }
  }

  private makeProgram(vs: string, fs: string) {
    const gl = this.gl!;
    const compile = (type: number, src: string) => {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, src);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        throw new Error(`shader: ${gl.getShaderInfoLog(shader)}`);
      }
      return shader;
    };
    const program = gl.createProgram()!;
    gl.attachShader(program, compile(gl.VERTEX_SHADER, vs));
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(`programa: ${gl.getProgramInfoLog(program)}`);
    }
    return { program, uniforms: new Map<string, WebGLUniformLocation | null>() };
  }
  private uniform(prog: { program: WebGLProgram; uniforms: Map<string, any> }, name: string) {
    if (!prog.uniforms.has(name)) prog.uniforms.set(name, this.gl!.getUniformLocation(prog.program, name));
    return prog.uniforms.get(name);
  }
  private setU(prog: any, name: string, fn: (loc: WebGLUniformLocation) => void) {
    const loc = this.uniform(prog, name);
    if (loc) fn(loc);
  }

  private solidTexture(rgba: number[]): WebGLTexture {
    const gl = this.gl!;
    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(rgba));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    return tex;
  }

  private createFamilyTexture(): void {
    const gl = this.gl!;
    const size = this.opts.familyTextureSize ?? 512;
    this.familySize = size;
    const levels = Math.floor(Math.log2(size)) + 1;
    const mk = (internal: number, dataOf: (f: string) => Uint8ClampedArray) => {
      const tex = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex);
      gl.texStorage3D(gl.TEXTURE_2D_ARRAY, levels, internal, size, size, TEXTURE_FAMILIES.length);
      TEXTURE_FAMILIES.forEach((family, layer) => {
        gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, layer, size, size, 1,
          gl.RGBA, gl.UNSIGNED_BYTE, dataOf(family));
      });
      gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.REPEAT);
      const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
      if (aniso) gl.texParameterf(gl.TEXTURE_2D_ARRAY, aniso.TEXTURE_MAX_ANISOTROPY_EXT, this.state.isMobile ? 4 : 8);
      return tex;
    };
    // Apex 9: albedo sRGB + normal/rough lineal, fallback procedural coloreado
    this.familyTexture = mk(gl.SRGB8_ALPHA8, f => proceduralFamilyData(f, size));
    this.familyNRTexture = mk(gl.RGBA8, f => proceduralFamilyNormalRough(f, size));
  }

  async loadEnvironment(url: string): Promise<boolean> {
    if (!this.gl || (this.envLoadedUrl === url && this.envReady)) return this.envReady;
    this.envLoadedUrl = url;
    try {
      const res = await fetch(url);
      if (!res.ok) return false;
      const bmp = await createImageBitmap(await res.blob(), { resizeWidth: 2048, resizeHeight: 1024 });
      const gl = this.gl;
      const tex = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, bmp as any);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      this.envTexture = tex;
      this.envReady = true;
      return true;
    } catch { return false; }
  }

  private async loadMaterialAssets(): Promise<boolean> {
    const base = this.opts.materialAssetBase;
    const envUrl = this.opts.environmentUrl ?? this.state.environmentUrl;
    const envPromise = envUrl ? this.loadEnvironment(envUrl) : Promise.resolve(true);
    if (!base || !this.gl) { await envPromise; return true; }
    const gl = this.gl, size = this.familySize;
    await Promise.all(TEXTURE_FAMILIES.map(async (family, layer) => {
      if (!REAL_TEXTURE_FAMILIES.has(family) && !this.opts.textureAssets?.[family]) return;
      const basename = this.opts.textureAssets?.[family] ?? family;
      const pbr = await loadFamilyPBR(base, basename, size);
      if (!pbr) return;
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.familyTexture);
      gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, layer, size, size, 1,
        gl.RGBA, gl.UNSIGNED_BYTE, pbr.albedo as any);
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.familyNRTexture);
      gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, layer, size, size, 1,
        gl.RGBA, gl.UNSIGNED_BYTE, pbr.normalRough);
      this.realTextureFamilies.push(family);
    }));
    for (const tex of [this.familyTexture, this.familyNRTexture]) {
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex);
      gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    }
    await envPromise;
    return true;
  }

  private createShadowTarget(): void {
    const gl = this.gl!;
    this.shadowSize = Math.min(this.state.preset().shadowSize, 4096);
    this.shadowTexture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.shadowTexture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, this.shadowSize, this.shadowSize, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
    this.shadowFbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.shadowTexture, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  resize(cssW: number, cssH: number): void {
    this.cssW = Math.max(1, cssW); this.cssH = Math.max(1, cssH);
    this.state.width = this.cssW; this.state.height = this.cssH;
    const dpr = Math.min((globalThis as any).devicePixelRatio || 1, this.state.maxPixelRatio);
    this.state.pixelRatio = dpr;
    const displayW = Math.max(1, Math.round(this.cssW * dpr));
    const displayH = Math.max(1, Math.round(this.cssH * dpr));
    if (this.canvas.width !== displayW) this.canvas.width = displayW;
    if (this.canvas.height !== displayH) this.canvas.height = displayH;
    const scale = this.state.dynamicResolution ? this.governor.scale * this.state.externalScale : this.state.externalScale;
    this.state.dynamicScale = scale;
    const iw = Math.max(2, Math.round(displayW * scale));
    const ih = Math.max(2, Math.round(displayH * scale));
    if (iw === this.internalW && ih === this.internalH && this.targets) return;
    this.internalW = iw; this.internalH = ih;
    this.createTargets();
  }

  private createTargets(): void {
    const gl = this.gl!;
    const w = this.internalW, h = this.internalH;
    const makeFbo = (width: number, height: number, float: boolean) => {
      const tex = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      if (float) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, width, height, 0, gl.RGBA, gl.HALF_FLOAT, null);
      else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      const fbo = gl.createFramebuffer()!;
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      return { tex, fbo, width, height };
    };
    const main = makeFbo(w, h, this.hdrFloat);
    const depthTex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, depthTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, w, h, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, main.fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depthTex, 0);
    const bloomA = makeFbo(Math.max(1, w >> 1), Math.max(1, h >> 1), this.hdrFloat);
    const bloomB = makeFbo(Math.max(1, w >> 2), Math.max(1, h >> 2), this.hdrFloat);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    const ao = makeFbo(Math.max(1, w >> 1), Math.max(1, h >> 1), false);
    const aoBlur = makeFbo(Math.max(1, w >> 1), Math.max(1, h >> 1), false);
    this.targets = { main, depthTex, bloomA, bloomB, ao, aoBlur };
  }

  private geometryBuffers(geometry: any): any {
    const gl = this.gl!;
    const cached = this.geometryCache.get(geometry);
    const version = geometry._version ?? 0;
    const vertexCount = geometry.vertexCount ?? Math.floor((geometry.attributes?.position?.data.length ?? 0) / 3);
    if (cached && cached.version === version && cached.vertexCount === vertexCount) return cached;
    const pos = geometry.attributes?.position;
    if (!pos) return null;
    const nor = geometry.attributes?.normal;
    const uv = geometry.attributes?.uv;
    const col = geometry.attributes?.color;
    const interleaved = new Float32Array(vertexCount * 11);
    for (let i = 0; i < vertexCount; i++) {
      interleaved.set([pos.data[i * 3], pos.data[i * 3 + 1], pos.data[i * 3 + 2]], i * 11);
      interleaved.set(nor ? [nor.data[i * 3], nor.data[i * 3 + 1], nor.data[i * 3 + 2]] : [0, 1, 0], i * 11 + 3);
      interleaved.set(uv ? [uv.data[i * 2], uv.data[i * 2 + 1]] : [0, 0], i * 11 + 6);
      interleaved.set(col ? [col.data[i * 3], col.data[i * 3 + 1], col.data[i * 3 + 2]] : [1, 1, 1], i * 11 + 8);
    }
    const vao = gl.createVertexArray()!;
    gl.bindVertexArray(vao);
    const vb = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, vb);
    gl.bufferData(gl.ARRAY_BUFFER, interleaved, gl.STATIC_DRAW);
    const stride = 44;
    const attribs: [number, number, number][] = [[0, 3, 0], [1, 3, 12], [2, 2, 24], [3, 3, 32]];
    for (const [loc, size, offset] of attribs) {
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride, offset);
    }
    let ib = null;
    let indexCount = vertexCount;
    if (geometry.indices && geometry.indices.length) {
      const idx = geometry.indices instanceof Uint32Array ? geometry.indices : new Uint32Array(geometry.indices);
      ib = gl.createBuffer()!;
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
      indexCount = idx.length;
    }
    gl.bindVertexArray(null);
    const bounds = typeof geometry.boundingSphere === 'function' ? geometry.boundingSphere() : { center: [0, 0, 0], radius: 1 };
    const entry = { vao, vb, ib, indexCount, vertexCount, version, bounds };
    this.geometryCache.set(geometry, entry);
    return entry;
  }

  private instanceBuffer(item: DrawItem): any {
    const gl = this.gl!;
    const obj = item.obj;
    let entry = this.instanceCache.get(obj);
    const maxInstances = Math.max(1, obj.maxInstances ?? obj.count ?? 1);
    if (!entry || entry.capacity < maxInstances) {
      entry = { capacity: maxInstances, buffer: gl.createBuffer(), uploaded: false, uploadedCount: -1 };
      this.instanceCache.set(obj, entry);
    }
    const count = Math.min(obj.count ?? maxInstances, maxInstances);
    if (obj._needsUpload || !entry.uploaded || entry.uploadedCount !== count) {
      const canonical = convertInstancesToCanonical(obj.instanceData, count, maxInstances);
      gl.bindBuffer(gl.ARRAY_BUFFER, entry.buffer);
      gl.bufferData(gl.ARRAY_BUFFER, canonical, gl.DYNAMIC_DRAW);
      entry.uploaded = true;
      entry.uploadedCount = count;
      obj._needsUpload = false;
    }
    entry.count = count;
    return entry;
  }

  private bindInstanceAttribs(entry: any): void {
    const gl = this.gl!;
    gl.bindBuffer(gl.ARRAY_BUFFER, entry.buffer);
    for (let i = 0; i < 4; i++) {
      const loc = 4 + i;
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 4, gl.FLOAT, false, 64, i * 16);
      gl.vertexAttribDivisor(loc, 1);
    }
  }
  private unbindInstanceAttribs(): void {
    const gl = this.gl!;
    for (let i = 0; i < 4; i++) {
      gl.disableVertexAttribArray(4 + i);
      gl.vertexAttribDivisor(4 + i, 0);
    }
  }

  private imageTexture(image: any): WebGLTexture {
    const gl = this.gl!;
    if (!image) return this.whiteTexture!;
    if (typeof WebGLTexture !== 'undefined' && image instanceof WebGLTexture) return image;
    const isBitmap = typeof ImageBitmap !== 'undefined' && image instanceof ImageBitmap;
    const isCanvas = typeof HTMLCanvasElement !== 'undefined' && image instanceof HTMLCanvasElement;
    const isImg = typeof HTMLImageElement !== 'undefined' && image instanceof HTMLImageElement;
    if (!isBitmap && !isCanvas && !isImg) {
      if (!this.warnedLegacy) {
        this.warnedLegacy = true;
        console.warn('PriomGL Apex 7: textura heredada no reconocida ignorada.');
      }
      return this.whiteTexture!;
    }
    const cached = this.imageCache.get(image);
    if (cached) return cached;
    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, image as any);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    this.imageCache.set(image, tex);
    return tex;
  }

  render(scene: any, camera: any, particles: ParticleDrawData[]): void {
    if (!this.ready || this.failed || !this.gl) return;
    const gl = this.gl;
    const state = this.state;
    const now = performance.now();
    if (this.lastFrameTime > 0) {
      const frameMs = now - this.lastFrameTime;
      // Sembrar la EMA con el primer intervalo real (ver webgpu.ts).
      state.stats.frameMs = state.stats.frameMs > 0
        ? state.stats.frameMs * 0.9 + frameMs * 0.1
        : frameMs;
      state.stats.fps = state.stats.frameMs > 0 ? 1000 / state.stats.frameMs : 0;
      if (state.dynamicResolution && this.frameIndex > 10) {
        (this.governor as any).targetMs = 1000 / Math.max(10, state.targetFps);
        const before = this.governor.scale;
        const after = this.governor.update(frameMs);
        if (Math.abs(after - before) > 0.02) this.resize(this.cssW, this.cssH);
      }
    }
    this.lastFrameTime = now;
    state.time += 1 / 60;

    prepareScene(scene, camera);
    const camPos = camera?.position ?? { x: 0, y: 0, z: 5 };
    if (camera && Math.abs((camera.aspect ?? 1) - this.cssW / this.cssH) > 0.001) {
      camera.aspect = this.cssW / this.cssH;
      camera.updateProjection?.();
    }
    const { opaque, transparent } = collectScene(scene, camPos);
    const view = new Float32Array(camera.viewMatrix.e as any);
    const proj = new Float32Array(camera.projectionMatrix.e as any);
    const viewProj = mat4Multiply(proj, view);
    const invViewProj = mat4Invert(viewProj);

    const sun = scene?.sun ?? {};
    const sunDirRaw = sun.direction ?? { x: -0.5, y: -1, z: -0.35 };
    const sdl = Math.hypot(sunDirRaw.x, sunDirRaw.y, sunDirRaw.z) || 1;
    const sunDir = [sunDirRaw.x / sdl, sunDirRaw.y / sdl, sunDirRaw.z / sdl];
    const weather = weatherParams(scene);
    const sunIntensity = (sun.intensity ?? 3) * (1 - weather.cloud * 0.35);
    const sunColor = sun.color ?? { r: 1, g: 0.95, b: 0.88 };
    const fog = scene?.fogColor ?? { r: 0.70, g: 0.68, b: 0.64 };
    const ambient = scene?.ambientColor ?? { r: 0.28, g: 0.40, b: 0.60 };
    const background = scene?.background ?? { r: 0.14, g: 0.36, b: 0.76 };
    const fogDensity = (scene?.fogDensity ?? 0.00055) * (1 + weather.rain * 1.5);
    const windStrength = scene?.windStrength ?? (scene?.wind ? 1 : 0.35);
    const windDirRaw = scene?.wind ?? { x: 1, y: 0, z: 0.3 };
    const wdl = Math.hypot(windDirRaw.x, windDirRaw.y, windDirRaw.z) || 1;
    const tonemapInShader = this.hdrFloat ? 0 : 1;
    const tonemapMode = (state.useNeuralTonemap || state.tonemap === 'agx') ? 0 : 1;

    // Cascada única con cobertura parecida a las 2 primeras del CSM de
    // WebGPU (antes x2.2: área enorme, sombras borrosas/invisibles).
    const cascades = computeCascades(scene, camera, view, proj, state.shadowCascadeScale * 1.15, 2);
    const lightVP = wgpuToGlClip(cascades[1]?.vp ?? cascades[0].vp);

    let drawCalls = 0;
    let triangles = 0;
    const instanceEntries = new Map<DrawItem, any>();
    for (const item of [...opaque, ...transparent]) if (item.instanced) instanceEntries.set(item, this.instanceBuffer(item));

    const drawItem = (item: DrawItem, mode: 'mesh' | 'depth') => {
      const geo = this.geometryBuffers(item.geometry);
      if (!geo) return;
      const entry = item.instanced ? instanceEntries.get(item) : null;
      gl.bindVertexArray(geo.vao);
      if (entry) this.bindInstanceAttribs(entry);
      const prog = mode === 'mesh' ? this.programs.mesh : this.programs.depth;
      const mw = item.obj.matrixWorld?.e ?? [1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
      this.setU(prog, 'uModel', loc => gl.uniformMatrix4fv(loc, false, mw as any));
      this.setU(prog, 'uInstanced', loc => gl.uniform1f(loc, entry ? 1 : 0));
      if (mode === 'depth') {
        const mat = item.material;
        this.setU(prog, 'uFlags', loc => gl.uniform4f(loc, shaderType(mat), familyIndex(mat), mat.detailScale ?? 1, mat.normalStrength ?? 1));
        this.setU(prog, 'uExtra', loc => gl.uniform2f(loc, mat.alphaTest ?? 0, mat.translucency ?? 0));
      }
      if (mode === 'mesh') {
        const mat = item.material;
        const albedo = mat.albedo ?? { r: 1, g: 1, b: 1 };
        this.setU(prog, 'uAlbedo', loc => gl.uniform4f(loc, albedo.r, albedo.g, albedo.b, mat.opacity ?? 1));
        this.setU(prog, 'uPbr', loc => gl.uniform4f(loc, mat.metallic ?? 0, mat.roughness ?? 0.7, mat.ao ?? 1, mat.clearcoat ?? 0));
        this.setU(prog, 'uPbr2', loc => gl.uniform4f(loc, mat.clearcoatRoughness ?? 0.1, mat.sheen ?? 0, mat.subsurface ?? 0, mat.transmission ?? 0));
        const em = mat.emissive ?? { r: 0, g: 0, b: 0 };
        this.setU(prog, 'uEmissive', loc => gl.uniform4f(loc, em.r, em.g, em.b, mat.emissiveIntensity ?? 1));
        const sc = mat.sheenColor ?? { r: 1, g: 1, b: 1 };
        this.setU(prog, 'uSheenColor', loc => gl.uniform3f(loc, sc.r, sc.g, sc.b));
        this.setU(prog, 'uFlags', loc => gl.uniform4f(loc, shaderType(mat), familyIndex(mat), mat.detailScale ?? 1, mat.normalStrength ?? 1));
        this.setU(prog, 'uFlags2', loc => gl.uniform4f(loc, mat.vertexColors === false ? 0 : 1, mat.windStrength ?? 0, entry ? 1 : 0, 1));
        this.setU(prog, 'uExtra', loc => gl.uniform2f(loc, mat.alphaTest ?? 0, mat.translucency ?? 0));
        this.setU(prog, 'uMaterialWind', loc => gl.uniform1f(loc, mat.windStrength ?? 0));
        gl.activeTexture(gl.TEXTURE3);
        gl.bindTexture(gl.TEXTURE_2D, this.imageTexture(mat.albedoMap));
        gl.activeTexture(gl.TEXTURE4);
        gl.bindTexture(gl.TEXTURE_2D, this.imageTexture(mat.normalMap));
        const side = mat.side ?? 'front';
        if (side === 'double') gl.disable(gl.CULL_FACE);
        else { gl.enable(gl.CULL_FACE); gl.cullFace(side === 'back' ? gl.FRONT : gl.BACK); }
      }
      const instanceCount = entry ? entry.count : 1;
      if (geo.ib) {
        if (entry) gl.drawElementsInstanced(gl.TRIANGLES, geo.indexCount, gl.UNSIGNED_INT, 0, instanceCount);
        else gl.drawElements(gl.TRIANGLES, geo.indexCount, gl.UNSIGNED_INT, 0);
      } else {
        if (entry) gl.drawArraysInstanced(gl.TRIANGLES, 0, geo.vertexCount, instanceCount);
        else gl.drawArrays(gl.TRIANGLES, 0, geo.vertexCount);
      }
      if (entry) this.unbindInstanceAttribs();
      gl.bindVertexArray(null);
      if (mode === 'mesh') {
        drawCalls++;
        triangles += (geo.indexCount / 3) * instanceCount;
      }
    };

    // --- sombra ---
    if (sun.castShadow !== false) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo);
      gl.viewport(0, 0, this.shadowSize, this.shadowSize);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LESS);
      gl.disable(gl.BLEND);
      gl.clearDepth(1);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      const prog = this.programs.depth;
      gl.useProgram(prog.program);
      this.setU(prog, 'uLightVP', loc => gl.uniformMatrix4fv(loc, false, lightVP));
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.familyTexture);
      this.setU(prog, 'uFamilyTex', loc => gl.uniform1i(loc, 0));
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(2, 4);
      gl.disable(gl.CULL_FACE);
      for (const item of opaque) if (item.obj.castShadow !== false) drawItem(item, 'depth');
      gl.disable(gl.POLYGON_OFFSET_FILL);
    }

    // --- pase principal ---
    const t = this.targets;
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.main.fbo);
    gl.viewport(0, 0, this.internalW, this.internalH);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LESS);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.clearColor(fog.r, fog.g, fog.b, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    const mesh = this.programs.mesh;
    gl.useProgram(mesh.program);
    this.setU(mesh, 'uViewProj', loc => gl.uniformMatrix4fv(loc, false, viewProj));
    this.setU(mesh, 'uView', loc => gl.uniformMatrix4fv(loc, false, view));
    this.setU(mesh, 'uLightVP', loc => gl.uniformMatrix4fv(loc, false, lightVP));
    this.setU(mesh, 'uCamPos', loc => gl.uniform3f(loc, camPos.x, camPos.y, camPos.z));
    this.setU(mesh, 'uTime', loc => gl.uniform1f(loc, state.time));
    this.setU(mesh, 'uSunDir', loc => gl.uniform3f(loc, sunDir[0], sunDir[1], sunDir[2]));
    this.setU(mesh, 'uSunColor', loc => gl.uniform3f(loc, sunColor.r, sunColor.g, sunColor.b));
    this.setU(mesh, 'uSunIntensity', loc => gl.uniform1f(loc, sunIntensity));
    this.setU(mesh, 'uAmbient', loc => gl.uniform3f(loc, ambient.r, ambient.g, ambient.b));
    this.setU(mesh, 'uAmbientIntensity', loc => gl.uniform1f(loc, (scene?.ambientIntensity ?? 0.5) * (scene?.environmentIntensity ?? 1)));
    this.setU(mesh, 'uFogColor', loc => gl.uniform3f(loc, fog.r, fog.g, fog.b));
    this.setU(mesh, 'uFogDensity', loc => gl.uniform1f(loc, fogDensity));
    this.setU(mesh, 'uSkyColor', loc => gl.uniform3f(loc, background.r, background.g, background.b));
    this.setU(mesh, 'uWaterLevel', loc => gl.uniform1f(loc, scene?.waterLevel ?? 0));
    this.setU(mesh, 'uWindStrength', loc => gl.uniform1f(loc, windStrength));
    this.setU(mesh, 'uWindDir', loc => gl.uniform3f(loc, windDirRaw.x / wdl, windDirRaw.y / wdl, windDirRaw.z / wdl));
    this.setU(mesh, 'uShadowEnabled', loc => gl.uniform1f(loc, sun.castShadow === false ? 0 : 1));
    this.setU(mesh, 'uTonemapInShader', loc => gl.uniform1f(loc, tonemapInShader));
    this.setU(mesh, 'uTonemapMode', loc => gl.uniform1f(loc, tonemapMode));
    this.setU(mesh, 'uExposure', loc => gl.uniform1f(loc, state.exposure));
    // Apex 10: entorno HDRI (cielo + IBL SH) alineado con el sol.
    const env = scene?.environment ?? null;
    if (env?.url && env.url !== this.envLoadedUrl) void this.loadEnvironment(env.url);
    const sunAz = Math.atan2(-sunDir[0], -sunDir[2]);
    const envRot = env ? sunAz - (env.sunAzimuth ?? 0) + (env.rotation ?? 0) : 0;
    const envStrength = env && this.envReady ? (env.strength ?? 1) : 0;
    const setEnv = (prog: any) => {
      this.setU(prog, 'uEnvParams', loc => gl.uniform4f(loc, envRot, envStrength,
        env?.sh ? (env.strength ?? 1) : 0, envStrength));
      this.setU(prog, 'uEnvTex', loc => gl.uniform1i(loc, 5));
      if (env?.sh) env.sh.slice(0, 9).forEach((c: number[], i: number) =>
        this.setU(prog, `uSh[${i}]`, loc => gl.uniform3f(loc, c[0] ?? 0, c[1] ?? 0, c[2] ?? 0)));
    };
    setEnv(mesh);
    gl.activeTexture(gl.TEXTURE5);
    gl.bindTexture(gl.TEXTURE_2D, this.envTexture);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.familyTexture);
    this.setU(mesh, 'uFamilyTex', loc => gl.uniform1i(loc, 0));
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.familyNRTexture);
    this.setU(mesh, 'uFamilyNR', loc => gl.uniform1i(loc, 2));
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.shadowTexture);
    this.setU(mesh, 'uShadowTex', loc => gl.uniform1i(loc, 1));
    this.setU(mesh, 'uAlbedoTex', loc => gl.uniform1i(loc, 3));
    this.setU(mesh, 'uNormalTex', loc => gl.uniform1i(loc, 4));
    const pointLights: any[] = (scene?.pointLights ?? []).slice(0, MAX_LIGHTS_GL);
    this.setU(mesh, 'uLightCount', loc => gl.uniform1i(loc, pointLights.length));
    pointLights.forEach((l, i) => {
      this.setU(mesh, `uLightPos[${i}]`, loc => gl.uniform4f(loc, l.position.x, l.position.y, l.position.z, l.radius ?? 10));
      this.setU(mesh, `uLightColor[${i}]`, loc => gl.uniform4f(loc, l.color.r, l.color.g, l.color.b, l.intensity ?? 1));
    });

    for (const item of opaque) drawItem(item, 'mesh');

    // cielo
    gl.depthMask(false);
    gl.depthFunc(gl.LEQUAL);
    gl.disable(gl.CULL_FACE);
    const sky = this.programs.sky;
    gl.useProgram(sky.program);
    this.setU(sky, 'uInvViewProj', loc => gl.uniformMatrix4fv(loc, false, invViewProj));
    this.setU(sky, 'uCamPos', loc => gl.uniform3f(loc, camPos.x, camPos.y, camPos.z));
    this.setU(sky, 'uTime', loc => gl.uniform1f(loc, state.time));
    this.setU(sky, 'uSunDir', loc => gl.uniform3f(loc, sunDir[0], sunDir[1], sunDir[2]));
    this.setU(sky, 'uSunColor', loc => gl.uniform3f(loc, sunColor.r, sunColor.g, sunColor.b));
    this.setU(sky, 'uSunIntensity', loc => gl.uniform1f(loc, sunIntensity));
    this.setU(sky, 'uFogColor', loc => gl.uniform3f(loc, fog.r, fog.g, fog.b));
    this.setU(sky, 'uSkyColor', loc => gl.uniform3f(loc, background.r, background.g, background.b));
    this.setU(sky, 'uCloudCover', loc => gl.uniform1f(loc, weather.cloud));
    this.setU(sky, 'uTonemapInShader', loc => gl.uniform1f(loc, tonemapInShader));
    this.setU(sky, 'uTonemapMode', loc => gl.uniform1f(loc, tonemapMode));
    this.setU(sky, 'uExposure', loc => gl.uniform1f(loc, state.exposure));
    setEnv(sky);
    gl.activeTexture(gl.TEXTURE5);
    gl.bindTexture(gl.TEXTURE_2D, this.envTexture);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    drawCalls++;
    gl.depthFunc(gl.LESS);

    // transparentes
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    gl.useProgram(mesh.program);
    for (const item of transparent) drawItem(item, 'mesh');

    // partículas
    this.drawParticles(particles, viewProj, view, tonemapInShader);
    gl.depthMask(true);
    gl.disable(gl.BLEND);

    // --- AO estocástico Trinity (Abel plan + denoise de Adán) ---
    let aoTex = t.aoBlur.tex;
    const aiActive = state.ssaoEnabled && state.aiEnabled && !!state.aiPlan;
    if (aiActive) {
      this.uploadAIPlan();
      gl.disable(gl.DEPTH_TEST);
      const aoProg = this.programs.stochAO;
      gl.useProgram(aoProg.program);
      gl.bindFramebuffer(gl.FRAMEBUFFER, t.ao.fbo);
      gl.viewport(0, 0, t.ao.width, t.ao.height);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t.depthTex);
      this.setU(aoProg, 'uDepth', loc => gl.uniform1i(loc, 0));
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.aiPlanTex);
      this.setU(aoProg, 'uPlan', loc => gl.uniform1i(loc, 1));
      this.setU(aoProg, 'uInvViewProj', loc => gl.uniformMatrix4fv(loc, false, invViewProj));
      this.setU(aoProg, 'uView', loc => gl.uniformMatrix4fv(loc, false, view));
      this.setU(aoProg, 'uViewProj', loc => gl.uniformMatrix4fv(loc, false, viewProj));
      this.setU(aoProg, 'uCamPos', loc => gl.uniform3f(loc, camera.position.x, camera.position.y, camera.position.z));
      this.setU(aoProg, 'uFrame', loc => gl.uniform1f(loc, this.frameIndex % 64));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (state.aiDenoise) {
        const dn = this.programs.adanDenoise;
        gl.useProgram(dn.program);
        gl.bindFramebuffer(gl.FRAMEBUFFER, t.aoBlur.fbo);
        gl.viewport(0, 0, t.aoBlur.width, t.aoBlur.height);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t.ao.tex);
        this.setU(dn, 'uTex', loc => gl.uniform1i(loc, 0));
        gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, t.depthTex);
        this.setU(dn, 'uDepth', loc => gl.uniform1i(loc, 1));
        this.setU(dn, 'uTexel', loc => gl.uniform2f(loc, 1 / t.ao.width, 1 / t.ao.height));
        this.setU(dn, 'uStrength', loc => gl.uniform1f(loc, 0.9));
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      } else aoTex = t.ao.tex;
    }

    // --- bloom simple ---
    let bloomTex = t.bloomB.tex;
    if (state.bloomEnabled && this.hdrFloat) {
      const blur = this.programs.blur;
      gl.useProgram(blur.program);
      gl.disable(gl.DEPTH_TEST);
      const pass = (src: any, dst: any, threshold: number) => {
        gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fbo);
        gl.viewport(0, 0, dst.width, dst.height);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, src.tex ?? src);
        this.setU(blur, 'uTex', loc => gl.uniform1i(loc, 0));
        this.setU(blur, 'uTexel', loc => gl.uniform2f(loc, 1 / (src.width ?? this.internalW), 1 / (src.height ?? this.internalH)));
        this.setU(blur, 'uThreshold', loc => gl.uniform1f(loc, threshold));
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      };
      pass(t.main, t.bloomA, 1.0);
      pass(t.bloomA, t.bloomB, 0);
      pass(t.bloomB, t.bloomA, 0);
      bloomTex = t.bloomA.tex;
    }

    // --- compuesto final: tonemap + FXAA + viñeta ---
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.disable(gl.DEPTH_TEST);
    const comp = this.programs.composite;
    gl.useProgram(comp.program);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, t.main.tex);
    this.setU(comp, 'uTex', loc => gl.uniform1i(loc, 0));
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, bloomTex);
    this.setU(comp, 'uBloom', loc => gl.uniform1i(loc, 1));
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, aoTex);
    this.setU(comp, 'uAO', loc => gl.uniform1i(loc, 2));
    this.setU(comp, 'uAOStrength', loc => gl.uniform1f(loc, aiActive ? state.aoStrength : 0));
    this.setU(comp, 'uTexel', loc => gl.uniform2f(loc, 1 / this.internalW, 1 / this.internalH));
    this.setU(comp, 'uExposure', loc => gl.uniform1f(loc, state.exposure));
    this.setU(comp, 'uBloomStrength', loc => gl.uniform1f(loc, state.bloomEnabled && this.hdrFloat ? state.bloomStrength : 0));
    this.setU(comp, 'uTonemap', loc => gl.uniform1f(loc, this.hdrFloat ? 1 : 0));
    this.setU(comp, 'uTonemapMode', loc => gl.uniform1f(loc, tonemapMode));
    this.setU(comp, 'uContrast', loc => gl.uniform1f(loc, state.contrast));
    this.setU(comp, 'uTemperature', loc => gl.uniform1f(loc, state.temperature));
    this.setU(comp, 'uTint', loc => gl.uniform1f(loc, state.tint));
    this.setU(comp, 'uGamma', loc => gl.uniform1f(loc, state.gamma));
    this.setU(comp, 'uVignette', loc => gl.uniform1f(loc, state.vignette));
    this.setU(comp, 'uSaturation', loc => gl.uniform1f(loc, state.saturation));
    this.setU(comp, 'uFxaa', loc => gl.uniform1f(loc, 1));
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    this.frameIndex++;
    state.stats.drawCalls = drawCalls;
    state.stats.triangles = Math.round(triangles);
  }


  private uploadAIPlan(): void {
    const plan = this.state.aiPlan;
    if (!plan || plan.version === this.aiPlanVersion) return;
    const gl = this.gl!;
    if (!this.aiPlanTex) this.aiPlanTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.aiPlanTex);
    const data = new Uint8Array(plan.width * plan.height);
    for (let i = 0; i < data.length; i++) data[i] = Math.round(Math.min(14, plan.extra[i]) / 14 * 255);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, plan.width, plan.height, 0, gl.RED, gl.UNSIGNED_BYTE, data);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.aiPlanVersion = plan.version;
  }

  async readPreviewLuminance(w = 160, h = 90): Promise<Float32Array | null> {
    const gl = this.gl;
    if (!gl || !this.targets?.main) return null;
    const srcW = this.internalW, srcH = this.internalH;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.targets.main.fbo);
    let lumAt: (x: number, y: number) => number;
    if (this.hdrFloat) {
      const px = new Uint16Array(srcW * srcH * 4);
      gl.readPixels(0, 0, srcW, srcH, gl.RGBA, gl.HALF_FLOAT, px);
      const half = (bits: number) => {
        const sign = (bits >> 15) & 1, exp = (bits >> 10) & 0x1f, frac = bits & 0x3ff;
        if (exp === 0) return (sign ? -1 : 1) * frac / 1024 * Math.pow(2, -14);
        if (exp === 31) return frac ? 0 : (sign ? -1 : 1) * 65504;
        return (sign ? -1 : 1) * (1 + frac / 1024) * Math.pow(2, exp - 15);
      };
      lumAt = (x, y) => { const o = (y * srcW + x) * 4;
        return 0.2126 * half(px[o]) + 0.7152 * half(px[o + 1]) + 0.0722 * half(px[o + 2]); };
    } else {
      const px = new Uint8Array(srcW * srcH * 4);
      gl.readPixels(0, 0, srcW, srcH, gl.RGBA, gl.UNSIGNED_BYTE, px);
      lumAt = (x, y) => { const o = (y * srcW + x) * 4;
        return (0.2126 * px[o] + 0.7152 * px[o + 1] + 0.0722 * px[o + 2]) / 255; };
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    const out = new Float32Array(w * h);
    for (let y = 0; y < h; y++) {
      const sy = Math.min(srcH - 1, Math.floor((1 - (y + 0.5) / h) * srcH));
      for (let x = 0; x < w; x++) {
        const sx = Math.min(srcW - 1, Math.floor((x + 0.5) / w * srcW));
        const lum = Math.max(0, lumAt(sx, sy));
        out[y * w + x] = lum / (1 + lum);
      }
    }
    return out;
  }

  private drawParticles(particles: ParticleDrawData[], viewProj: Float32Array, view: Float32Array, tonemapInShader: number): void {
    const gl = this.gl!;
    const total = particles.reduce((s, p) => s + p.count, 0);
    if (!total) return;
    if (!this.particleVao) {
      this.particleVao = gl.createVertexArray();
      this.particleBuffer = gl.createBuffer();
    }
    const data = new Float32Array(total * 6);
    let offset = 0;
    for (const p of particles) {
      for (let i = 0; i < p.count; i++) {
        const s = i * 5, d = (offset + i) * 6;
        data[d] = p.data[s]; data[d + 1] = p.data[s + 1]; data[d + 2] = p.data[s + 2]; data[d + 3] = p.data[s + 3];
        data[d + 4] = p.data[s + 4]; data[d + 5] = ((i * 2654435761) % 1000) / 1000;
      }
      (p as any)._offset = offset;
      offset += p.count;
    }
    gl.bindVertexArray(this.particleVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.particleBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 24, 0);
    gl.vertexAttribDivisor(0, 1);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 24, 16);
    gl.vertexAttribDivisor(1, 1);
    const prog = this.programs.particle;
    gl.useProgram(prog.program);
    this.setU(prog, 'uViewProj', loc => gl.uniformMatrix4fv(loc, false, viewProj));
    this.setU(prog, 'uView', loc => gl.uniformMatrix4fv(loc, false, view));
    this.setU(prog, 'uScale', loc => gl.uniform1f(loc, 1));
    this.setU(prog, 'uTime', loc => gl.uniform1f(loc, this.state.time));
    this.setU(prog, 'uTonemapInShader', loc => gl.uniform1f(loc, tonemapInShader));
    this.setU(prog, 'uTonemapMode', loc => gl.uniform1f(loc, (this.state.useNeuralTonemap || this.state.tonemap === 'agx') ? 0 : 1));
    this.setU(prog, 'uExposure', loc => gl.uniform1f(loc, this.state.exposure));
    gl.disable(gl.CULL_FACE);
    for (const p of particles) {
      if (p.blendMode === 'additive') gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      else gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      this.setU(prog, 'uColor', loc => gl.uniform4f(loc, p.color[0], p.color[1], p.color[2], p.color[3] ?? 1));
      this.setU(prog, 'uColorEnd', loc => gl.uniform4f(loc, p.colorEnd[0], p.colorEnd[1], p.colorEnd[2], p.colorEnd[3] ?? 0));
      this.setU(prog, 'uIntensity', loc => gl.uniform1f(loc, p.intensity));
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, p.count);
    }
    gl.vertexAttribDivisor(0, 0);
    gl.vertexAttribDivisor(1, 0);
    gl.bindVertexArray(null);
  }

  getDiagnostics(): any {
    const gl = this.gl;
    return {
      backend: 'webgl2',
      ready: this.ready,
      failed: this.failed,
      failureReason: this.failureReason,
      hdrFloat: this.hdrFloat,
      renderer: gl ? gl.getParameter(gl.RENDERER) : null,
      version: gl ? gl.getParameter(gl.VERSION) : null,
      internalResolution: [this.internalW, this.internalH],
      dynamicScale: this.state.dynamicScale,
      gpuCulling: false,
      materialReady: this.state.materialReady,
      shadowSize: this.shadowSize,
      pointLightsMax: MAX_LIGHTS_GL,
      errors: [...this.state.errors],
      passTimesMs: {},
      drawCalls: this.state.stats.drawCalls,
      triangles: this.state.stats.triangles,
      fps: Math.round(this.state.stats.fps),
    };
  }

  dispose(): void {
    const ext = this.gl?.getExtension('WEBGL_lose_context');
    ext?.loseContext();
    this.ready = false;
  }
}

// Conversión de clip WebGPU (z 0..1) a OpenGL (z -1..1) para la matriz de luz.
function wgpuToGlClip(e: ArrayLike<number>): Float32Array {
  const o = new Float32Array(e as any);
  o[2] = 2 * e[2] - e[3];
  o[6] = 2 * e[6] - e[7];
  o[10] = 2 * e[10] - e[11];
  o[14] = 2 * e[14] - e[15];
  return o;
}
