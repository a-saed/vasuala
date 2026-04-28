#include "./utils.glsl"

varying vec2 vUv;

uniform sampler2D u_from;
uniform sampler2D u_to;
uniform float     u_progress;

void main() {
  float p  = clamp(u_progress, 0.0, 1.0);

  // Voronoi-style cell grid (each cell is a fragment)
  float cellSize = 0.09;
  vec2  gridUV   = vUv / cellSize;
  vec2  cellId   = floor(gridUV);

  // Per-cell random displacement direction and break timing
  float rAngle = _hash(cellId) * 6.2832;
  vec2  dir    = vec2(cos(rAngle), sin(rAngle));
  float t0     = _hash(cellId + vec2(7.3, 2.1)) * 0.45;
  float cp     = clamp((p - t0) / max(1.0 - t0, 0.01), 0.0, 1.0);
  float disp   = cp * cp * 1.6;

  // Reconstruct FROM pixel at this displaced position
  vec2 fromUV = vUv - dir * disp;
  bool fromOK = all(greaterThanEqual(fromUV, vec2(0.0))) && all(lessThanEqual(fromUV, vec2(1.0)));
  vec3 from   = fromOK ? texture2D(u_from, fromUV).rgb * (1.0 - cp * 0.7) : vec3(0.0);

  vec3 to = texture2D(u_to, vUv).rgb;

  // Crack glow: bright edges between cells, peaks as cracks open
  vec2 fracUV  = fract(gridUV) - 0.5;
  float crack  = 1.0 - smoothstep(0.0, 0.06, min(abs(fracUV.x), abs(fracUV.y)));
  float crackG = crack * sin(p * 3.14159) * 2.0;

  float showFrom = fromOK ? (1.0 - cp * 0.9) : 0.0;
  vec3 col = mix(to, from, showFrom) + crackG;
  gl_FragColor = vec4(clamp(col, 0.0, 2.0), 1.0);
}
