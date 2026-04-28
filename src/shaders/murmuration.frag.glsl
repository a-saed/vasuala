uniform vec3  u_color1;
uniform vec3  u_color2;
uniform float u_intensity;

varying float vSpeed;
varying float vBrightness;

void main() {
  vec2  coord = gl_PointCoord - 0.5;
  float r     = length(coord);
  if (r > 0.5) discard;

  float alpha = (1.0 - r * 2.0) * vBrightness;
  vec3  col   = mix(u_color1, u_color2, clamp(vSpeed * 0.7, 0.0, 1.0));

  gl_FragColor = vec4(col * alpha, alpha);
}
