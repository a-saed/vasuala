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

#define MAX_STEPS 48
#define MAX_DIST  8.0
#define EPSILON   0.001

float smin(float a, float b, float k) {
  float h=clamp(0.5+0.5*(b-a)/k,0.0,1.0);
  return mix(b,a,h)-k*h*(1.0-h);
}
float sdSph(vec3 p, float r) { return length(p)-r; }
float sdCap(vec3 p, vec3 a, vec3 b, float r) {
  vec3 pa=p-a, ba=b-a;
  return length(pa-ba*clamp(dot(pa,ba)/dot(ba,ba),0.0,1.0))-r;
}
float sdFigure(vec3 p, float breathe, float ascent) {
  vec3 q=p-vec3(0.0,ascent,0.0); float k=0.065;
  float head  = sdSph(q-vec3(0.0,1.62,0.0), 0.21);
  float torso = sdCap(q, vec3(0.0,0.50,0.0), vec3(0.0,1.20,0.0), 0.17+breathe*0.012);
  float armL  = sdCap(q, vec3(-0.17,1.10,0.0), vec3(-0.43-breathe*0.015,0.48,0.0), 0.065);
  float armR  = sdCap(q, vec3(0.17,1.10,0.0),  vec3(0.43+breathe*0.015,0.48,0.0),  0.065);
  float legL  = sdCap(q, vec3(-0.11,0.50,0.0), vec3(-0.15,-0.52,0.0), 0.090);
  float legR  = sdCap(q, vec3(0.11,0.50,0.0),  vec3(0.15,-0.52,0.0),  0.090);
  float d=smin(head,torso,k*1.5);
  d=smin(d,armL,k); d=smin(d,armR,k);
  d=smin(d,legL,k*1.2); d=smin(d,legR,k*1.2);
  return d;
}
vec3 calcNormal(vec3 p, float breathe, float ascent) {
  vec2 e=vec2(0.001,0.0);
  return normalize(vec3(
    sdFigure(p+e.xyy,breathe,ascent)-sdFigure(p-e.xyy,breathe,ascent),
    sdFigure(p+e.yxy,breathe,ascent)-sdFigure(p-e.yxy,breathe,ascent),
    sdFigure(p+e.yyx,breathe,ascent)-sdFigure(p-e.yyx,breathe,ascent)
  ));
}

float nebulaDensity(vec3 p) {
  float d=0.0, a=0.5;
  vec3  q=p*0.9+vec3(u_time*0.008,u_time*0.004,0.0);
  for(int i=0;i<4;i++){
    d+=_smoothHash(q.xy+q.z*vec2(0.53,0.71))*a;
    q=q*2.1+vec3(5.2,1.3,9.7); a*=0.5;
  }
  return clamp(d-0.35,0.0,1.0)*1.5;
}

float starB(vec2 uv, float gs, vec2 off) {
  vec2 id=floor((uv+off)*gs); vec2 gv=fract((uv+off)*gs)-0.5;
  float r=_hash(id); if(r>0.3) return 0.0;
  float b=_hash(id+vec2(3.7,1.2));
  return smoothstep(0.02,0.0,length(gv))*b;
}

float orbGlow(vec3 p) {
  float g=0.0;
  for(int i=0;i<12;i++){
    float fi=float(i), spd=0.28+fi*0.06, r=0.38+fi*0.055, tilt=fi*0.52;
    float ang=u_time*spd+fi*2.094;
    vec3 orb=vec3(r*cos(ang), r*0.35*sin(tilt+u_time*0.09)+0.55, r*sin(ang));
    float d=length(p-orb);
    g+=0.0025/(d*d+0.0008);
  }
  return clamp(g,0.0,1.0);
}

void main() {
  vec2 uv=(vUv*2.0-1.0)*vec2(16.0/9.0,1.0);
  float breathe=sin(u_time*0.9)*0.5+0.5;
  float ascent=u_tension*0.35;
  vec3 ro=vec3(0.0,0.65+ascent*0.15,2.65);
  vec3 ta=vec3(0.0,0.55+ascent*0.15,0.0);
  vec3 fwd=normalize(ta-ro), rgt=normalize(cross(fwd,vec3(0,1,0))), up2=cross(rgt,fwd);
  vec3 rd=normalize(uv.x*rgt+uv.y*up2+2.0*fwd);

  float t=0.0; bool hit=false;
  for(int i=0;i<MAX_STEPS;i++){
    float d=sdFigure(ro+rd*t,breathe,ascent);
    if(d<EPSILON){hit=true;break;} if(t>MAX_DIST) break; t+=max(d,0.0005);
  }

  float neb1=nebulaDensity(rd*2.0), neb2=nebulaDensity(rd*3.5+vec3(1.3,0.7,0.0));
  vec3 bg=u_color0*0.05+u_color1*neb1*0.30+u_color2*neb2*0.12;
  bg+=starB(rd.xy*0.5+0.5,22.0,vec2(0.0))*u_color2*0.65;
  bg+=starB(rd.xy*0.5+0.5,14.0,vec2(0.17,0.31))*mix(u_color1,u_color2,0.5)*0.45;
  bg+=u_beatImpulse*starB(rd.xy*0.5+0.5,22.0,vec2(0.0))*u_color2*0.7;

  if(!hit){
    float orb=orbGlow(rd*2.5);
    bg+=orb*u_color2*(0.45+u_bass*u_intensity*0.5);
    gl_FragColor=vec4(clamp(bg,0.0,2.0),1.0); return;
  }

  vec3 p=ro+rd*t, n=calcNormal(p,breathe,ascent);
  vec3 lDir=normalize(vec3(0.3,1.2,0.5));
  float diff=max(0.0,dot(n,lDir))*0.4, rim=pow(1.0-max(0.0,dot(n,-rd)),2.5);
  float surf=_fbm(p.xy*6.0+u_time*0.05), orb=orbGlow(p);
  float sss=(1.0-smoothstep(0.0,0.6,t-1.5))*u_bass*u_intensity*0.5;

  vec3 col=u_color0*(0.06+diff);
  col+=u_color2*rim*(1.1+u_beatImpulse*0.9);
  col+=u_color1*surf*0.13*u_mid;
  col+=u_color2*orb*0.9;
  col+=u_color1*sss;
  col+=u_color2*u_release*0.25;
  col+=bg*0.08;
  gl_FragColor=vec4(clamp(col,0.0,2.5),1.0);
}
