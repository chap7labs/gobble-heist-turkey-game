#version 300 es
precision highp float;

in vec3 vWorldPos;
in vec3 vNormal;
in vec2 vUv;
in vec3 vColor;
in float vMatId;

uniform vec3 uCamPos, uSunDir, uSunColor, uSkyColor, uGroundColor, uFogColor;
uniform float uFogNear, uFogFar, uTime, uAlpha;
uniform vec3 uLightPos[3], uLightColor[3];
uniform float uLightRadius[3];

out vec4 fragColor;

float hash21(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.23);
  return fract(p.x * p.y);
}

float noise2(vec2 p) {
  vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float boxMask(vec2 f, vec2 m) {
  vec2 s = step(m, f) * step(f, 1.0 - m);
  return s.x * s.y;
}

vec3 computeLighting(vec3 baseCol, vec3 N, vec3 V, float sp, float sh) {
  vec3 sd = normalize(uSunDir);
  float ndl = max(dot(N, sd), 0.0);
  vec3 hemi = mix(uGroundColor, uSkyColor, N.y * 0.5 + 0.5);
  vec3 lit = baseCol * (hemi * 0.62 + uSunColor * ndl * 0.88);
  lit += uSunColor * (pow(max(dot(N, normalize(sd + V)), 0.0001), sh) * sp * ndl);

  for (int i = 0; i < 3; i++) {
    float r = uLightRadius[i];
    if (r > 0.01) {
      vec3 toL = uLightPos[i] - vWorldPos;
      float d = length(toL);
      if (d < r) {
        vec3 L = toL / max(d, 0.0001);
        float at = 1.0 - d / r;
        float ps = pow(max(dot(N, normalize(L + V)), 0.0001), sh) * sp * 0.65;
        lit += (baseCol * max(dot(N, L), 0.0) + vec3(ps)) * uLightColor[i] * (at * at);
      }
    }
  }
  return lit;
}

void main() {
  int id = int(floor(vMatId + 0.5));
  vec3 N = normalize(vNormal);
  vec3 V = dot(uCamPos, uCamPos) > 0.0001 ? normalize(uCamPos - vWorldPos) : normalize(vec3(0.0, 0.65, 0.76));
  vec2 wp = abs(N.y) > 0.7 ? vWorldPos.xz : vec2(vWorldPos.x + vWorldPos.z, vWorldPos.y);

  vec3 al = vColor, em = vec3(0.0);
  float sp = 0.14, sh = 24.0;

  if (id == 0) {
    vec2 p = vWorldPos.xz * 1.15, cell = floor(p);
    float seam = boxMask(fract(p), vec2(0.045));
    float tone = 1.0 + (hash21(cell) - 0.5) * 0.08 + (noise2(vWorldPos.xz * 2.8) - 0.5) * 0.06;
    vec3 tile = mix(vColor * 0.84, vColor * vec3(1.06, 1.01, 0.96), mod(cell.x + cell.y, 2.0) * 0.55) * tone;
    al = mix(vColor * 0.44, tile, seam);
    sp = mix(0.03, 0.20, seam); sh = 28.0;
  } else if (id == 1) {
    vec2 p = wp * vec2(1.9, 3.8);
    p.x += mod(floor(p.y), 2.0) * 0.5;
    float mortar = boxMask(fract(p), vec2(0.07, 0.11));
    float soot = (1.0 - smoothstep(0.2, 1.8, vWorldPos.y)) * 0.09;
    al = mix(vec3(0.46, 0.41, 0.37), max(vColor * (1.0 + (hash21(floor(p)) - 0.5) * 0.18) - vec3(soot), 0.04), mortar);
    sp = 0.08; sh = 14.0;
  } else if (id == 2) {
    float plank = floor(wp.y * 3.2), pf = fract(wp.y * 3.2);
    float seam = smoothstep(0.0, 0.06, pf) * (1.0 - smoothstep(0.94, 1.0, pf));
    float grain = sin(wp.x * 11.0 + noise2(wp * vec2(1.5, 8.0)) * 5.5 + plank * 2.7) * 0.5 + 0.5;
    float knot = 1.0 - smoothstep(0.03, 0.18, length(fract(wp * vec2(0.45, 1.6)) - 0.5));
    al = vColor * (0.82 + grain * 0.24 - knot * 0.22 + (hash21(vec2(plank, 1.0)) - 0.5) * 0.12) * mix(0.48, 1.0, seam);
    sp = 0.12; sh = 18.0;
  } else if (id == 3) {
    float blade = noise2(vWorldPos.xz * 3.6), tuft = noise2(vWorldPos.xz * 10.5);
    float dapple = smoothstep(0.42, 0.72, noise2(vWorldPos.xz * 0.55 + vec2(3.1, 7.4)));
    al = mix(vColor * (0.82 + blade * 0.26), vColor * vec3(1.16, 0.94, 0.68), dapple * 0.45) * (0.9 + tuft * 0.16);
    sp = 0.05; sh = 10.0;
  } else if (id == 4) {
    vec2 wuv = vWorldPos.xz;
    float w1 = sin(wuv.x * 2.7 + uTime * 2.2 + sin(wuv.y * 1.4 - uTime));
    float w2 = cos(wuv.y * 3.3 - uTime * 2.7 + wuv.x * 1.1);
    float n1 = noise2(wuv * 1.9 + vec2(uTime * 0.45, -uTime * 0.35));
    N = normalize(N + vec3((w1 + n1 - 0.5) * 0.18, 0.0, (w2 - n1 + 0.5) * 0.18));
    float fr = pow(max(1.0 - max(dot(N, V), 0.0), 0.0001), 3.0);
    float rp = smoothstep(0.66, 0.92, (w1 * 0.5 + 0.5) * 0.55 + n1 * 0.55);
    al = mix(mix(vec3(0.10, 0.34, 0.30), vec3(0.92, 0.80, 0.56), clamp(fr * 0.72, 0.08, 0.72)), vec3(1.0, 0.95, 0.82), rp * 0.44);
    sp = 0.85; sh = 92.0;
  } else if (id == 5) {
    float rib = sin(vUv.x * 25.1327 + vWorldPos.x * 4.0) * 0.5 + 0.5;
    al = vColor * (0.84 + rib * 0.18 + noise2(vWorldPos.xz * 6.5 + vWorldPos.y * 4.0) * 0.12);
    sp = 0.22; sh = 28.0;
  } else if (id == 6) {
    float t1 = noise2(vec2(vUv.x * 6.0, vUv.y * 4.5 - uTime * 4.8));
    float t2 = noise2(vec2(vUv.x * 11.0 + 3.1, vUv.y * 8.0 - uTime * 7.2));
    float heat = clamp((1.0 - vUv.y * 0.65) * 0.65 + t1 * 0.45 + t2 * 0.25, 0.0, 1.0);
    vec3 ember = mix(vec3(0.85, 0.18, 0.03), vec3(1.0, 0.58, 0.08), smoothstep(0.25, 0.65, heat));
    fragColor = vec4(mix(ember, vec3(1.0, 0.96, 0.72), smoothstep(0.68, 0.95, heat)) * 1.45, 1.0);
    return;
  } else if (id == 7) {
    float bevel = smoothstep(0.0, 0.18, vUv.y) * (1.0 - smoothstep(0.85, 1.0, vUv.y));
    al = mix(vColor * 0.42, vColor * (0.95 + noise2(vec2(vUv.x * 36.0, vUv.y * 4.0)) * 0.16), bevel);
    sp = 1.15; sh = 128.0;
    em = vec3(0.24, 0.29, 0.36) * bevel;
  } else if (id == 8) {
    float pulse = 0.72 + 0.28 * sin(uTime * 5.2 - length(vUv - 0.5) * 12.0);
    float stripes = 0.78 + 0.22 * sin((vUv.x + vUv.y) * 28.0 - uTime * 4.5);
    vec2 e = smoothstep(vec2(0.0), vec2(0.08), vUv) * (1.0 - smoothstep(vec2(0.92), vec2(1.0), vUv));
    fragColor = vec4(vColor * (1.15 + 0.35 * (1.0 - e.x * e.y)) * pulse * stripes, clamp(uAlpha * (0.55 + 0.45 * pulse), 0.0, 1.0));
    return;
  } else if (id == 9) {
    float a = smoothstep(1.0, 0.14, length(vUv - 0.5) * 2.0) * clamp(uAlpha, 0.0, 0.38);
    if (a < 0.005) discard;
    fragColor = vec4(0.14, 0.08, 0.04, a);
    return;
  }

  vec3 color = computeLighting(al, N, V, sp, sh) + em;

  if (id == 0 && uLightRadius[0] > 0.01) {
    vec3 toO = uLightPos[0] - vWorldPos;
    float od = length(toO), br = uLightRadius[0] * 0.78;
    if (od < br) {
      float b = 1.0 - od / br;
      color += al * uLightColor[0] * (b * b * b) * max(dot(N, toO / max(od, 0.0001)), 0.25) * 1.15;
    }
  }

  if (id <= 3 || id == 5 || id == 7) {
    color = mix(color, vec3(0.08, 0.04, 0.02), smoothstep(0.68, 0.94, 1.0 - max(dot(N, V), 0.0)) * 0.25);
  }

  float dist = dot(uCamPos, uCamPos) < 0.0001 ? length(vWorldPos) : length(uCamPos - vWorldPos);
  fragColor = vec4(mix(color, uFogColor, clamp((dist - uFogNear) / max(uFogFar - uFogNear, 0.001), 0.0, 1.0)), 1.0);
}
