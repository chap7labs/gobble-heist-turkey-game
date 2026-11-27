#version 300 es
precision highp float;

in vec2 vUv;
in vec4 vColor;
in float vKind;

out vec4 fragColor;

void main() {
  int kind = int(floor(vKind + 0.5));
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  float alpha = 0.0;
  vec3 col = vColor.rgb;

  if (kind == 0) {
    // 0: Soft billowing smoke / dust puff
    float lobe1 = length(p - vec2(-0.18, -0.05));
    float lobe2 = length(p - vec2(0.18, 0.08));
    float d = min(r, min(lobe1 * 1.15, lobe2 * 1.15));
    alpha = 1.0 - smoothstep(0.24, 0.96, d);
    col *= 0.88 + 0.16 * (1.0 - p.y);
  } else if (kind == 1) {
    // 1: Curved tapered feather silhouette with central quill
    float bend = p.y * p.y * 0.22;
    float x = p.x - bend;
    float halfWidth = 0.36 * (1.0 - p.y * p.y) * smoothstep(-1.0, -0.45, p.y);
    float body = 1.0 - smoothstep(max(halfWidth - 0.05, 0.0), halfWidth + 0.06, abs(x));
    float tip = 1.0 - smoothstep(0.72, 0.98, abs(p.y));
    float quill = (1.0 - smoothstep(0.015, 0.055, abs(x))) * tip;
    alpha = body * tip;
    col = mix(col, col * 1.32 + vec3(0.08), quill * 0.65);
  } else if (kind == 2) {
    // 2: Bright ember / corn spark
    float core = 1.0 - smoothstep(0.04, 0.45, r);
    float halo = 1.0 - smoothstep(0.18, 0.95, r);
    alpha = clamp(halo * 0.7 + core * 0.5, 0.0, 1.0);
    col = mix(col, vec3(1.0, 0.97, 0.82), core * 0.75);
  } else {
    // 3: Soft radial glow / light shaft halo
    float glow = exp(-r * r * 3.8) * (1.0 - smoothstep(0.65, 1.0, r));
    alpha = glow;
  }

  alpha *= vColor.a;
  if (alpha < 0.005) {
    discard;
  }
  fragColor = vec4(col, alpha);
}
