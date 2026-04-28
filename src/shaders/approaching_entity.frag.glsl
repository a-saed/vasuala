#include "./utils.glsl"

varying vec2 vUv;
uniform float u_time;
uniform float u_bass;
uniform float u_mid;
uniform float u_intensity;
uniform float u_beatImpulse;
uniform float u_tension;
uniform float u_release;
uniform vec3  u_color0;
uniform vec3  u_color1;
uniform vec3  u_color2;

#define MAX_STEPS 60
#define MAX_DIST  22.0
#define EPSILON   0.003

float smin(float a, float b, float k) {
  float h=clamp(0.5+0.5*(b-a)/k,0.0,1.0);
  return mix(b,a,h)-k*h*(1.0-h);
}
float sdSph(vec3 p, float r) { return length(p)-r; }
float sdCap(vec3 p, vec3 a, vec3 b, float r) {
  vec3 pa=p-a, ba=b-a;
  return length(pa-ba*clamp(dot(pa,ba)/dot(ba,ba),0.0,1.0))-r;
}

float sdEntity(vec3 p) {
  vec3 q=p+vec3(sin(p.y*1.5+u_time*0.7)*0.10*(1.0+u_bass*u_intensity*0.4),
                sin(p.z*1.3+u_time*0.5)*0.08,
                sin(p.x*1.8+u_time*0.6)*0.09);
  float breathe=sin(u_time*1.1)*0.03+u_bass*u_intensity*0.04;
  float d=sdSph(q,0.20+breathe);
  for(int i=0;i<6;i++){
    float fi=float(i);
    float ang=fi*1.0472+u_time*(0.17+fi*0.04);
    float len=0.28+sin(u_time*0.38+fi*1.1)*0.08;
    float rad=0.052+sin(u_time*0.55+fi*0.7)*0.014;
    vec3 dir=normalize(vec3(cos(ang)*0.78,sin(fi*0.52+u_time*0.11)*0.52,sin(ang)*0.78));
    d=smin(d,sdCap(q,vec3(0.0),dir*len,rad),0.07);
  }
  return d;
}

vec3 calcNormalE(vec3 p) {
  vec2 e=vec2(0.003,0.0);
  return normalize(vec3(
    sdEntity(p+e.xyy)-sdEntity(p-e.xyy),
    sdEntity(p+e.yxy)-sdEntity(p-e.yxy),
    sdEntity(p+e.yyx)-sdEntity(p-e.yyx)
  ));
}

float entityZ(float t) {
  float lt=fract(t/40.0);
  if(lt<0.42) return mix(-16.0,-0.2,smoothstep(0.0,0.42,lt));
  if(lt<0.52) return -0.2;
  if(lt<0.90) return mix(-0.2,-16.0,smoothstep(0.52,0.90,lt));
  return -16.0;
}

float star(vec2 uv, float gs, vec2 off) {
  vec2 id=floor((uv+off)*gs); vec2 gv=fract((uv+off)*gs)-0.5;
  float r=_hash(id); if(r>0.3) return 0.0;
  float b=_hash(id+vec2(3.7,1.2));
  return smoothstep(0.020,0.0,length(gv))*b;
}

void main() {
  vec2 uv=(vUv*2.0-1.0)*vec2(16.0/9.0,1.0);
  float ez=entityZ(u_time)+u_beatImpulse*0.7;
  vec3 eOff=vec3(sin(u_time*0.07)*0.18,sin(u_time*0.05)*0.14,ez);
  vec3 ro=vec3(0.0,0.0,0.5);
  vec3 rd=normalize(vec3(uv,-1.6));

  float t=0.0; bool hit=false;
  for(int i=0;i<MAX_STEPS;i++){
    float d=sdEntity(ro+rd*t-eOff);
    if(d<EPSILON){hit=true;break;} if(t>MAX_DIST) break; t+=max(d,0.005);
  }

  vec3 bg=u_color0*0.02;
  bg+=star(vUv,24.0,vec2(0.0))*u_color1*0.38;
  bg+=star(vUv,15.0,vec2(0.17,0.31))*u_color2*0.48;

  if(!hit){
    vec3 probe=ro+rd*clamp(-eOff.z+0.5,1.0,12.0)-eOff;
    float haze=0.06/(sdEntity(probe)+0.08);
    bg+=u_color2*clamp(haze,0.0,0.45)*(0.3+u_bass*u_intensity*0.4);
    gl_FragColor=vec4(clamp(bg,0.0,2.0),1.0); return;
  }

  vec3 p=ro+rd*t-eOff, n=calcNormalE(p);
  float rim=pow(1.0-max(0.0,dot(n,-rd)),2.0);
  float fresnel=pow(1.0-max(0.0,dot(n,-rd)),3.5);
  float surf=_fbm(p.xy*5.0+u_time*0.07);

  vec3 col=u_color0*0.05;
  col+=u_color1*(0.18+surf*0.28);
  col+=u_color2*rim*(1.2+u_beatImpulse*1.0);
  col+=u_color2*fresnel*0.55;
  col+=u_color2*u_bass*u_intensity*0.35;
  col+=u_color2*u_release*0.28;
  gl_FragColor=vec4(clamp(col,0.0,2.5),1.0);
}
