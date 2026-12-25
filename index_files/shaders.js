/* GLSL for a two-relaxation-time D2Q9 lattice Boltzmann solver.
   Populations are stored as deviations from the rest weights to keep float precision.
   State: t0 = g1..g4, t1 = g5..g8, t2 = (g0, density - 1, ux, uy). */
(function (root) {
  const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
`;
  const VERTEX = `#version 300 es
void main(){ vec2 p = vec2((gl_VertexID<<1)&2, gl_VertexID&2); gl_Position = vec4(p*2.0-1.0,0,1); }`;

  /* geo = (signed distance, wall velocity x, wall velocity y, body id) */
  const GEOMETRY = HEAD + `
const int N = 64;
uniform vec2 uPoly[2*N]; uniform int uCount[2]; uniform vec3 uCircle[2]; uniform int uCircles;
uniform vec3 uSpin[4]; uniform vec3 uSpin2[4]; uniform float uBody[4];
out vec4 geo;
float polygon(vec2 p,int k){
  int n=uCount[k]; float d=1e9; float s=1.0;
  for(int i=0,j=n-1;i<n;j=i,i++){
    vec2 a=uPoly[k*N+i], b=uPoly[k*N+j]; vec2 e=b-a, w=p-a;
    vec2 r=w-e*clamp(dot(w,e)/max(dot(e,e),1e-9),0.0,1.0); d=min(d,dot(r,r));
    bvec3 c=bvec3(p.y>=a.y,p.y<b.y,e.x*w.y>e.y*w.x); if(all(c)||all(not(c))) s=-s;
  } return s*sqrt(d);
}
vec2 turn(vec3 s,vec2 p){ return s.z*vec2(-(p.y-s.y),p.x-s.x); }
void main(){
  vec2 p=floor(gl_FragCoord.xy); float d=1e9; int k=0;
  for(int i=0;i<2;i++) if(uCount[i]>0){ float v=polygon(p,i); if(v<d){d=v;k=i;} }
  for(int i=0;i<uCircles;i++){ float v=length(p-uCircle[i].xy)-uCircle[i].z; if(v<d){d=v;k=2+i;} }
  geo=vec4(d, turn(uSpin[k],p)+turn(uSpin2[k],p), uBody[k]);
}`;

  const LATTICE = `
uniform sampler2D t0,t1,t2,uGeo; uniform ivec2 uSize; uniform float uU; uniform int uChannel;
const ivec2 C[9]=ivec2[9](ivec2(0,0),ivec2(1,0),ivec2(0,1),ivec2(-1,0),ivec2(0,-1),ivec2(1,1),ivec2(-1,1),ivec2(-1,-1),ivec2(1,-1));
const float W[9]=float[9](4./9.,1./9.,1./9.,1./9.,1./9.,1./36.,1./36.,1./36.,1./36.);
const int OPP[9]=int[9](0,3,4,1,2,7,8,5,6);
const int MIR[9]=int[9](0,1,4,3,2,8,7,6,5);
float s[9];
float pop(ivec2 p,int i){ return i<5 ? texelFetch(t0,p,0)[i-1] : texelFetch(t1,p,0)[i-5]; }
void loadOwn(ivec2 p){
  vec4 a=texelFetch(t0,p,0), b=texelFetch(t1,p,0); s[0]=texelFetch(t2,p,0).x;
  for(int i=0;i<4;i++){ s[i+1]=a[i]; s[i+5]=b[i]; }
}
float inflow(int y){
  if(uChannel==0) return uU;
  float h=float(uSize.y), v=float(y)+0.5; return 4.0*uU*v*(h-v)/(h*h);
}
/* Bouzidi interpolated bounce-back with a moving wall; the link fraction comes from the distance field. */
float wall(ivec2 p,int i,float dp,vec4 gs){
  float q=clamp(dp/(dp-gs.x),0.01,1.0);
  float push=6.0*W[i]*dot(vec2(C[i]),gs.yz), back=s[OPP[i]];
  if(q>=0.5) return (back+push)/(2.0*q)+(1.0-0.5/q)*s[i];
  ivec2 f=p+C[i];
  if(any(lessThan(f,ivec2(0)))||any(greaterThanEqual(f,uSize))||texelFetch(uGeo,f,0).x<=0.0) return back+push;
  return 2.0*q*back+(1.0-2.0*q)*pop(f,OPP[i])+push;
}
float incoming(ivec2 p,int i,float dp){
  ivec2 q=p-C[i];
  if(q.x<0) return s[OPP[i]]+6.0*W[i]*float(C[i].x)*inflow(p.y);
  if(q.x>=uSize.x){
    vec4 m=texelFetch(t2,p,0); float cu=dot(vec2(C[i]),m.zw);
    return -s[OPP[i]]+2.0*W[i]*(4.5*cu*cu-1.5*dot(m.zw,m.zw));
  }
  if(q.y<0||q.y>=uSize.y){
    if(uChannel==1) return s[OPP[i]];
    return pop(ivec2(q.x,p.y),MIR[i]);
  }
  vec4 gs=texelFetch(uGeo,q,0);
  return gs.x<=0.0 ? wall(p,i,dp,gs) : pop(q,i);
}
float eq(int i,float r,vec2 u){
  float cu=dot(vec2(C[i]),u); return W[i]*(r+(1.0+r)*(3.0*cu+4.5*cu*cu-1.5*dot(u,u)));
}`;

  const STEP = HEAD + LATTICE + `
uniform float uNu,uEddy; uniform int uReset;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;
const float MAGIC=0.1875; const float SPONGE=48.0;
void put(float g[9],float r,vec2 u){ o0=vec4(g[1],g[2],g[3],g[4]); o1=vec4(g[5],g[6],g[7],g[8]); o2=vec4(g[0],r,u); }
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy); vec4 geo=texelFetch(uGeo,p,0); float g[9];
  if(geo.x<=0.0||uReset==1){
    vec2 u=geo.x<=0.0?geo.yz:vec2(inflow(p.y),0);
    /* a small upward puff behind the model, so a symmetric wake does not take ages to start swinging */
    if(uChannel==0&&geo.x>0.0){ vec2 b=(vec2(p)/vec2(uSize)-vec2(0.42,0.5))*vec2(2,1)/0.06; u.y+=0.25*uU*exp(-dot(b,b)); }
    for(int i=0;i<9;i++) g[i]=eq(i,0.0,u);
    put(g,0.0,u); return;
  }
  loadOwn(p); g[0]=s[0]; float r=g[0]; vec2 m=vec2(0);
  for(int i=1;i<9;i++){ g[i]=incoming(p,i,geo.x); r+=g[i]; m+=g[i]*vec2(C[i]); }
  vec2 u=m/(1.0+r);
  float x=float(p.x), edge=0.0, tail=0.0;
  if(uChannel==0){ tail=clamp((x-float(uSize.x)+SPONGE)/SPONGE,0.0,1.0); edge=max(tail,clamp(1.0-x/SPONGE,0.0,1.0));
    /* sound-absorbing strips along floor and ceiling; too weak to disturb the steady flow */
    float y=float(p.y), rim=clamp(1.0-min(y,float(uSize.y)-1.0-y)/SPONGE,0.0,1.0); edge=max(edge,0.8*rim); }
  float tp=3.0*(uNu+0.08*tail*tail)+0.5, h[9];
  if(uEddy>0.0){ /* Smagorinsky subgrid viscosity from the local stress; uEddy is the constant squared */
    vec3 q=vec3(0); for(int i=1;i<9;i++){ vec2 c=vec2(C[i]); q+=(g[i]-eq(i,r,u))*vec3(c.x*c.x,c.y*c.y,c.x*c.y); }
    tp=0.5*(tp+sqrt(tp*tp+25.456*uEddy*sqrt(q.x*q.x+q.y*q.y+2.0*q.z*q.z)));
  }
  float tm=0.5+MAGIC/(tp-0.5);
  for(int i=0;i<9;i++){
    int j=OPP[i]; float ei=eq(i,r,u), ej=eq(j,r,u);
    float even=0.5*(g[i]+g[j]-ei-ej), odd=0.5*(g[i]-g[j]-ei+ej);
    h[i]=g[i]-even/tp-odd/tm-0.05*edge*edge*r*W[i];
    /* before the outlet, in the strip the page hides: remove sideways motion and backflow, keep the wake's own speed */
    if(tail>0.0) h[i]+=0.04*tail*tail*(eq(i,r,vec2(clamp(u.x,0.3*uU,2.0*uU),0))-h[i]);
  }
  put(h,r,u);
}`;

  /* Galilean-invariant momentum exchange. Output: body 0 (x,y), body 1 (x,y). */
  const FORCE = HEAD + LATTICE + `
