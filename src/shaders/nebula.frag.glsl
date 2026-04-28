#include "./utils.glsl"

varying vec2 vUv;
uniform float u_time;
uniform float u_bass;
uniform float u_intensity;
uniform float u_beatImpulse;
uniform float u_tension;
uniform float u_release;
uniform vec3  u_color0;
uniform vec3  u_color1;
uniform vec3  u_color2;

float cloudDensity(vec3 p) {
  float d=0.0, a=0.5;
  vec3 q=p;
  for(int i=0;i<5;i++){
    d+=_smoothHash(q.xy+q.z*vec2(0.53,0.71))*a;
    q=q*2.0+vec3(5.2,1.3,9.7); a*=0.5;
  }
  return clamp(d-0.32,0.0,1.0)*1.6;
}

float star(vec2 uv, float gs, vec2 off) {
  vec2 id=floor((uv+off)*gs); vec2 gv=fract((uv+off)*gs)-0.5;
  float r=_hash(id); if(r>0.28) return 0.0;
  float b=_hash(id+vec2(3.7,1.2));
  return smoothstep(0.020,0.0,length(gv))*b;
}

void main() {
  vec2 uv=vUv*2.0-1.0;
  float speed=0.07+u_bass*u_intensity*0.09+u_tension*0.04;
  float camZ=u_time*speed;
  vec3 ro=vec3(uv*0.28,camZ);
  vec3 rd=normalize(vec3(uv,1.0));

  vec3 nebCol=vec3(0.0);
  float alpha=0.0;
  float stepSz=0.42;

  for(int i=0;i<8;i++){
    if(alpha>=0.93) break;
    float tt=float(i)*stepSz+0.25;
    vec3 p=ro+rd*tt;
    float den=cloudDensity(p*0.55);
    if(den<0.015) continue;
    float t=float(i)/7.0;
    float noiseT=_smoothHash(p.xy+p.z*0.5);
    vec3 sCol=mix(u_color1,u_color2,t+noiseT*0.35)*den;
    float absorb=(1.0-alpha);
    nebCol+=sCol*absorb*0.55;
    alpha+=den*absorb*0.28;
  }

  float starVis=1.0-alpha;
  vec3 bg=u_color0*0.03;
  bg+=star(vUv,22.0,vec2(0.0))*u_color2*0.75*starVis;
  bg+=star(vUv,14.0,vec2(0.17,0.31))*mix(u_color1,u_color2,0.5)*0.55*starVis;

  vec3 col=bg+nebCol;
  col*=1.0+u_beatImpulse*0.35;
  col+=u_release*u_color2*alpha*0.28;
  gl_FragColor=vec4(clamp(col,0.0,2.0),1.0);
}
