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

float star(vec2 uv, float gs, vec2 off) {
  vec2 id=floor((uv+off)*gs); vec2 gv=fract((uv+off)*gs)-0.5;
  float r=_hash(id); if(r>0.35) return 0.0;
  float b=_hash(id+vec2(3.7,1.2));
  return smoothstep(0.022,0.0,length(gv))*b;
}

void main() {
  vec2 p=vUv*2.0-1.0; p.x*=16.0/9.0;
  float dist=length(p);
  float eventHorizon=0.12, photonSphere=0.17;

  float lensStr=clamp(0.35/(dist*dist+0.02),0.0,3.0);
  vec2 bentDir=normalize(-p+vec2(0.00001));
  vec2 bentUV=p+bentDir*lensStr*0.10;
  vec2 starUV=bentUV*0.5+0.5;

  float stars=star(starUV,22.0,vec2(0.0))*0.9+star(starUV,14.0,vec2(0.13,0.27))*0.5;

  float ringDist=abs(dist-photonSphere*1.1);
  float ringSharpness = 600.0 + u_tension * 800.0; // tension tightens the ring
  float eRing=exp(-ringDist*ringDist*ringSharpness)*1.8;
  eRing*=1.0+u_bass*u_intensity*0.9+u_beatImpulse*0.7;

  float diskInner=0.22, diskOuter=0.60;
  float inDisk=smoothstep(diskOuter,diskOuter-0.04,dist)*smoothstep(diskInner,diskInner+0.04,dist);
  float ang=atan(p.y,p.x);
  float diskNoise=_fbm(vec2(ang*2.5+u_time*0.25,dist*6.0));
  float diskBrite=inDisk*(0.5+diskNoise*0.5)*(0.8+u_beatImpulse*0.5);
  float diskT=clamp((dist-diskInner)/(diskOuter-diskInner),0.0,1.0);
  vec3 hotColor=mix(vec3(1.0,0.95,0.8),u_color2,0.25);
  vec3 diskCol=mix(hotColor,u_color1,diskT);

  float inHorizon=step(dist,eventHorizon);

  vec3 col=u_color0*0.02;
  col+=stars*mix(u_color1,u_color2,0.5);
  col+=eRing*u_color2*0.8;
  col+=diskCol*diskBrite;
  col+=u_release*u_color2*(1.0-inHorizon)*0.3;
  col*=(1.0-inHorizon);
  gl_FragColor=vec4(clamp(col,0.0,3.0),1.0);
}
