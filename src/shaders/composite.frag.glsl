varying vec2 vUv;

uniform sampler2D u_back;
uniform sampler2D u_mid;
uniform float     u_back_opacity;
uniform float     u_mid_opacity;

void main() {
  vec3 back = texture2D(u_back, vUv).rgb * u_back_opacity;
  vec3 mid  = texture2D(u_mid,  vUv).rgb * u_mid_opacity;
  // Mid layer adds light over back (additive blend for shader scenes)
  gl_FragColor = vec4(back + mid, 1.0);
}
