#version 300 es
precision highp float;

in vec3 vRay;

uniform vec3 uHorizonColor;
uniform vec3 uZenithColor;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uSunHalo;
uniform float uTime;
uniform float uTwilight;

out vec4 fragColor;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float amp = 0.5;
  for (int i = 0; i < 4; i++) {
    v += amp * noise2(p);
    p = p * 2.03 + vec2(17.1, 31.7);
    amp *= 0.5;
  }
  return v;
}

void main() {
  vec3 rd = normalize(vRay);
  vec3 sunDir = normalize(uSunDir);

  float elev = clamp(rd.y, 0.0, 1.0);
  float dusk = smoothstep(0.3, 0.85, uTwilight);
  float horizonCurve = pow(max(1.0 - elev, 0.0001), mix(2.2, 2.8, dusk));
  vec3 mid = mix(uZenithColor, vec3(0.44, 0.24, 0.34), dusk * smoothstep(0.65, 0.05, elev) * 0.55);
  vec3 sky = mix(mid, uHorizonColor, horizonCurve);

  float sunCos = max(dot(rd, sunDir), 0.0001);
  float wideHalo = pow(sunCos, 5.0);
  float tightHalo = pow(sunCos, 36.0);
  float disc = smoothstep(0.9982, 0.9994, dot(rd, sunDir));
  sky += mix(uSunHalo, vec3(1.0, 0.68, 0.30), dusk * 0.5) * (wideHalo * (0.48 + 0.22 * dusk) + tightHalo * 0.65);
  sky = mix(sky, uSunColor * 1.45, disc);

  if (rd.y > 0.02) {
    vec2 cloudUv = rd.xz / (rd.y + 0.22) * 0.72 + vec2(uTime * 0.014, uTime * 0.006);
    float c1 = fbm(cloudUv);
    float c2 = fbm(cloudUv * 2.15 - vec2(uTime * 0.009, 4.2));
    float cloudMask = smoothstep(0.50, 0.76, c1 * 0.7 + c2 * 0.35) * smoothstep(0.02, 0.18, rd.y);
    float low = 1.0 - smoothstep(0.02, 0.45, rd.y);
    vec3 cloudLit = mix(uHorizonColor * 0.92 + uSunHalo * 0.35, uSunColor * 1.1, pow(sunCos, 3.0) * 0.65);
    cloudLit = mix(cloudLit, vec3(1.0, 0.72, 0.46), dusk * low * 0.45);
    vec3 cloudShade = mix(uZenithColor * 0.72, uHorizonColor * 0.78, 0.5 + 0.2 * low * dusk);
    sky = mix(sky, mix(cloudShade, cloudLit, smoothstep(0.35, 0.78, c2)), cloudMask * 0.68);
  }

  // Crisp twinkling stars during dusk/night
  if (uTwilight > 0.1 && rd.y > 0.05) {
    vec2 starUv = rd.xz / (rd.y + 0.35) * 38.0;
    vec2 cell = floor(starUv);
    vec2 gv = fract(starUv) - 0.5;
    float rnd = hash21(cell);
    if (rnd > 0.965) {
      vec2 jitter = (vec2(hash21(cell + 3.1), hash21(cell + 9.7)) - 0.5) * 0.55;
      float d = length(gv - jitter);
      float twinkle = 0.65 + 0.35 * sin(uTime * (2.5 + rnd * 5.0) + rnd * 62.8);
      float star = (1.0 - smoothstep(0.015, 0.11, d)) * twinkle;
      float starVis = smoothstep(0.1, 0.65, uTwilight) * smoothstep(0.05, 0.28, rd.y);
      sky += vec3(0.95, 0.96, 1.0) * star * starVis * 1.25;
    }
  }

  // Ground hemisphere darkening below horizon
  if (rd.y < 0.0) {
    float below = clamp(-rd.y * 4.5, 0.0, 1.0);
    sky = mix(uHorizonColor, uHorizonColor * 0.38, below);
  }

  fragColor = vec4(sky, 1.0);
}
