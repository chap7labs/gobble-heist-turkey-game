#version 300 es
precision highp float;

in vec3 vWorldPos;
in vec3 vNormal;
in vec2 vUv;
in vec3 vColor;
in float vMatId;

uniform vec3 uCamPos;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uSkyColor;
uniform vec3 uGroundColor;
uniform vec3 uFogColor;
uniform float uFogNear;
uniform float uFogFar;
uniform float uTime;
uniform float uAlpha;
uniform vec3 uLightPos[3];
uniform vec3 uLightColor[3];
uniform float uLightRadius[3];

out vec4 fragColor;

float hash21(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.23);
  return fract(p.x * p.y);
}

float noise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

vec3 computeLighting(vec3 baseCol, vec3 N, vec3 V, float specStrength, float shininess) {
  vec3 sunDir = normalize(uSunDir);
  float ndl = max(dot(N, sunDir), 0.0);
  vec3 hemi = mix(uGroundColor, uSkyColor, N.y * 0.5 + 0.5);
  vec3 lit = baseCol * (hemi * 0.62 + uSunColor * ndl * 0.88);

  vec3 H = normalize(sunDir + V);
  float spec = pow(max(dot(N, H), 0.0001), shininess) * specStrength * ndl;
  lit += uSunColor * spec;

  for (int i = 0; i < 3; i++) {
    float r = uLightRadius[i];
    if (r > 0.01) {
      vec3 toL = uLightPos[i] - vWorldPos;
      float dist = length(toL);
      if (dist < r) {
        vec3 L = toL / max(dist, 0.0001);
        float att = 1.0 - dist / r;
        att = att * att;
        float pndl = max(dot(N, L), 0.0);
        vec3 pH = normalize(L + V);
        float pspec = pow(max(dot(N, pH), 0.0001), shininess) * specStrength * 0.65;
        lit += (baseCol * pndl + vec3(pspec)) * uLightColor[i] * att;
      }
    }
  }
  return lit;
}