out vec4 o;
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy); vec4 geo=texelFetch(uGeo,p,0); o=vec4(0);
  if(geo.x<=0.0||geo.x>1.5) return;
  loadOwn(p);
  for(int i=1;i<9;i++){
    ivec2 q=p-C[i]; if(any(lessThan(q,ivec2(0)))||any(greaterThanEqual(q,uSize))) continue;
    vec4 gs=texelFetch(uGeo,q,0); if(gs.x>0.0) continue;
    float a=s[OPP[i]], b=wall(p,i,geo.x,gs);
    vec2 f=(-vec2(C[i])-gs.yz)*a-(vec2(C[i])-gs.yz)*b;
    if(gs.w<0.5) o.xy+=f; else o.zw+=f;
  }
}`;

  const REDUCE = HEAD + `
uniform sampler2D uSrc; out vec4 o;
void main(){ ivec2 b=ivec2(gl_FragCoord.xy)*4, n=textureSize(uSrc,0); o=vec4(0);
  for(int y=0;y<4;y++)for(int x=0;x<4;x++){ ivec2 q=b+ivec2(x,y); if(q.x<n.x&&q.y<n.y) o+=texelFetch(uSrc,q,0); } }`;

  /* Half resolution (density - 1, ux, uy, distance) for the arrows, smoke, tufts and probe. */
  const FIELD = HEAD + `
