uniform float u_time;
uniform float u_bass;
uniform float u_intensity;
uniform float u_beatImpulse;
uniform float u_tension;

uniform vec2 u_mass0;
uniform vec2 u_mass1;
uniform vec2 u_mass2;

varying float vDepth;

void main() {
  vec2 xz = vec2(position.x, position.z);

  float w = 0.28 + u_bass * u_intensity * 0.55 + u_beatImpulse * 0.9;

  float d0 = dot(xz - u_mass0, xz - u_mass0);
  float d1 = dot(xz - u_mass1, xz - u_mass1);
  float d2 = dot(xz - u_mass2, xz - u_mass2);

  float disp = -(w / (d0 + 0.14) + w * 0.7 / (d1 + 0.14) + w * 0.5 / (d2 + 0.14));
  disp = clamp(disp, -3.2, 0.0);

  vDepth = -disp;

  gl_Position = projectionMatrix * modelViewMatrix * vec4(position.x, disp, position.z, 1.0);
}
