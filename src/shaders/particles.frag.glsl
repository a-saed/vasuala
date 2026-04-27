varying float vBrightness;

uniform vec3 u_color1;
uniform vec3 u_color2;

void main() {
  vec2 coord = gl_PointCoord * 2.0 - 1.0;
  float r = dot(coord, coord);

  if (r > 1.0) discard;

  float alpha = 1.0 - sqrt(r);

  vec3 color = mix(u_color1, u_color2, vBrightness);

  gl_FragColor = vec4(color, alpha * vBrightness);
}
