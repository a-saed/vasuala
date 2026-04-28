varying float vBrightness;
varying float vIsCore;

uniform vec3  u_color0;
uniform vec3  u_color1;
uniform vec3  u_color2;
uniform float u_bass;
uniform float u_intensity;

void main() {
  vec2  coord = gl_PointCoord - 0.5;
  float r     = length(coord);
  if (r > 0.5) discard;

  float alpha = (1.0 - r * 2.0) * vBrightness;

  // Core: bright palette accent; arms: mid color
  vec3 col = mix(u_color1, u_color2 * (1.5 + u_bass * u_intensity * 0.6), vIsCore);

  gl_FragColor = vec4(col * alpha, alpha);
}
