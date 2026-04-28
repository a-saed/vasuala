#include "./utils.glsl"

varying vec2 vUv;

uniform sampler2D u_from;
uniform sampler2D u_to;
uniform float     u_progress;

void main() {
  float p  = clamp(u_progress, 0.0, 1.0);
  float sp = smoothstep(0.0, 1.0, p);

  // Domain warp intensity peaks at midpoint — space distorts as scenes cross
  float warpStrength = sin(sp * 3.14159) * 0.18;

  vec2 fromUV = clamp(domainWarp(vUv * 3.0, warpStrength) / 3.0, 0.0, 1.0);

  vec2 toNoiseIn = vUv * 3.0 + vec2(5.1, 6.9);
  vec2 toWarped  = domainWarp(toNoiseIn, warpStrength);
  vec2 toUV      = clamp(vUv + (toWarped - toNoiseIn) / 3.0, 0.0, 1.0);

  vec3 from = texture2D(u_from, fromUV).rgb;
  vec3 to   = texture2D(u_to,   toUV).rgb;

  float flash = sin(sp * 3.14159) * 0.25;
  vec3  col   = mix(from, to, sp) + flash;
  gl_FragColor = vec4(clamp(col, 0.0, 2.0), 1.0);
}
