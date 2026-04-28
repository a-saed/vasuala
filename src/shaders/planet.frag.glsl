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

#define MAX_STEPS 52
#define MAX_DIST  6.0
#define EPSILON   0.002

float sdPlanet(vec3 p) {
  float base=length(p)-0.80;
  vec3 n=normalize(p);
  float terrain=_fbm(n.xy*4.2+n.z*2.1+u_time*0.004)*0.055;
  float c1=length(p-normalize(vec3(0.3,0.7,0.5))*0.82)-0.10;
  float c2=length(p-normalize(vec3(-0.5,0.3,0.6))*0.82)-0.08;
  float c3=length(p-normalize(vec3(0.1,-0.6,0.7))*0.82)-0.06;
  float surf=base+terrain;
  surf=max(surf,-c1*0.6); surf=max(surf,-c2*0.6); surf=max(surf,-c3*0.6);
  return surf;
}

vec3 calcNormal(vec3 p) {
  vec2 e=vec2(0.002,0.0);
  return normalize(vec3(
    sdPlanet(p+e.xyy)-sdPlanet(p-e.xyy),
    sdPlanet(p+e.yxy)-sdPlanet(p-e.yxy),
    sdPlanet(p+e.yyx)-sdPlanet(p-e.yyx)
  ));
}

float star(vec2 uv, float gs, vec2 off) {
  vec2 id=floor((uv+off)*gs); vec2 gv=fract((uv+off)*gs)-0.5;
  float r=_hash(id); if(r>0.3) return 0.0;
  float b=_hash(id+vec2(3.7,1.2));
  return smoothstep(0.022,0.0,length(gv))*b;
}

void main() {
  vec2 uv=(vUv*2.0-1.0)*vec2(16.0/9.0,1.0);
  float camAngle=u_time*(0.035+u_tension*0.055);
  vec3 ro=vec3(sin(camAngle)*1.85,0.38,cos(camAngle)*1.85);
  vec3 ta=vec3(0.0);
  vec3 fwd=normalize(ta-ro), rgt=normalize(cross(fwd,vec3(0,1,0))), up2=cross(rgt,fwd);
  vec3 rd=normalize(uv.x*rgt+uv.y*up2+2.0*fwd);

  float t=0.0; bool hit=false;
  for(int i=0;i<MAX_STEPS;i++){
    float d=sdPlanet(ro+rd*t);
    if(d<EPSILON){hit=true;break;} if(t>MAX_DIST) break; t+=max(d,0.002);
  }

  vec3 bg=u_color0*0.03;
  bg+=star(vUv,25.0,vec2(0.0))*u_color2*0.7;
  bg+=star(vUv,14.0,vec2(0.23,0.0))*mix(u_color1,u_color2,0.5)*0.45;

  if(!hit){
    vec3 oc=ro;
    float b2=dot(oc,rd), c=dot(oc,oc)-0.94*0.94, disc=b2*b2-c;
    if(disc>0.0){
      float at=-b2-sqrt(disc);
      if(at>0.0){
        vec3 ap=ro+rd*at;
        float edge=1.0-dot(normalize(ap),-rd);
        bg+=u_color2*pow(max(edge,0.0),2.5)*0.9;
      }
    }
    gl_FragColor=vec4(clamp(bg,0.0,2.0),1.0); return;
  }

  vec3 p=ro+rd*t, n=calcNormal(p);
  vec3 lDir=normalize(vec3(1.0,0.4,0.3));
  float diff=max(0.0,dot(n,lDir)), spec=pow(max(0.0,dot(reflect(-lDir,n),-rd)),7.0);
  float height=_fbm(normalize(p).xy*4.2)*0.5+0.5;
  vec3 surfC=mix(u_color1,u_color2,height);
  float bass = u_bass * u_intensity;
  vec3 col=surfC*(0.05+diff*0.7)+u_color2*spec*(0.3+bass*0.4);
  col+=u_color2*bass*0.15; // bass inner glow on surface
  col+=u_beatImpulse*u_color2*spec*0.6;
  col+=u_tension*u_color1*0.12;
  gl_FragColor=vec4(clamp(col,0.0,2.5),1.0);
}
