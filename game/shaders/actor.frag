#version 300 es
precision highp float;

in vec3 vWorldPos;
in vec3 vNormal;
in vec2 vUv;
in vec3 vColor;
in float vMatId;

uniform vec3 uCamPos, uSunDir, uSunColor, uSkyColor, uGroundColor, uFogColor, uRimColor;
uniform float uFogNear, uFogFar, uTime, uMatMode, uRimPower, uHitFlash;
uniform vec3 uLightPos[3], uLightColor[3];
uniform float uLightRadius[3];

out vec4 fragColor;

void main() {
  int mode = int(floor(uMatMode + 0.5));
  vec3 N = normalize(vNormal);
  vec3 V = dot(uCamPos, uCamPos) > 0.0001 ? normalize(uCamPos - vWorldPos) : normalize(vec3(0.0, 0.65, 0.76));
  vec3 sunDir = normalize(uSunDir);

  vec3 albedo = vColor;
  float sp = 0.08, sh = 16.0;

  if (mode == 1) {
    float row = sin(vUv.y * 34.0 + cos(vUv.x * 22.0) * 1.4) * 0.5 + 0.5;
    float tip = smoothstep(0.70, 0.94, fract(vUv.y * 5.0));
    albedo = vColor * (0.84 + row * 0.22);
    albedo = mix(albedo, albedo * vec3(1.12, 0.96, 0.84), tip * 0.25);
    sp = 0.09; sh = 14.0;
  } else if (mode == 2) {
    if (vMatId > 1.5) {
      vec2 p = vWorldPos.xy * 6.0 + vUv * 8.0;
      float gx = abs(sin(p.x * 3.14159)), gy = abs(sin(p.y * 3.14159));
      float sx = smoothstep(0.62, 0.88, gx), sy = smoothstep(0.62, 0.88, gy);
      vec3 plaid = mix(mix(vec3(0.92, 0.16, 0.14), vec3(0.11, 0.28, 0.16), sx), vec3(0.14, 0.32, 0.74), sy * 0.65);
      plaid = mix(plaid, vec3(0.98, 0.96, 0.90), clamp((step(0.90, gx) + step(0.90, gy)) * 0.68, 0.0, 0.82));
      albedo = mix(vColor, plaid, 0.78);
    }
    sp = 0.08; sh = 14.0;
  } else if (mode == 3) {
    albedo = vColor;
    sp = 0.95; sh = 110.0;
  }
  if (vMatId > 6.5) {
    float brush = sin((vUv.x + vUv.y) * 42.0) * 0.06;
    albedo = vColor * vec3(0.84, 0.91, 1.0) * (0.96 + brush);
    sp = 1.25; sh = 128.0;
  }

  float ndl = max(dot(N, sunDir), 0.0);
  float wrap = clamp((dot(N, sunDir) + 0.35) / 1.35, 0.0, 1.0);
  float toon = mix(wrap, smoothstep(0.22, 0.36, wrap) * 0.62 + 0.38, 0.45);
  vec3 hemi = mix(uGroundColor, uSkyColor, N.y * 0.5 + 0.5);
  vec3 color = albedo * (hemi * 0.72 + uSunColor * toon * 0.90);

  vec3 H = normalize(sunDir + V);
  float spec = pow(max(dot(N, H), 0.0001), sh) * sp * (0.25 + 0.75 * ndl);
  color += uSunColor * spec;

  vec3 ptAccum = vec3(0.0);
  for (int i = 0; i < 3; i++) {
    float r = uLightRadius[i];
    if (r > 0.01) {
      vec3 toL = uLightPos[i] - vWorldPos;
      float dist = length(toL);
      if (dist < r) {
        vec3 L = toL / max(dist, 0.0001);
        float att = min(pow(1.0 - dist / r, 2.0), 0.42);
        float pndl = max(dot(N, L), 0.0);
        ptAccum += albedo * pndl * uLightColor[i] * att;
      }
    }
  }
  color += min(ptAccum, albedo * 0.48);

  float rimP = max(uRimPower, 1.2);
  float ndv = max(dot(N, V), 0.0);
  float rim = pow(max(1.0 - ndv, 0.0001), rimP);
  color += mix(uRimColor, vec3(1.0, 0.95, 0.78), 0.5) * rim * 0.88;
  color = color / (1.0 + max(color - vec3(0.85), vec3(0.0)) * 0.48);
  if (vMatId > 6.5) {
    color += vColor * vec3(0.24, 0.30, 0.38);
  }
  if (vMatId < 6.5 && vColor.b > 0.85 && vColor.r < 0.3) {
    color += vec3(0.04, 0.12, 0.26);
  }

  float ink = smoothstep(0.54, 0.84, 1.0 - ndv);
  color = mix(color, vec3(0.08, 0.04, 0.02), ink * 0.58);

  color = mix(color, vec3(1.0, 0.94, 0.82) * 1.35, clamp(uHitFlash, 0.0, 1.0));

  float dist = dot(uCamPos, uCamPos) > 0.0001 ? length(uCamPos - vWorldPos) : length(vWorldPos);
  color = mix(color, uFogColor, clamp((dist - uFogNear) / max(uFogFar - uFogNear, 0.001), 0.0, 1.0));
  fragColor = vec4(color, 1.0);
}
