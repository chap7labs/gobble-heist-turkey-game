#version 300 es
precision highp float;

layout(location = 0) in vec3 aCenter;
layout(location = 1) in vec2 aOffset;
layout(location = 2) in vec4 aColor;
layout(location = 3) in vec3 aMeta;

uniform mat4 uViewProj;
uniform vec3 uCamRight;
uniform vec3 uCamUp;

out vec2 vUv;
out vec4 vColor;
out float vKind;

void main() {
  float size = aMeta.x;
  float rot = aMeta.y;
  float c = cos(rot);
  float s = sin(rot);
  vec2 rotated = vec2(
    aOffset.x * c - aOffset.y * s,
    aOffset.x * s + aOffset.y * c
  );

  vec3 worldPos = aCenter + (uCamRight * rotated.x + uCamUp * rotated.y) * size;
  vUv = aOffset * 0.5 + 0.5;
  vColor = aColor;
  vKind = aMeta.z;
  gl_Position = uViewProj * vec4(worldPos, 1.0);
}