void main() {
  int matId = int(floor(vMatId + 0.5));
  vec3 N = normalize(vNormal);
  vec3 V = dot(uCamPos, uCamPos) > 0.0001
    ? normalize(uCamPos - vWorldPos)
    : normalize(vec3(0.0, 0.65, 0.76));

  vec3 albedo = vColor;
  float specStrength = 0.14;
  float shininess = 24.0;
  float alpha = 1.0;
  vec3 emissive = vec3(0.0);

  if (matId == 0) {
    // 0: Warm terracotta & cream checkerboard kitchen floor tile
    vec2 p = vWorldPos.xz * 1.15;
    vec2 cell = floor(p);
    vec2 f = fract(p);
    float seam = step(0.045, f.x) * step(0.045, f.y) * step(f.x, 0.955) * step(f.y, 0.955);
    float jitter = (hash21(cell) - 0.5) * 0.08;
    float wear = (noise2(vWorldPos.xz * 2.8) - 0.5) * 0.06;
    float checker = mod(cell.x + cell.y, 2.0);
    vec3 baseT = mix(vColor * 0.92, vColor * vec3(1.24, 1.18, 1.10), checker * 0.58);
    vec3 tileCol = baseT * (1.0 + jitter + wear);
    vec3 groutCol = vColor * 0.44;
    albedo = mix(groutCol, tileCol, seam);
    specStrength = mix(0.03, 0.20, seam);
    shininess = 28.0;
  } else if (matId == 1) {
    // 1: Weathered red-brick roasting oven masonry
    vec2 wp = abs(N.y) > 0.7 ? vWorldPos.xz : vec2(vWorldPos.x + vWorldPos.z, vWorldPos.y);
    vec2 p = wp * vec2(1.9, 3.8);
    float row = floor(p.y);
    p.x += mod(row, 2.0) * 0.5;
    vec2 cell = floor(p);
    vec2 f = fract(p);
    float mortar = step(0.07, f.x) * step(0.11, f.y) * step(f.x, 0.93) * step(f.y, 0.89);
    float bTint = (hash21(cell) - 0.5) * 0.18;
    float soot = (1.0 - smoothstep(0.2, 1.8, vWorldPos.y)) * 0.18;
    vec3 brick = vColor * (1.0 + bTint) - vec3(soot * 0.5);
    vec3 mortarCol = vec3(0.46, 0.41, 0.37);
    albedo = mix(mortarCol, max(brick, 0.04), mortar);
    specStrength = 0.08;
    shininess = 14.0;
  } else if (matId == 2) {
    // 2: Timber barn planks / fence woodgrain
    vec2 wp = abs(N.y) > 0.7 ? vWorldPos.xz : vec2(vWorldPos.x + vWorldPos.z, vWorldPos.y);
    float plank = floor(wp.y * 3.2);
    float pf = fract(wp.y * 3.2);
    float seam = smoothstep(0.0, 0.06, pf) * (1.0 - smoothstep(0.94, 1.0, pf));
    float grain = sin(wp.x * 11.0 + noise2(wp * vec2(1.5, 8.0)) * 5.5 + plank * 2.7) * 0.5 + 0.5;
    float knot = 1.0 - smoothstep(0.03, 0.18, length(fract(wp * vec2(0.45, 1.6)) - vec2(0.5, 0.5)));
    albedo = vColor * (0.82 + grain * 0.24 - knot * 0.22 + (hash21(vec2(plank, 1.0)) - 0.5) * 0.12);
    albedo *= mix(0.48, 1.0, seam);
    specStrength = 0.12;
    shininess = 18.0;
  } else if (matId == 3) {
    // 3: Autumn meadow grass / mossy creek bank with dappled leaf pattern
    float blade = noise2(vWorldPos.xz * 3.6);
    float tuft = noise2(vWorldPos.xz * 10.5);
    float dapple = smoothstep(0.42, 0.72, noise2(vWorldPos.xz * 0.55 + vec2(3.1, 7.4)));
    vec3 warmLeaf = vColor * vec3(1.16, 0.94, 0.68);
    albedo = mix(vColor * (0.82 + blade * 0.26), warmLeaf, dapple * 0.45);
    albedo *= (0.9 + tuft * 0.16);
    specStrength = 0.05;
    shininess = 10.0;
  } else if (matId == 4) {
    // 4: Sunlit autumn pine-emerald river water
    vec2 wuv = vWorldPos.xz;
    float w1 = sin(wuv.x * 2.7 + uTime * 2.2 + sin(wuv.y * 1.4 - uTime));
    float w2 = cos(wuv.y * 3.3 - uTime * 2.7 + wuv.x * 1.1);
    float n1 = noise2(wuv * 1.9 + vec2(uTime * 0.45, -uTime * 0.35));
    N = normalize(N + vec3((w1 + n1 - 0.5) * 0.18, 0.0, (w2 - n1 + 0.5) * 0.18));
    float fresnel = pow(max(1.0 - max(dot(N, V), 0.0), 0.0001), 3.0);
    float ripple = smoothstep(0.66, 0.92, (w1 * 0.5 + 0.5) * 0.55 + n1 * 0.55);
    albedo = mix(vec3(0.10, 0.34, 0.30), vec3(0.92, 0.80, 0.56), clamp(fresnel * 0.72, 0.08, 0.72));
    albedo = mix(albedo, vec3(1.0, 0.95, 0.82), ripple * 0.44);
    specStrength = 0.85;
    shininess = 92.0;
  } else if (matId == 5) {
    // 5: Butcher-block / straw / pumpkin ribs / prop texture
    float rib = sin(vUv.x * 25.1327 + vWorldPos.x * 4.0) * 0.5 + 0.5;
    float fine = noise2(vWorldPos.xz * 6.5 + vWorldPos.y * 4.0);
    albedo = vColor * (0.84 + rib * 0.18 + fine * 0.12);
    specStrength = 0.22;
    shininess = 28.0;
  } else if (matId == 6) {
    // 6: Animated oven firebox flame tongues & glowing ember core
    float tongue = noise2(vec2(vUv.x * 6.0, vUv.y * 4.5 - uTime * 4.8));
    float lick = noise2(vec2(vUv.x * 11.0 + 3.1, vUv.y * 8.0 - uTime * 7.2));
    float heat = clamp((1.0 - vUv.y * 0.65) * 0.65 + tongue * 0.45 + lick * 0.25, 0.0, 1.0);
    vec3 ember = mix(vec3(0.85, 0.18, 0.03), vec3(1.0, 0.58, 0.08), smoothstep(0.25, 0.65, heat));
    vec3 core = mix(ember, vec3(1.0, 0.96, 0.72), smoothstep(0.68, 0.95, heat));
    fragColor = vec4(core * 1.45, 1.0);
    return;
  } else if (matId == 7) {
    // 7: Gleaming brushed steel carving knife blade
    float brush = noise2(vec2(vUv.x * 36.0, vUv.y * 4.0));
    float bevel = smoothstep(0.0, 0.18, vUv.y) * (1.0 - smoothstep(0.85, 1.0, vUv.y));
    albedo = mix(vColor * 0.42, vColor * (0.95 + brush * 0.16), bevel);
    specStrength = 1.15;
    shininess = 128.0;
    emissive = vec3(0.08, 0.09, 0.12) * bevel;
  } else if (matId == 8) {
    // 8: Translucent floor hazard & beacon telegraphs
    float pulse = 0.72 + 0.28 * sin(uTime * 5.2 - length(vUv - 0.5) * 12.0);
    float stripes = 0.78 + 0.22 * sin((vUv.x + vUv.y) * 28.0 - uTime * 4.5);
    float edge = smoothstep(0.0, 0.08, vUv.x) * (1.0 - smoothstep(0.92, 1.0, vUv.x))
               * smoothstep(0.0, 0.08, vUv.y) * (1.0 - smoothstep(0.92, 1.0, vUv.y));
    vec3 glowCol = vColor * (1.15 + 0.35 * (1.0 - edge)) * pulse * stripes;
    alpha = clamp(uAlpha * (0.55 + 0.45 * pulse), 0.0, 1.0);
    fragColor = vec4(glowCol, alpha);
    return;
  } else if (matId == 9) {
    float r = length(vUv - vec2(0.5)) * 2.0;
    float a = smoothstep(1.0, 0.14, r) * clamp(uAlpha, 0.0, 0.38);
    if (a < 0.005) discard;
    fragColor = vec4(0.14, 0.08, 0.04, a);
    return;
  }

  vec3 color = computeLighting(albedo, N, V, specStrength, shininess) + emissive;
  float dist = length(uCamPos - vWorldPos);
  if (dot(uCamPos, uCamPos) < 0.0001) {
    dist = length(vWorldPos);
  }
  float fogT = clamp((dist - uFogNear) / max(uFogFar - uFogNear, 0.001), 0.0, 1.0);
  color = mix(color, uFogColor, fogT);

  fragColor = vec4(color, alpha);
}
