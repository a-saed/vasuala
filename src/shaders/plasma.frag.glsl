#include "./utils.glsl"

uniform sampler2D u_prevFrame;
uniform float     u_feedback;
uniform float u_drift_mid;

varying vec2 vUv;

uniform float u_time;
uniform float u_bass;
uniform float u_mid;
uniform float u_high;
uniform float u_intensity;
uniform float u_beatImpulse;
uniform float u_tension;
uniform float u_release;
uniform vec3 u_color0;
uniform vec3 u_color1;
uniform vec3 u_color2;

void main() {
  vec2 p = vUv * 2.0 - 1.0;

  // Domain warp increases with tension (buildup = more complex patterns)
  float warpStrength = 0.3 + u_drift_mid * 0.9 + u_tension * 0.9 + u_release * 0.6;
  vec2 wp = domainWarp(p * 1.5 + u_time * 0.05, warpStrength);

  float speed = u_time * (0.35 + u_mid * 1.8);
  float scale = 1.0 + u_bass * u_intensity * 2.5 + u_beatImpulse * 1.5;

  float v1 = sin(wp.x * 4.0 * scale + speed);
  float v2 = sin(wp.y * 4.0 * scale + speed * 1.27);
  float v3 = sin((wp.x + wp.y) * 3.5 * scale + speed * 0.74);
  float v4 = sin(length(wp) * 6.0 * scale - speed * 1.9);
  float v5 = sin(wp.x * 2.1 + sin(wp.y * 3.3 + speed) * 1.4);

  float plasma = (v1 + v2 + v3 + v4 + v5) * 0.1 + 0.5;

  float shimmer = sin(wp.x * 22.0 + speed * 3.1) * sin(wp.y * 22.0 + speed * 2.3);
  plasma += shimmer * u_high * u_intensity * 0.12;
  plasma  = clamp(plasma, 0.0, 1.0);

  vec3 col;
  if (plasma < 0.5) {
    col = mix(u_color0, u_color1, plasma * 2.0);
  } else {
    col = mix(u_color1, u_color2, (plasma - 0.5) * 2.0);
  }

  col += u_beatImpulse * u_color2 * 0.3;
  col += u_release * u_color2 * 0.2;
  col *= 0.75 + u_bass * u_intensity * 0.9;
  col  = clamp(col, 0.0, 2.5);
  // Feedback: blend in previous frame with subtle UV drift
  vec2 feedUv = (vUv - 0.5) * (1.0 - 0.004 - u_bass * 0.002) + 0.5;
  feedUv     += vec2(sin(vUv.y * 8.0 + u_time * 0.3) * 0.0008, 0.0);
  feedUv      = clamp(feedUv, 0.0, 1.0);
  vec3 prev   = texture2D(u_prevFrame, feedUv).rgb;

  // Beat/drop resets feedback to keep things fresh
  float fbAmt = u_feedback * (1.0 - u_beatImpulse * 0.6) * (1.0 - u_release * 0.4);
  col = mix(col, prev, clamp(fbAmt, 0.0, 0.92));

  gl_FragColor = vec4(col, 1.0);
}
