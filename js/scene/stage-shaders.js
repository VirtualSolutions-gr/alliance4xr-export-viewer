// The shaders of the sky and of the glowing floor (GLSL).

export const SKY_VERTEX = `
precision highp float;
attribute vec3 position;
uniform mat4 worldViewProjection;
varying vec3 vDirection;
void main(void) {
  vDirection = position;
  // At the far end of the view, whatever its length: everything else is drawn in front
  gl_Position = (worldViewProjection * vec4(position, 1.0)).xyww;
}`;

export const SKY_FRAGMENT = `
precision highp float;
varying vec3 vDirection;
uniform vec3 zenith;
uniform vec3 above;
uniform vec3 horizon;
uniform vec3 below;
uniform vec3 nadir;
uniform vec3 warmth;
void main(void) {
  vec3 d = normalize(vDirection);
  float angle = asin(clamp(d.y, -1.0, 1.0)) / 1.5707963; // -1 straight down, 1 straight up
  vec3 color = angle > 0.0
    ? mix(mix(horizon, above, smoothstep(0.0, 0.3, angle)), zenith, smoothstep(0.15, 0.9, angle))
    : mix(mix(horizon, below, smoothstep(0.0, 0.22, -angle)), nadir, smoothstep(0.1, 0.75, -angle));
  float side = max(dot(d, normalize(vec3(-0.6, 0.04, -0.8))), 0.0);
  color = mix(color, warmth, 0.4 * pow(side, 8.0));
  // Fine grain, or the gradient shows as bands
  float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
  color += (grain - 0.5) / 160.0;
  gl_FragColor = vec4(color, 1.0);
}`;

export const FLOOR_VERTEX = `
precision highp float;
attribute vec3 position;
attribute vec3 normal;
uniform mat4 world;
uniform mat4 worldViewProjection;
uniform float lower;
varying vec3 vWorld;
varying vec2 vPlace;
varying float vTop;
void main(void) {
  vWorld = (world * vec4(position, 1.0)).xyz;
  vPlace = vWorld.xz - world[3].xz;
  vTop = normal.y;
  gl_Position = worldViewProjection * vec4(position.x, position.y - lower, position.z, 1.0);
}`;

export const FLOOR_FRAGMENT = `
#extension GL_OES_standard_derivatives : enable
precision highp float;
varying vec3 vWorld;
varying vec2 vPlace;
varying float vTop;
uniform vec2 middle;
uniform vec2 halfSize;
uniform vec3 glow;
// Thin lines at whole numbers: how much of the pixel they cover, so they stay smooth at any distance
float lines(vec2 uv, float width) {
  vec2 pixel = max(fwidth(uv), vec2(0.00001));
  vec2 away = abs(uv - floor(uv + 0.5)); // from the nearest line
  vec2 from = max(away - 0.5 * pixel, vec2(-0.5 * width));
  vec2 to = min(away + 0.5 * pixel, vec2(0.5 * width));
  vec2 covered = clamp((to - from) / pixel, 0.0, 1.0);
  covered = mix(covered, vec2(width), smoothstep(0.5, 1.0, pixel)); // several lines in a pixel: their average
  return covered.x + covered.y - covered.x * covered.y;
}
void main(void) {
  if (vTop < 0.5) discard; // only the top side
  vec2 p = vPlace - middle;
  float corner = min(halfSize.x, halfSize.y) * 0.18;
  vec2 q = abs(p) - (halfSize - corner);
  float inside = -(length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - corner); // m from the edge
  if (inside < 0.0) discard;
  float far = length(p / halfSize); // 0 in the middle, 1 at the edge's middle
  float size = min(halfSize.x, halfSize.y) / 5.0; // 1 for the smallest floor
  float big = clamp(1.0 / sqrt(size), 0.2, 1.0); // a big floor is fainter
  float pool = exp(-far * far * 2.6) * 0.13 * big;
  float fade = smoothstep(0.0, 0.8, 1.0 - far);
  float grid = lines(vWorld.xz, 0.012) * 0.15;
  // Every 10 m too, on floors where those are apart enough
  grid += lines(vWorld.xz * 0.1, 0.0025) * 0.14 * smoothstep(2.0, 5.0, size);
  float edge = max(size, 1.0);
  float sharp = smoothstep(0.0, max(fwidth(inside), 0.001) * 1.5, inside); // no jagged outline
  float rim = (exp(-inside * 7.0 / edge) * 0.15 + exp(-inside * 1.3 / edge) * 0.05) * big * sharp;
  float alpha = pool + grid * fade * big + rim;
  gl_FragColor = vec4(glow, clamp(alpha, 0.0, 0.5));
}`;
