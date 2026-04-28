uniform sampler2D u_posTex;
uniform sampler2D u_velTex;
uniform float     u_intensity;
uniform float     u_beatImpulse;

attribute vec2 aTexUv;

varying float vSpeed;
varying float vBrightness;

void main() {
  vec3 pos  = texture2D(u_posTex, aTexUv).xyz;
  vec3 vel  = texture2D(u_velTex, aTexUv).xyz;
  float spd = length(vel);

  vSpeed      = spd;
  vBrightness = 0.3 + spd * 0.55 + u_beatImpulse * 0.25;

  gl_Position  = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  gl_PointSize = clamp(1.5 + spd * 1.8 * u_intensity, 0.5, 6.0);
}
