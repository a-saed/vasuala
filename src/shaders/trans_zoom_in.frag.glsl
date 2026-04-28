varying vec2 vUv;

uniform sampler2D u_from;
uniform sampler2D u_to;
uniform float     u_progress;

void main() {
  float p  = clamp(u_progress, 0.0, 1.0);
  float sp = smoothstep(0.0, 1.0, p);

  // FROM: zooms in — UV mult increases (1x→10x), showing shrinking center crop
  float fromMult = 1.0 + sp * 9.0;
  vec2  fUV      = (vUv - 0.5) * fromMult + 0.5;
  bool  fOK      = all(greaterThanEqual(fUV, vec2(0.0))) && all(lessThanEqual(fUV, vec2(1.0)));
  vec3  from     = fOK ? texture2D(u_from, fUV).rgb : vec3(0.0);

  // TO: zooms out — UV mult decreases (10x→1x), emerging from center
  float toMult = 10.0 - sp * 9.0;
  vec2  tUV    = (vUv - 0.5) * toMult + 0.5;
  bool  tOK    = all(greaterThanEqual(tUV, vec2(0.0))) && all(lessThanEqual(tUV, vec2(1.0)));
  vec3  to     = tOK ? texture2D(u_to, tUV).rgb : vec3(0.0);

  // Flash at midpoint
  float flash = exp(-pow((p - 0.5) * 7.0, 2.0)) * 1.5;

  vec3 col = mix(from, to, smoothstep(0.35, 0.65, p)) + flash;
  gl_FragColor = vec4(clamp(col, 0.0, 2.0), 1.0);
}
