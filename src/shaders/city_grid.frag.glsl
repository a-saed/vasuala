#include "./utils.glsl"

varying vec2 vUv;

uniform float u_time;
uniform float u_bass;
uniform float u_intensity;
uniform float u_beatImpulse;
uniform float u_tension;
uniform vec3  u_color0;
uniform vec3  u_color1;
uniform vec3  u_color2;

void main() {
  // Camera descends over time — fract wraps it so it resets to high altitude
  float altitude = fract(u_time * 0.012);  // 0 = high, 1 = near street
  float zoom     = 1.0 + altitude * 9.0;   // zoom in as we descend

  // Tension = denser city
  float gridScale = (4.5 + u_tension * 3.5) * zoom;

  // Zoom toward center
  vec2 uv     = (vUv - 0.5) / zoom + 0.5;
  vec2 scaled = uv * gridScale;
  vec2 blockId = floor(scaled);
  vec2 blockUV = fract(scaled);

  // Street seams: 11% of block width
  float sw       = 0.11;
  bool  onStreet = (blockUV.x < sw || blockUV.y < sw);

  // Building UV — normalized (0,0) to (1,1) within non-street area
  vec2 bUV = clamp((blockUV - sw) / (1.0 - sw), 0.0, 1.0);

  // Per-block randomness
  float buildSeed = _hash(blockId);

  // Windows: 7x7 grid within building face
  vec2  winId  = floor(bUV * 7.0);
  vec2  winUV  = fract(bUV * 7.0);
  float winFrame = step(0.12, winUV.x) * step(winUV.x, 0.88)
                 * step(0.12, winUV.y) * step(winUV.y, 0.88);
  float winOn   = step(0.38, _hash(winId + blockId * 7.0 + vec2(0.5)));
  // Windows blink slowly — each has a random cycle
  float blinkRate = _hash(winId + blockId * 100.0) * 1.5 + 0.3;
  float winBlink  = step(0.0, sin(_hash(winId + blockId * 77.0) * 31.4 + u_time * blinkRate));
  float winLit    = winFrame * winOn * winBlink;

  // Building brightness from seed
  float bBright = 0.12 + buildSeed * 0.20;

  // Beat: random district lights up
  float districtSeed = _hash(floor(blockId / 4.0) + vec2(3.1, 1.7));
  float beatFlash    = u_beatImpulse * step(0.55, districtSeed) * 1.8;

  // Compose
  vec3 buildCol  = u_color1 * bBright + u_color2 * (winLit * 0.75 + beatFlash);
  buildCol      += u_bass * u_intensity * u_color2 * winLit * 0.3;
  vec3 streetCol = u_color0 * 0.015;

  vec3 col = mix(buildCol, streetCol, float(onStreet));
  gl_FragColor = vec4(clamp(col, 0.0, 2.0), 1.0);
}
