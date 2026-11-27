#version 300 es
precision highp float;

uniform vec3 uCamForward;
uniform vec3 uCamRight;
uniform vec3 uCamUp;
uniform float uAspect;
uniform float uTanHalfFov;

out vec3 vRay;

void main() {
  vec2 pos = vec2(-1.0, -1.0);
  if (gl_VertexID == 1) {
    pos = vec2(3.0, -1.0);
  } else if (gl_VertexID == 2) {
    pos = vec2(-1.0, 3.0);
  }

  vec3 dir = uCamForward
    + uCamRight * (pos.x * uAspect * uTanHalfFov)
    + uCamUp * (pos.y * uTanHalfFov);
  vRay = dir;
  gl_Position = vec4(pos, 0.9999, 1.0);
}
