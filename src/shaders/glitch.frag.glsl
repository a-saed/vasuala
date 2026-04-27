uniform float u_time;
uniform float u_bass;
uniform float u_mid;
uniform float u_high;
uniform float u_intensity;
uniform vec3 u_color0;
uniform vec3 u_color1;
uniform vec3 u_color2;

varying vec2 vUv;

float rand(vec2 co) {
  return fract(sin(dot(co, vec2(127.1, 311.7))) * 43758.5453123);
}

float noise(vec2 uv) {
  vec2 i = floor(uv);
  vec2 f = fract(uv);
  float a = rand(i);
  float b = rand(i + vec2(1.0, 0.0));
  float c = rand(i + vec2(0.0, 1.0));
  float d = rand(i + vec2(1.0, 1.0));
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(a, b, u.x) + (c - a) * u.y * (1.0 - u.x) + (d - b) * u.x * u.y;
}

vec3 palette(float t) {
  vec3 a = u_color0;
  vec3 b = u_color1;
  vec3 c = u_color2;
  if (t < 0.5) {
    return mix(a, b, t * 2.0);
  } else {
    return mix(b, c, (t - 0.5) * 2.0);
  }
}

void main() {
  vec2 uv = vUv;

  // --- Horizontal glitch bars ---
  float row = floor(uv.y * 20.0);
  float glitchStrength = u_high * u_intensity;
  float barNoise = rand(vec2(row, floor(u_time * 8.0)));
  float barActive = step(0.85, barNoise); // only some rows glitch
  float xOffset = barActive * glitchStrength * 0.1 * sin(u_time * 50.0 + row);
  uv.x += xOffset;
  uv.x = fract(uv.x); // wrap so we don't sample outside [0,1]

  // --- Chromatic aberration ---
  float aberration = u_bass * u_intensity * 0.02;
  vec2 uvR = vec2(uv.x + aberration, uv.y);
  vec2 uvG = vec2(uv.x,              uv.y);
  vec2 uvB = vec2(uv.x - aberration, uv.y);

  // Clamp to [0,1] to avoid wrap artifacts on the aberration channels
  uvR = clamp(uvR, 0.0, 1.0);
  uvB = clamp(uvB, 0.0, 1.0);

  // --- Procedural noise colour for each channel (simulates feedback / prev frame) ---
  float noiseScale = 4.0 + u_mid * 6.0;
  float timeSlice  = floor(u_time * 12.0) / 12.0; // step time so it feels digital

  float nR = noise(uvR * noiseScale + vec2(timeSlice * 3.7,  0.0));
  float nG = noise(uvG * noiseScale + vec2(0.0,              timeSlice * 2.3));
  float nB = noise(uvB * noiseScale + vec2(timeSlice * -1.9, timeSlice * 1.1));

  // Map noise to palette colours per channel
  vec3 colR = palette(nR);
  vec3 colG = palette(nG);
  vec3 colB = palette(nB);

  // Recombine RGB from the three offset samples
  vec3 color = vec3(colR.r, colG.g, colB.b);

  // --- Blend in palette based on mid energy ---
  float paletteBias = u_mid * u_intensity;
  vec3 paletteCol   = palette(noise(uv * 2.0 + u_time * 0.05));
  color = mix(color, paletteCol, paletteBias * 0.5);

  // --- Bass brightness pulse ---
  color *= 1.0 + u_bass * u_intensity * 0.6;

  // --- Scanlines ---
  float scanline = sin(vUv.y * 400.0) * 0.04;
  color -= scanline; // darken along each scanline trough

  // Subtle per-scanline flicker driven by time
  float lineFlicker = sin(vUv.y * 800.0 + u_time * 30.0) * 0.015 * u_intensity;
  color += lineFlicker;

  // --- Vignette ---
  vec2 centered = vUv * 2.0 - 1.0;
  float vignette = 1.0 - dot(centered, centered) * 0.45;
  color *= vignette;

  // --- Clamp ---
  color = clamp(color, 0.0, 1.0);

  gl_FragColor = vec4(color, 1.0);
}
