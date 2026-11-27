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
uniform float uMatMode;
uniform vec3 uRimColor;
uniform float uRimPower;
uniform float uHitFlash;
uniform vec3 uLightPos[3];
uniform vec3 uLightColor[3];
uniform float uLightRadius[3];

out vec4 fragColor;

void main() {
  int mode = int(floor(uMatMode + 0.5));
  vec3 N = normalize(vNormal);
  vec3 V = dot(uCamPos, uCamPos) > 0.0001
    ? normalize(uCamPos - vWorldPos)
    : normalize(vec3(0.0, 0.65, 0.76));
  vec3 sunDir = normalize(uSunDir);

  vec3 albedo = vColor;
  float specStrength = 0.08;
  float shininess = 16.0;

  if (mode == 1) {
    // 1: Turkey matte-velvet scalloped feather rows
    float row = sin(vUv.y * 34.0 + cos(vUv.x * 22.0) * 1.4) * 0.5 + 0.5;
    float tip = smoothstep(0.70, 0.94, fract(vUv.y * 5.0));
    albedo = vColor * (0.84 + row * 0.22);
    albedo = mix(albedo, albedo * vec3(1.12, 0.96, 0.84), tip * 0.25);
    specStrength = 0.09;
    shininess = 14.0;
  } else if (mode == 2) {
    // 2: Farmer plaid flannel on shirt (vMatId > 1.5), preserve apron/overalls
    if (vMatId > 1.5) {
      vec2 p = vWorldPos.xy * 6.0 + vUv * 8.0;
      float gx = abs(sin(p.x * 3.14159));
      float gy = abs(sin(p.y * 3.14159));
      float sx = smoothstep(0.62, 0.88, gx);
      float sy = smoothstep(0.62, 0.88, gy);
      vec3 crimson = vec3(0.72, 0.14, 0.12);
      vec3 forest = vec3(0.11, 0.28, 0.16);
      vec3 navy = vec3(0.10, 0.15, 0.28);
      vec3 plaid = mix(mix(crimson, forest, sx), navy, sy * 0.65);
      float crossLine = step(0.93, gx) + step(0.93, gy);
      plaid = mix(plaid, vec3(0.90, 0.84, 0.72), clamp(crossLine * 0.30, 0.0, 0.45));
      albedo = mix(vColor, plaid, 0.78);
    }
    specStrength = 0.08;
    shininess = 14.0;
  } else if (mode == 3) {
    // 3: Glossy eye / beak / wattle finish
    albedo = vColor;
    specStrength = 0.95;
    shininess = 110.0;
  }

  float ndl = max(dot(N, sunDir), 0.0);
  // Stylized wrapped diffuse for readable silhouette contrast
  float wrap = clamp((dot(N, sunDir) + 0.35) / 1.35, 0.0, 1.0);
  vec3 hemi = mix(uGroundColor, uSkyColor, N.y * 0.5 + 0.5);
  vec3 color = albedo * (hemi * 0.72 + uSunColor * wrap * 0.90);

  vec3 H = normalize(sunDir + V);
  float spec = pow(max(dot(N, H), 0.0001), shininess) * specStrength * (0.25 + 0.75 * ndl);
  color += uSunColor * spec;

  vec3 ptAccum = vec3(0.0);
  for (int i = 0; i < 3; i++) {
    float r = uLightRadius[i];
    if (r > 0.01) {
      vec3 toL = uLightPos[i] - vWorldPos;
      float dist = length(toL);
      if (dist < r) {
        vec3 L = toL / max(dist, 0.0001);
        float att = min(pow(1.0 - dist / r, 2.0), 0.35);
        float pndl = max(dot(N, L), 0.0);
        ptAccum += albedo * pndl * uLightColor[i] * att;
      }
    }
  }
  color += min(ptAccum, albedo * 0.38);

  float rimP = max(uRimPower, 1.2);
  float rim = pow(max(1.0 - max(dot(N, V), 0.0), 0.0001), rimP);
  color += uRimColor * rim * 0.50;
  color = color / (1.0 + max(color - vec3(0.85), vec3(0.0)) * 0.48);

  color = mix(color, vec3(1.0, 0.94, 0.82) * 1.35, clamp(uHitFlash, 0.0, 1.0));

  float edgeDot = 1.0 - max(dot(N, V), 0.0);
  float celOut = smoothstep(0.60, 0.92, edgeDot);
  color = mix(color, vec3(0.11, 0.05, 0.03), celOut * 0.50);

  float dist = dot(uCamPos, uCamPos) > 0.0001
    ? length(uCamPos - vWorldPos)
    : length(vWorldPos);
  float fogT = clamp((dist - uFogNear) / max(uFogFar - uFogNear, 0.001), 0.0, 1.0);
  color = mix(color, uFogColor, fogT);

  fragColor = vec4(color, 1.0);
}
