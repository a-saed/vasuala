varying vec2 vUv;

uniform float u_time;
uniform float u_bass;
uniform float u_mid;
uniform float u_high;
uniform float u_intensity;
uniform float u_beatImpulse;
uniform float u_tension;
uniform float u_release;
uniform vec3  u_color0;
uniform vec3  u_color1;
uniform vec3  u_color2;

void main() {
  vec2 p = vUv * 2.0 - 1.0;

  float bass = u_bass * u_intensity;
  float mid  = u_mid  * u_intensity;
  float high = u_high * u_intensity;
  float spd  = u_time * (0.16 + u_tension * 0.10);

  float totalCol = 0.0;

  for (float i = 0.0; i < 5.0; i++) {
    float fi    = i / 4.0;
    float phase = i * 1.31 + spd * (1.0 + i * 0.22);

    // Ribbon center oscillates slowly
    float cx = sin(phase * 0.68 + i * 0.9) * 0.72;

    // Ribbon edges ripple from audio
    float waveX = sin(p.y * (3.1 + i * 0.85) + phase) * (0.085 + bass * 0.13);
    waveX      += sin(p.y * (6.2 + i * 1.30) + phase * 1.8) * (0.032 + high * 0.065);

    float dist   = abs(p.x - cx - waveX);
    float ribbon = exp(-dist * dist * (7.5 + mid * 5.5));

    // Vertical fade: bright middle, fades at top and bottom
    float yFade = smoothstep(-1.1, -0.1, p.y) * smoothstep(1.3, 0.4, p.y);

    totalCol += ribbon * yFade * (0.55 + fi * 0.45);
  }

  totalCol  = clamp(totalCol, 0.0, 1.0);
  totalCol *= 1.0 + u_beatImpulse * 0.65;
  totalCol *= 1.0 + u_release * 0.45;

  // Color: vertical gradient from color1 (bottom) to color2 (top)
  float yT      = p.y * 0.5 + 0.5 + sin(u_time * 0.28) * 0.12;
  vec3 auroraCol = mix(u_color1, u_color2, clamp(yT, 0.0, 1.0));

  vec3 col = u_color0 * 0.018 + auroraCol * totalCol;
  col = clamp(col, 0.0, 2.0);
  gl_FragColor = vec4(col, 1.0);
}
