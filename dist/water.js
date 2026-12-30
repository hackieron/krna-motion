import {uniforms} from './gl.js?v=1'
// Living water. A displaced mesh follows a spine, so the cost is vertices plus
// one short shading pass, with no ray marching.
//
//  1. shape    the surface is computed once per frame into a buffer
//  2. inside   its far walls, as normal and depth, at half resolution
//  3. surface  the near walls refract the plate through what pass 2 found,
//              then bubbles and spray are drawn as points
//
// Pass 3 runs once per layer, so one body of water can go both behind and in
// front of the page. A different spine and extra uniforms give other shapes.
//
// World units: x right, y up, z toward the viewer, camera at z=5.

const common=`#version 300 es
precision highp float;precision highp int;precision highp sampler3D;
#define TAU 6.2831853
uniform float t;
uniform sampler3D grain;
float hash(float n){return fract(sin(n*12.9898)*43758.547);}
// Smooth noise from a 16 cell lattice. Four corners share a texel, and the
// blend is done here because filtering hardware is too coarse for normals.
float noise(vec3 p){
 vec3 f=floor(p);ivec3 i=ivec3(f)&15;f=p-f;f=f*f*f*(f*(f*6.-15.)+10.);
 vec4 a=mix(texelFetch(grain,i,0),texelFetch(grain,ivec3(i.xy,(i.z+1)&15),0),f.z);
 return mix(mix(a.x,a.y,f.x),mix(a.z,a.w,f.x),f.y)-.5;
}
`
// A spine returns center, thickness and how much of a crest this is. "out"
// is the outward direction of the cross-section, "up" its thin axis.
export const ringSpine=`
uniform float span,anchor,ball,grown;
struct Spine{vec3 center,outward,up;float width,crest;};
Spine spine(float a){
 // Two crescents with a steep head and a long thinning tail.
 float q=2.*(a+t*.25)+1.05,crest=.5+.5*sin(q+.62*sin(q));
 float W=.017+.186*pow(crest,1.3)*(.86+.14*sin(a+.25*t+2.2));
 float away=abs(mod(a-anchor+TAU*1.5,TAU)-TAU*.5);
 float arc=sqrt(max(0.,1.-pow(away/max(.001,span),2.)));
 W=mix(ball,W,grown)*mix(arc,1.,smoothstep(.72,1.,grown));
 float R=.72+grown*(.035*sin(2.*a+.5*t)+.030*sin(3.*a-.6*t+1.7)+.35*(W-.07));
 float y=grown*(.05*sin(2.*a+1.-.45*t)+.03*sin(3.*a+.8*t));
 vec3 o=vec3(cos(a),0,sin(a));
 return Spine(o*R+vec3(0,y,0),o,vec3(0,1,0),W,crest);
}`
const place=`
uniform mat3 turn;
uniform vec3 view; // center in pixels, pixels per unit
uniform vec2 box;
vec4 project(vec3 p){
 float w=(5.-p.z)/5.;
 return vec4((view.xy+p.xy*view.z/w)/box*2.-1.,-p.z*.4,1.)*vec4(w,w,w,w);
}`
const shape=spine=>common+spine+place+`
uniform ivec2 grid;
out vec3 point,normal;
out vec4 trait;
vec3 surface(float a,float b,out vec4 trait){
 Spine s=spine(a);
 float W=s.width,side=abs(cos(b));
 vec2 m=vec2(cos(b),sin(b)/mix(1.,1.55,grown)),c=m*W;
 float u=a/TAU+c.x*.24,flow=t*.05,thick=min(1.,W/.07);
 float n1=noise(vec3((u+flow)*16.,c*11.+vec2(0,t*.13)));
 float n2=noise(vec3((u+flow*1.2)*32.+n1*1.3,c*23.-t*.19));
 float n3=noise(vec3((u+flow*1.35)*96.,c*30.+vec2(t*.25,9.)));
 float edge=smoothstep(.45,1.,side)*thick;
 // Lips and fingers pulled off the two rims.
 // Some stretches of rim stay smooth, others tear, so it never looks like teeth.
 float torn=edge*smoothstep(-.12,.26,n1+.5*n2)*(.45*smoothstep(-.1,.4,n2)+.9*smoothstep(.0,.42,n3+.35*n2));
 float calm=mix(.3,1.,grown);
 float r=W*(1.+calm*(.70*n1+.10*n3))+calm*(min(W,.10)*.52*n2+edge*.018*n3+torn*grown*.066);
 r=max(r,W*.25);
 // Whatever reaches out lags behind, so folds sweep back along the flow.
 float d=a+(r-W)*1.9;
 Spine q=s;
 vec3 o=vec3(cos(d-a)*s.outward+sin(d-a)*cross(s.outward,s.up)*-1.);
 trait=vec4(a,W,torn,b);
 return s.center+o*m.x*r+s.up*m.y*r;
}
void main(){
 float a=TAU*float(gl_VertexID/grid.y)/float(grid.x-1),b=TAU*float(gl_VertexID%grid.y)/float(grid.y-1);
 vec4 skip;
 vec2 e=TAU/vec2(grid-1);
 vec3 p=surface(a,b,trait);
 vec3 n=cross(surface(a,b+e.y,skip)-p,surface(a+e.x,b,skip)-p);
 point=turn*p;normal=turn*(n/max(length(n),1e-9));
 gl_Position=vec4(0);
}`
const carry=place=>common+place+`
layout(location=0) in vec3 point;
layout(location=1) in vec3 normal;
layout(location=2) in vec4 trait;
out vec3 p,n;out vec4 k;
void main(){p=point;n=normal;k=trait;gl_Position=project(point);}`
const inside=`#version 300 es
precision highp float;
in vec3 p,n;in vec4 k;out vec4 o;
void main(){o=vec4(normalize(n).xy*.5+.5,p.z*.4+.5,1.);}`
// The material, shared by the surface and the points.
export const material=`
uniform sampler2D plate,env,device,walls;
uniform vec2 box,screen,corner;
uniform vec3 view;
uniform vec4 frame; // the device on the page: left, top, width, height
uniform float layer,density,opacity,deviceOn;
uniform float rest; // page height below which the water stays clear of text
uniform vec2 lane; // and the page columns it keeps between
vec3 hue(float x){
 x=fract(x)*5.;
 vec3 c[6]=vec3[6](vec3(.10,.95,.62),vec3(.08,.80,1.),vec3(.22,.42,1.),vec3(.66,.36,1.),vec3(1.,.68,.38),vec3(.10,.95,.62));
 int i=int(x);return mix(c[i],c[i+1],smoothstep(0.,1.,fract(x)));
}
// What is behind the water at a point of the page, in linear light.
vec3 behind(vec2 at,float blur){
 vec3 c=textureLod(plate,clamp(at/screen,.002,.998),blur).rgb;
 vec2 d=(at-frame.xy)/frame.zw;
 if(deviceOn>0.&&d==clamp(d,0.,1.)){
  vec4 a=textureLod(device,d,blur+3.);
  c=mix(c,a.rgb,a.a*deviceOn*.6);
 }
 return c*c;
}
vec3 sky(vec3 r){
 vec3 c=textureLod(env,vec2(.5+.42*r.x,.42-.40*r.y),4.).rgb;c=c*c*1.5;
 float key=smoothstep(.05,0.,abs(r.y-.80)-.09)*smoothstep(.5,.2,abs(r.x+.25));
 float rim=smoothstep(.06,0.,abs(r.x-.86)-.05)*smoothstep(.55,.2,abs(r.y));
 return c+vec3(.86,1.,.97)*(key*1.7+rim*.55);
}
float clear(vec2 at){
 return (1.-smoothstep(rest-18.,rest,at.y))*smoothstep(lane.x,lane.x+26.,at.x)*(1.-smoothstep(lane.y-26.,lane.y,at.x));
}
vec3 tone(vec3 c){return sqrt(c/(1.+.35*c));}
// Share the coverage between the layers so that both together are exact.
float share(float a,float z){
 float w=smoothstep(-.07,.07,z)*a;
 return layer>.5?w:(a-w)/max(1e-4,1.-w);
}`
const surface=common+material+`
in vec3 p,n;in vec4 k;out vec4 o;
uniform mat3 turn;
void main(){
 vec2 here=gl_FragCoord.xy/density;
 vec3 N=normalize(n),I=normalize(vec3(p.xy,p.z-5.));
 // Capillary detail lives in the normal only, so it can never look jagged.
 // It is stretched along the current, like the folds.
 vec2 e=k.y*vec2(cos(k.w),sin(k.w));
 vec3 g=vec3((k.x+e.x*1.5+t*.33)*13.,e*62.+vec2(t*.2,-t*.3)),h=g*vec3(2.1,.47,.47)+7.;float g0=noise(g),h0=noise(h);
 vec2 bump=vec2(noise(g+vec3(0,.4,0)),noise(g+vec3(0,0,.4)))-g0+vec2(noise(h+vec3(0,.4,0)),noise(h+vec3(0,0,.4)))-h0;
 vec3 along=turn[0]*cos(k.x)+turn[2]*sin(k.x);
 N=normalize(N-(along*bump.x+turn[1]*bump.y)*.55*smoothstep(.015,.08,k.y));
 if(dot(N,I)>-.02)N=normalize(N-I*(dot(N,I)+.02));
 vec3 r1=refract(I,N,.75);
 vec4 w=textureLod(walls,here/box,0.);
 float th=clamp((p.z-(w.z-.5)*2.5)/max(.35,-r1.z),.004,.5);
 vec3 q=p+r1*th;
 w=textureLod(walls,(view.xy+q.xy*view.z*5./(5.-q.z))/box,0.);
 if(w.a>.5){float again=clamp((p.z-(w.z-.5)*2.5)/max(.35,-r1.z),.004,.5);th=mix(th,again,.5);q=p+r1*th;}
 vec2 m=(w.a>.5?w.xy:vec2(.5))*2.-1.;
 vec3 n2=-vec3(m,-sqrt(max(0.,1.-dot(m,m))));
 vec3 r2=refract(r1,n2,1.333);if(dot(r2,r2)<.01)r2=reflect(r1,n2);
 vec2 at=corner+vec2(here.x,box.y-here.y);
 vec2 off=((q.xy-p.xy)*view.z+r2.xy*view.z*.42)*vec2(1,-1);
 vec3 tr=vec3(behind(at+off*.97,1.).r,behind(at+off,1.).g,behind(at+off*1.03,1.).b);
 tr=tr*1.55+sky(r2)*.22;
 float an=k.x/TAU;
 vec3 T=hue(an+.10*sin(an*12.57+t*.4)+t*.085+p.y*.12),T2=hue(an+t*.085+.22+q.y*.12);
 tr*=mix(vec3(1),exp(-th*(1.05-T)*11.),.95);
 float facing=max(-dot(N,I),0.),fresnel=.02+.98*pow(1.-facing,5.);
 float glow=pow(max(dot(-n2,normalize(vec3(.35,-.8,.3))),0.),4.);
 vec3 c=tr+T*(1.-exp(-th*5.))*.34+T2*glow*.55;
 float foam=smoothstep(.25,.9,k.z)*.24+clamp(length(fwidth(N))*density*.10,0.,1.)*.20+smoothstep(.05,0.,th)*.10;
 c+=mix(vec3(.80,.95,1.),T,.35)*foam;
 vec3 r=reflect(I,N);
 c=mix(c,sky(r)*mix(vec3(1),T,.25),fresnel);
 c+=2.4*pow(max(dot(r,normalize(vec3(-.45,.72,.55))),0.),260.);
 c+=mix(T,T2,.5)*.85*pow(1.-facing,2.4);
 float a=share(mix(.80,.97,smoothstep(.01,.10,th))*opacity*clear(at),p.z);
 if(a<.004)discard;
 o=vec4(tone(c)*a,a);
}`
const points=spine=>common+spine+place+`
uniform float density,bubble,flood;
out vec4 k;flat out vec4 seed;
void main(){
 float id=float(gl_VertexID)+bubble*4096.;
 // Every point lives, fades and starts again somewhere else.
 float clock=t*mix(.22,.15,bubble)*(.7+.6*hash(id+.3))+hash(id+.7)*9.;
 float turnNo=mod(floor(clock),97.),life=fract(clock);
 float s=id*1.7+turnNo*31.7;
 vec4 h=vec4(hash(s+.11),hash(s+.23),hash(s+.37),hash(s+.51));
 seed=vec4(hash(s+.67),hash(s+.79),h.w,life);
 float env=smoothstep(0.,.18,life)*smoothstep(1.,.72,life),r;vec3 p;
 if(bubble>.5){
  // Carbonation: clusters that ride the current and rise through it.
  float home=floor(h.x*22.)/22.+hash(floor(h.x*22.)+turnNo)*.05;
  float a=TAU*(home+(h.y-.5)*.09*h.z)-t*.31+life*.1;
  Spine q=spine(a);
  float lift=mix(-.62,.66,life)+(h.z-.5)*.3,x=(h.w*2.-1.)*.80*sqrt(max(0.,1.-lift*lift));
  p=turn*(q.center+q.outward*x*q.width+q.up*lift*q.width/1.55);
  r=(.0026+.0095*pow(seed.x,4.))*env*smoothstep(.035,.10,q.width);
  p.z+=q.width*1.7+.02;
  k=vec4(a,r,p.z-q.width*1.7-.02,1.);
 }else{
  float a=TAU*h.x-life*1.1;
  Spine q=spine(a);
  float b=(h.y<.62?0.:3.14159)+(h.z-.5)*2.2;
  float reach=q.width*(1.04+.3*h.w)+(.012+.22*pow(h.w,2.2))*sin(life*2.2)*(.4+.6*q.crest);
  p=turn*(q.center+q.outward*cos(b)*reach+q.up*(sin(b)*reach*.8+.05*life*(1.-life)));
  r=(.0042+.0150*pow(seed.x,4.))*env*smoothstep(h.z*.8,h.z*.8+.2,.12+q.crest)*smoothstep(.0,.03,q.width);
  k=vec4(a,r,p.z,0.);
 }
 r*=flood;
 gl_Position=project(p);
 gl_PointSize=2.5*r*view.z*density/gl_Position.w+1.;
 k.y=gl_PointSize;
 if(r<.0008)gl_Position=vec4(9,9,9,1);
}`
const speck=common+material+`
in vec4 k;flat in vec4 seed;out vec4 o;
void main(){
 vec2 q=gl_PointCoord*2.-1.;q.y=-q.y;
 float c=cos(seed.y*6.+t*.6),s=sin(seed.y*6.+t*.6);
 vec2 e=mat2(c,-s,s,c)*q;e*=vec2(1.,1.+(1.-k.w)*.45*seed.x);
 float d=length(e)*1.12,soft=2.4/k.y,a=1.-smoothstep(1.-soft,1.,d);
 if(a<.01)discard;
 float an=k.x/TAU;
 vec3 T=hue(an+.10*sin(an*12.57+t*.4)+t*.085),light;
 float spot=smoothstep(.42,.05,length(q-vec2(-.30,.36)));
 if(k.w>.5){
  float rim=smoothstep(.40,.90,d)*(1.-smoothstep(.93,1.,d)*.4);
  light=mix(T,vec3(1),.6);
  a*=min(1.,rim*.62+spot*.9+.06);
 }else{
  vec2 at=corner+vec2(gl_FragCoord.x,box.y*density-gl_FragCoord.y)/density;
  light=behind(at-vec2(q.x,-q.y)*view.z*.09,2.)*1.5+T*.14;
  light+=mix(T,vec3(1),.55)*(.55*pow(d,3.)+.42*smoothstep(.1,-.8,q.y))+spot*1.3;
  a*=.88;
 }
 a=share(a*opacity*clear(corner+vec2(gl_FragCoord.x/density,box.y-gl_FragCoord.y/density)),k.z);
 if(a<.004)discard;
 o=vec4(tone(light)*a,a);
}`
const reel=`#version 300 es
precision highp float;out vec4 o;void main(){o=vec4(1);}`

