#include "./utils.glsl"

varying vec2 vUv;

uniform sampler2D u_from;
uniform sampler2D u_to;
uniform float     u_progress;

void main() {
  float p = clamp(u_progress, 0.0, 1.0);

  // Each pixel dissolves at a random time based on its UV hash
  float threshold = _hash(vUv * 317.0);

  // Near threshold: pixel briefly scatters spatially (sand-washing effect)
  float scatterT = smoothstep(threshold - 0.12, threshold + 0.12, p);
  vec2  drift    = vec2(
    _hash(vUv * 150.0) - 0.5,
    _hash(vUv * 150.0 + vec2(0.5, 0.5)) - 0.5
  );
  vec2 fromUV = clamp(vUv + drift * 0.04 * scatterT * (1.0 - scatterT) * 4.0, 0.0, 1.0);

  vec3 from = texture2D(u_from, fromUV).rgb;
  vec3 to   = texture2D(u_to,   vUv).rgb;

  float t   = smoothstep(threshold - 0.06, threshold + 0.06, p);
  vec3  col = mix(from, to, t);
  gl_FragColor = vec4(col, 1.0);
}
