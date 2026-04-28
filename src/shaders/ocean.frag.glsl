varying vec2 vUv;

uniform float u_time;
uniform float u_bass;
uniform float u_high;
uniform float u_intensity;
uniform float u_beatImpulse;
uniform float u_tension;
uniform vec3  u_color0;
uniform vec3  u_color1;
uniform vec3  u_color2;

// Returns vec3(dY/dx, height, dY/dz) for one Gerstner wave
vec3 gerstner(vec2 p, vec2 dir, float amp, float wl, float spd, float t) {
  float k   = 6.28318 / wl;
  float w   = sqrt(9.81 * k);
  float phi = k * dot(dir, p) - w * t * spd;
  float c   = cos(phi), s = sin(phi);
  return vec3(k * amp * dir.x * c, amp * s, k * amp * dir.y * c);
}

void main() {
  vec2 ndc = vUv * 2.0 - 1.0;
  ndc.x   *= 16.0 / 9.0;

  // Camera at eye level, looking toward horizon
  vec3 ro = vec3(0.0, 0.5 + u_bass * u_intensity * 0.25, 0.0);
  vec3 rd = normalize(vec3(ndc.x * 0.65, ndc.y - 0.12, -1.0));

  // Sky for upward rays
  if (rd.y >= -0.01) {
    float skyT = clamp((ndc.y + 0.12) / 1.0, 0.0, 1.0);
    vec3  sky  = mix(u_color1 * 0.12, u_color0 * 0.04, pow(skyT, 0.6));
    // Moon
    float moonD = length(vec2(ndc.x - 0.25, ndc.y - 0.55));
    sky += exp(-moonD * moonD * 180.0) * u_color2 * 1.8;
    // Stars
    float starVal = step(0.965, sin(ndc.x * 137.3 + 7.1) * sin(ndc.y * 179.4 + 3.3));
    sky += starVal * u_color2 * 0.4 * (1.0 - skyT);
    gl_FragColor = vec4(clamp(sky, 0.0, 2.0), 1.0);
    return;
  }

  // Intersect ray with y=0 plane
  float t0 = clamp(-ro.y / rd.y, 0.1, 80.0);
  vec2 wXZ = ro.xz + rd.xz * t0;

  // 4 Gerstner waves at different directions/scales
  float wt   = u_time * (0.9 + u_tension * 0.25);
  float bass = u_bass * u_intensity;
  vec3 w1 = gerstner(wXZ, normalize(vec2(1.0,  0.2)),  0.11 * (1.0 + bass),                               5.5, 1.0,  wt);
  vec3 w2 = gerstner(wXZ, normalize(vec2(-0.7, 0.7)),  0.08,                                               3.8, 1.1,  wt);
  vec3 w3 = gerstner(wXZ, normalize(vec2(0.4, -0.9)),  0.055 * (1.0 + u_high * u_intensity * 0.6),        2.2, 1.25, wt);
  vec3 w4 = gerstner(wXZ, normalize(vec2(0.2,  1.0)),  0.04,                                               7.5, 0.75, wt);

  float height = w1.y + w2.y + w3.y + w4.y;
  float dX     = w1.x + w2.x + w3.x + w4.x;
  float dZ     = w1.z + w2.z + w3.z + w4.z;
  vec3  normal = normalize(vec3(-dX * 0.5, 1.0, -dZ * 0.5));

  // Depth fog based on distance
  float fog    = exp(-t0 * 0.035);
  float depth  = clamp(height * 0.6 + 0.5, 0.0, 1.0);

  // Water base color
  vec3 waterCol = mix(u_color0, u_color1 * 0.35, depth) * fog;

  // Specular (moon/sun)
  vec3  lDir    = normalize(vec3(0.4, 1.8, -0.3));
  float spec    = pow(max(0.0, dot(reflect(-lDir, normal), -rd)), 35.0);
  waterCol     += u_color2 * spec * (0.9 + u_high * u_intensity * 0.5) * fog;

  // Moonlight streak along reflection axis
  float streak = exp(-abs(wXZ.x) * abs(wXZ.x) * 0.04) * exp(-t0 * 0.02) * 0.25;
  waterCol     += u_color2 * streak;

  // Wave crests: whitecaps
  float crest   = smoothstep(0.18, 0.28, height);
  waterCol      = mix(waterCol, u_color2 * 0.7 * fog, crest * 0.35);

  // Beat: brief flash
  waterCol += u_beatImpulse * u_color2 * 0.18 * fog;

  gl_FragColor = vec4(clamp(waterCol, 0.0, 2.0), 1.0);
}
