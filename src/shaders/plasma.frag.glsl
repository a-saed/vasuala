varying vec2 vUv;

uniform float u_time;
uniform float u_bass;
uniform float u_mid;
uniform float u_high;
uniform float u_intensity;
uniform float u_beatImpulse;
uniform vec3 u_color0;
uniform vec3 u_color1;
uniform vec3 u_color2;

void main() {
  vec2 p = vUv * 2.0 - 1.0;

  float speed  = u_time * (0.35 + u_mid * 1.8);
  float scale  = 1.0 + u_bass * u_intensity * 2.5 + u_beatImpulse * 1.5;

  // Layered oscillating fields — classic plasma formula
  float v1 = sin(p.x * 4.0 * scale + speed);
  float v2 = sin(p.y * 4.0 * scale + speed * 1.27);
  float v3 = sin((p.x + p.y) * 3.5 * scale + speed * 0.74);
  float v4 = sin(length(p) * 6.0 * scale - speed * 1.9);
  float v5 = sin(p.x * 2.1 + sin(p.y * 3.3 + speed) * 1.4);

  float plasma = (v1 + v2 + v3 + v4 + v5) * 0.1 + 0.5;

  // High-frequency shimmer
  float shimmer = sin(p.x * 22.0 + speed * 3.1) * sin(p.y * 22.0 + speed * 2.3);
  plasma += shimmer * u_high * u_intensity * 0.12;
  plasma  = clamp(plasma, 0.0, 1.0);

  // Three-stop color gradient
  vec3 col;
  if (plasma < 0.5) {
    col = mix(u_color0, u_color1, plasma * 2.0);
  } else {
    col = mix(u_color1, u_color2, (plasma - 0.5) * 2.0);
  }

  // Beat flash
  col += u_beatImpulse * u_color2 * 0.3;

  // Bass brightness
  col *= 0.75 + u_bass * u_intensity * 0.9;

  col = clamp(col, 0.0, 2.5);
  gl_FragColor = vec4(col, 1.0);
}
