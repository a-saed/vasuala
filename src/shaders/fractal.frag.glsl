varying vec2 vUv;

uniform float u_time;
uniform float u_bass;
uniform float u_mid;
uniform float u_intensity;
uniform float u_beatImpulse;
uniform float u_tension;
uniform float u_release;
uniform vec3  u_color0;
uniform vec3  u_color1;
uniform vec3  u_color2;

#define MAX_ITER 90

void main() {
  vec2 uv = vUv * 2.0 - 1.0;

  // Target: classic Mandelbrot region near the spiral
  vec2 target = vec2(-0.745428, 0.113009);

  // Zoom in with tension; beat causes a brief zoom-out
  float zoom = pow(2.0, -0.8 - u_tension * 5.0 - u_time * 0.04);
  zoom *= 1.0 + u_beatImpulse * 2.5;

  vec2 c = uv * zoom + target;
  vec2 z = vec2(0.0);

  float iter = 0.0;
  for (int i = 0; i < MAX_ITER; i++) {
    if (dot(z, z) > 4.0) break;
    z     = vec2(z.x * z.x - z.y * z.y, 2.0 * z.x * z.y) + c;
    iter += 1.0;
  }

  // Interior: solid dark
  if (iter >= float(MAX_ITER)) {
    gl_FragColor = vec4(u_color0 * 0.03, 1.0);
    return;
  }

  // Smooth iteration count
  float smooth_ = iter - log2(max(1.0, log2(dot(z, z)))) + 4.0;
  float t = clamp(smooth_ / float(MAX_ITER), 0.0, 1.0);

  // Cycle through palette with a slow time-driven phase
  float cycle = fract(t * 4.0 + u_time * 0.06 + u_bass * u_intensity * 0.3);
  vec3 col;
  if (cycle < 0.5) {
    col = mix(u_color0, u_color1, cycle * 2.0);
  } else {
    col = mix(u_color1, u_color2, (cycle - 0.5) * 2.0);
  }

  col *= 0.7 + u_bass * u_intensity * 0.7;
  col += u_beatImpulse * u_color2 * t * 0.7;
  col += u_release     * u_color2 * t * 0.4;

  col = clamp(col, 0.0, 2.5);
  gl_FragColor = vec4(col, 1.0);
}