// mesh: [steps along, steps around], bubbles and spray: point counts.
export function makeWater(canvas,{spine=ringSpine,antialias=true}={}){
 const gl=canvas.getContext('webgl2',{alpha:true,premultipliedAlpha:true,antialias,depth:true,stencil:false})
 if(!gl)return null
 function program(vertex,fragment,capture){
  const p=gl.createProgram()
  for(const [kind,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
   const s=gl.createShader(kind)
   gl.shaderSource(s,source);gl.compileShader(s);gl.attachShader(p,s)
  }
  if(capture)gl.transformFeedbackVaryings(p,capture,gl.INTERLEAVED_ATTRIBS)
  gl.linkProgram(p)
  return {p,at:uniforms(gl,p)}
 }
 const P={shape:program(shape(spine),reel,['point','normal','trait']),inside:program(carry(place),inside),
  surface:program(carry(place),surface),points:program(points(spine),speck)}
 // Compile everything first, then ask, so the driver can work in parallel.
 for(const {p} of Object.values(P))if(!gl.getProgramParameter(p,gl.LINK_STATUS)&&!gl.isContextLost())
  throw Error(gl.getProgramInfoLog(p)||gl.getAttachedShaders(p).map(s=>gl.getShaderInfoLog(s)).join('\n'))
 const lattice=new Uint8Array(4096),texels=new Uint8Array(4096*4)
 let state=7
 for(let i=0;i<4096;i++)lattice[i]=(state=(state*48271)%2147483647)/2147483647*256
 for(let z=0;z<16;z++)for(let y=0;y<16;y++)for(let x=0;x<16;x++)
  [[0,0],[1,0],[0,1],[1,1]].forEach(([a,b],i)=>texels[(z*256+y*16+x)*4+i]=lattice[z*256+((y+b)&15)*16+((x+a)&15)])
 const grain=gl.createTexture()
 gl.activeTexture(gl.TEXTURE4)
 gl.bindTexture(gl.TEXTURE_3D,grain)
 gl.texImage3D(gl.TEXTURE_3D,0,gl.RGBA8,16,16,16,0,gl.RGBA,gl.UNSIGNED_BYTE,texels)
 gl.texParameteri(gl.TEXTURE_3D,gl.TEXTURE_MIN_FILTER,gl.NEAREST)
 gl.texParameteri(gl.TEXTURE_3D,gl.TEXTURE_MAG_FILTER,gl.NEAREST)
 const units={walls:0,plate:1,env:2,device:3,grain:4},textures={}
 function texture(name){
  gl.activeTexture(gl.TEXTURE0+units[name])
  const x=textures[name]=gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D,x)
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4))
  for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,name==='walls'?gl.LINEAR:gl.LINEAR_MIPMAP_LINEAR)
 }
 for(const name of ['walls','plate','env','device'])texture(name)
 const target=gl.createFramebuffer(),depth=gl.createRenderbuffer()
 gl.bindFramebuffer(gl.FRAMEBUFFER,target)
 gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,textures.walls,0)
 const buffer=gl.createBuffer(),indices=gl.createBuffer(),mesh=gl.createVertexArray(),none=gl.createVertexArray()
 const feedback=gl.createTransformFeedback()
 let grid=[0,0],count=0,wallWidth=0,wallHeight=0
 function build([along,around]){
  if(grid[0]===along&&grid[1]===around)return
  grid=[along,around]
  gl.bindVertexArray(mesh)
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
  gl.bufferData(gl.ARRAY_BUFFER,along*around*40,gl.DYNAMIC_COPY)
  ;[[3,0],[3,12],[4,24]].forEach(([size,offset],i)=>{gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,size,gl.FLOAT,false,40,offset)})
  const list=new Uint32Array((along-1)*(around-1)*6)
  count=0
  for(let i=0;i<along-1;i++)for(let j=0;j<around-1;j++){
   const a=i*around+j,b=a+1,c=a+around,d=c+1
   list.set([a,b,c,c,b,d],count);count+=6
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,indices)
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,list,gl.STATIC_DRAW)
  gl.bindVertexArray(null)
  gl.bindBuffer(gl.ARRAY_BUFFER,null)
 }
 let active
 function use(kind,values){
  active=P[kind]
  gl.useProgram(active.p)
  for(const name in values){
   const at=active.at(name),v=values[name]
   if(!at)continue
   if(name in units)gl.uniform1i(at,v)
   else if(typeof v==='number')gl.uniform1f(at,v)
   else if(v.length===9)gl.uniformMatrix3fv(at,false,v)
   else gl['uniform'+v.length+'fv'](at,v)
  }
 }
 return {
  gl,
  // Replace a picture: plate (the page behind), env (surroundings), device.
  picture(name,source){
   gl.activeTexture(gl.TEXTURE0+units[name])
   gl.bindTexture(gl.TEXTURE_2D,textures[name])
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source)
   gl.generateMipmap(gl.TEXTURE_2D)
  },
  // Compute the shape and its far walls, then paint() the layers wanted.
  // center and scale are in CSS pixels inside the canvas, y up.
  prepare(state,detail){
   const {width,height}=state
   const density=state.density,w=Math.round(width*density),h=Math.round(height*density)
   if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
   const values={...state.uniforms,...units,t:state.time,box:[width,height],density,view:[state.x,state.y,state.scale],turn:state.turn,
    screen:state.screen,corner:state.corner,frame:state.frame,deviceOn:state.device,opacity:1,rest:state.rest??1e5,lane:state.lane??[-1e4,1e5],flood:state.flood??1}
   build(detail.mesh)
   gl.bindVertexArray(none)
   use('shape',values)
   gl.uniform2i(active.at('grid'),...grid)
   gl.enable(gl.RASTERIZER_DISCARD)
   gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK,feedback)
   gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,buffer)
   gl.beginTransformFeedback(gl.POINTS)
   gl.drawArrays(gl.POINTS,0,grid[0]*grid[1])
   gl.endTransformFeedback()
   gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,null)
   gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK,null)
   gl.disable(gl.RASTERIZER_DISCARD)
   const ww=Math.ceil(w/2),wh=Math.ceil(h/2)
   gl.bindFramebuffer(gl.FRAMEBUFFER,target)
   if(ww!==wallWidth||wh!==wallHeight){
    wallWidth=ww;wallHeight=wh
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,textures.walls)
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB10_A2,ww,wh,0,gl.RGBA,gl.UNSIGNED_INT_2_10_10_10_REV,null)
    gl.bindRenderbuffer(gl.RENDERBUFFER,depth)
    gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,ww,wh)
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth)
   }
   // The walls texture is an output here, so leave its unit empty.
   gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,null)
   gl.viewport(0,0,ww,wh)
   gl.disable(gl.BLEND);gl.enable(gl.DEPTH_TEST);gl.enable(gl.CULL_FACE);gl.cullFace(gl.FRONT);gl.depthMask(true)
   gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
   use('inside',values)
   gl.bindVertexArray(mesh)
   gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_INT,0)
   gl.bindTexture(gl.TEXTURE_2D,textures.walls)
   gl.bindFramebuffer(gl.FRAMEBUFFER,null)
   gl.viewport(0,0,w,h)
   gl.cullFace(gl.BACK)
   gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
   return front=>{
    values.layer=front?1:0
    if(!front)values.deviceOn=0
    gl.disable(gl.BLEND);gl.depthMask(true)
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
    use('surface',values)
    gl.bindVertexArray(mesh)
    gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_INT,0)
    gl.enable(gl.BLEND);gl.depthMask(false)
    gl.bindVertexArray(none)
    use('points',{...values,bubble:1})
    gl.drawArrays(gl.POINTS,0,detail.bubbles)
    use('points',{bubble:0})
    gl.drawArrays(gl.POINTS,0,detail.spray)
   }
  }
 }
}