uniform sampler2D t2,uGeo; out vec4 o;
void main(){ ivec2 b=ivec2(gl_FragCoord.xy)*2; vec3 a=vec3(0); float d=0.0;
  for(int k=0;k<4;k++){ ivec2 q=b+ivec2(k&1,k>>1); a+=texelFetch(t2,q,0).yzw; d+=texelFetch(uGeo,q,0).x; }
  o=vec4(a,d)*0.25; }`;

  const DISPLAY = HEAD + `
uniform sampler2D t2,uGeo; uniform ivec2 uSize; uniform vec4 uView; uniform vec2 uPixels;
uniform int uMode; uniform float uScale,uU;
uniform vec3 uBack,uLow,uHigh,uMid,uModel; out vec4 o;
vec4 at(ivec2 p){ return texelFetch(t2,clamp(p,ivec2(0),uSize-1),0); }
float value(ivec2 p){
  if(uMode==1) return (at(p+ivec2(1,0)).w-at(p-ivec2(1,0)).w-at(p+ivec2(0,1)).z+at(p-ivec2(0,1)).z)*0.5*uScale;
  if(uMode==2) return at(p).y*2.0/(3.0*uU*uU)*uScale;
  return length(at(p).zw)/uU*uScale;
}
void main(){
  vec2 c=uView.xy+gl_FragCoord.xy/uPixels*uView.zw; vec2 b=floor(c), f=c-b; ivec2 p=ivec2(b);
  vec4 k=vec4((1.-f.x)*(1.-f.y),f.x*(1.-f.y),(1.-f.x)*f.y,f.x*f.y); float v=0.0,d=0.0;
  for(int i=0;i<4;i++){ ivec2 q=p+ivec2(i&1,i>>1); d+=k[i]*texelFetch(uGeo,clamp(q,ivec2(0),uSize-1),0).x; if(uMode>0) v+=k[i]*value(q); }
  vec3 col=uBack;
  if(uMode==3){ v=clamp(v,0.,1.); col=v<0.5?mix(uBack,uMid,v*2.):mix(uMid,uHigh,v*2.-1.); }
  else if(uMode>0){ float a=pow(clamp(abs(v),0.,1.),0.7); col=mix(uBack,v<0.?uLow:uHigh,a); }
  float px=uView.z/uPixels.x;
  o=vec4(mix(uModel,col,smoothstep(-px,px,d)),1);
}`;

  root.Tunnel = root.Tunnel || {};
  root.Tunnel.shaders = { VERTEX, GEOMETRY, STEP, FORCE, REDUCE, FIELD, DISPLAY };
})(typeof window === "undefined" ? globalThis : window);
