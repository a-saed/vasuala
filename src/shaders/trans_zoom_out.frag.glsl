varying vec2 vUv;

uniform sampler2D u_from;
uniform sampler2D u_to;
uniform float     u_progress;

void main() {
  float p  = clamp(u_progress, 0.0, 1.0);
  float sp = smoothstep(0.0, 1.0, p);

  // FROM: starts at 10x zoom (tight), zooms out to 1x (wide) — feels like pulling back
  float fromMult = 10.0 - sp * 9.0;
  vec2  fUV      = (vUv - 0.5) * fromMult + 0.5;
  bool  fOK      = all(greaterThanEqual(fUV, vec2(0.0))) && all(lessThanEqual(fUV, vec2(1.0)));
  vec3  from     = fOK ? texture2D(u_from, fUV).rgb : vec3(0.0);

  // TO: starts at 1.3x (slightly tight), fills to 1x
  float toMult = 1.3 - sp * 0.3;
  vec2  tUV    = (vUv - 0.5) * toMult + 0.5;
  bool  tOK    = all(greaterThanEqual(tUV, vec2(0.0))) && all(lessThanEqual(tUV, vec2(1.0)));
  vec3  to     = tOK ? texture2D(u_to, tUV).rgb : vec3(0.0);

  float flash = exp(-pow((p - 0.45) * 7.0, 2.0)) * 1.2;

  vec3 col = mix(from, to, smoothstep(0.3, 0.7, p)) + flash;
  gl_FragColor = vec4(clamp(col, 0.0, 2.0), 1.0);
}
