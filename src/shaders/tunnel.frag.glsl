varying vec2 vUv;

uniform float u_time;
uniform float u_bass;
uniform float u_mid;
uniform float u_high;
uniform float u_intensity;
uniform vec3 u_color0;
uniform vec3 u_color1;
uniform vec3 u_color2;

void main() {
  vec2 p = vUv * 2.0 - 1.0;

  float dist  = length(p);
  float angle = atan(p.y, p.x);

  // Tunnel depth rings rushing toward viewer, bass pumps speed
  float tunnel = fract(
    1.0 / (dist + 0.01) * 0.1
    + u_time * (0.2 + u_bass * u_intensity * 0.5)
  );

  // Rotational spin accelerated by mid
  float spin = angle / (3.14159 * 2.0)
             + u_time * 0.1 * (1.0 + u_mid * u_intensity);

  // Combine angular and depth bands
  float bands = fract(spin * 8.0 + tunnel * 3.0);

  // --- colour mixing ---
  // lower bands  -> shadow colour
  // middle bands -> mid colour
  // upper bands  -> highlight colour
  vec3 col;
  if (bands < 0.5) {
    col = mix(u_color0, u_color1, bands * 2.0);
  } else {
    col = mix(u_color1, u_color2, (bands - 0.5) * 2.0);
  }

  // Extra warmth from tunnel depth value
  col = mix(col, u_color2, tunnel * 0.25 * u_intensity);

  // Bass brightness pulse
  col *= 1.0 + u_bass * u_intensity * 0.5;

  // High-frequency shimmer on the ring edges
  col += u_high * u_intensity * 0.15 * u_color2
       * step(0.48, fract(tunnel * 12.0));

  // Vignette — darken towards edges, brighter center on beat
  float vignette = 1.0 - dist * (0.5 - u_bass * u_intensity * 0.15);
  col *= vignette;

  // Clamp to avoid blown-out whites while keeping HDR feel
  col = clamp(col, 0.0, 2.0);

  gl_FragColor = vec4(col, 1.0);
}
