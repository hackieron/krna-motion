import {uniforms} from './gl.js?v=1'
// A projected grid puts most of the vertices near the viewer.
// World space uses X for the shoreline and Z for distance from the camera.
const shared=`
precision highp float;
uniform float clock, age, aspect, size;
uniform sampler2D sheet, sky;
const float horizon=.395;
#define reach mix(3.05,2.66,smoothstep(.52,1.1,aspect))
#define center vec2(0.,reach)
vec3 sea(vec2 p){
 vec2 t=vec2(.025,-.048)*clock;
 vec3 a=textureLod(sheet,p*.104+t*.4,0.).rgb-.502;
 vec3 b=textureLod(sheet,p.yx*.189-t*.67,0.).rbg-.502;
 vec3 c=textureLod(sheet,p*.43+t,0.).rgb-.502;
 return .085*(a*vec3(.36,3.19,3.19)+b*vec3(.16,2.58,2.58)+c*vec3(.054,1.98,1.98));
}
float sq(float a){return a*a;}
float impact(vec2 q){
 if(age<0.||age>4.)return 0.;
 float r=length(q);
 if(r>age*1.45+.48)return 0.;
 float a=atan(q.y,q.x);
 float wall=.115+.43*age;
 float lobes=.68+.22*sin(9.*a+.4)+.16*sin(15.*a)+.10*cos(23.*a);
 float crater=-.18*exp(-sq((age-.112)/.098)-sq(r/.128));
 float crown=.218*lobes*exp(-sq((age-.19)/.134)-sq((r-wall-.016*sin(a*8.))/.037));
 float jet=.255*exp(-sq((age-.443)/.141)-sq(r/(.056+.03*sin(10.*age))));
 float front=r-.956*age;
 float waves=.034*sin(front*33.-age*3.)*exp(-sq(front/(.19+.18*age))-age*1.28);
 return (crater+crown+jet+waves)*smoothstep(0.,.054,age);
}
`
const vertex=`#version 300 es
`+shared+`
in vec2 grid;
out vec3 world;
void main(){
 float depth=1./grid.y;
 vec2 p=vec2(grid.x*aspect,1.)*depth;
 float h=sea(p).x+impact(p-center);
 world=vec3(p.x,h,p.y);
 gl_Position=vec4(2.*grid.x*depth,(1.-2.*horizon)*depth-2.*(1.-h),depth-2.,depth);
}`
const frag=`#version 300 es
`+shared+`
in vec3 world;
out vec4 color;
float rand(vec2 p){
 vec3 v=fract(p.xyx*.1031);
 v+=dot(v,v.yzx+33.33);
 return fract((v.x+v.y)*v.z);
}
// Expanding capillary waves, evaluated in world space so their projected
// shape follows the camera perspective and local slope.
vec2 rainfall(vec2 p){
 vec2 cell=floor(p);
 vec2 q=fract(p)-.5;
 float seed=rand(cell);
 float f=fract(.92*clock+seed*81.);
 q+=.27*(vec2(seed,rand(cell+7.))-.5);
 float r=length(q);
 float d=r-f*.36;
 float slope=cos(128.*d)*exp(-sq(d/.064))*sq(1.-f);
 return q/max(.001,r)*slope;
}
vec3 environment(vec3 v){
 vec2 uv=vec2(.5+.46*v.x,.41-.4*sqrt(clamp(v.y,0.,1.)));
 vec3 s=texture(sky,uv).rgb;
 float sun=max(0.,dot(v,normalize(vec3(.36,.24,1.))));
 return s*s*1.48+vec3(1.,.99,.95)*(.55*pow(sun,34.)+3.8*pow(sun,460.));
}
void main(){
 vec2 p=world.xz;
 vec3 eye=normalize(vec3(0.,1.,0.)-world);
 vec2 slope=sea(p).yz;
 float fade=1.-smoothstep(3.,20.,p.y);
 slope+=fade*(.095*(texture(sheet,p*1.05+vec2(.09,-.13)*clock).gb-.502)
             +.067*(texture(sheet,p.yx*2.31+.116*clock).bg-.502));
 slope+=fade*.52*(rainfall(p*1.36)+rainfall(p*2.2+5.5));
 vec2 q=p-center;
 if(age>=0.&&age<4.&&length(q)<age*1.45+.48){
  vec2 e=vec2(.005,0.);
  slope+=100.*vec2(impact(q+e)-impact(q-e),impact(q+e.yx)-impact(q-e.yx));
 }
 vec3 n=normalize(vec3(-slope.x,1.,-slope.y));
 vec3 reflected=reflect(-eye,n);
 float f=.021+.979*pow(1.-clamp(dot(eye,n),0.,1.),5.);
 vec3 deep=vec3(.012,.026,.013)*(.79+.5*n.y+world.y*.88);
 vec3 light=environment(reflected);
 vec3 c=mix(deep,light,f+.045);
 // Forward scattering and sky transmission through thin crests.
 float crest=smoothstep(.035,.19,world.y)*smoothstep(.2,.85,length(slope));
 c+=vec3(.16)*max(0.,world.y-.045);
 if(age>0.&&age<1.1&&length(q)<.66){
  float veil=crest*(1.-smoothstep(.46,.72,length(q)));
  vec3 transmitted=environment(normalize(vec3(.38+n.x,.35+n.y,1.)));
  c+=veil*(transmitted*.41+vec3(.048));
  c+=vec3(.74)*.24*veil*pow(1.-abs(dot(eye,n)),3.);
 }
 // Blend to the forest bank along a curved waterline.
 vec2 st=vec2(gl_FragCoord.x/(aspect*size),1.-gl_FragCoord.y/size);
 vec2 photo=(st-.5)*min(vec2(1.),vec2(aspect/1.78,1.78/aspect))+.5;
 float mask=smoothstep(.54,.645,photo.y-.31*sq(photo.x-.5));
 vec3 reflection=texture(sky,clamp(photo+slope*.069,.002,.998)).rgb;
 vec3 tint=sqrt(c/(1.+c));
 float scatter=clamp(.18+.76*length(slope)+3.*abs(world.y),0.,1.);
 color=vec4(mix(reflection,tint,scatter),mask);
}`
const sprayVertex=`#version 300 es
`+shared+`
out float alpha;
out vec3 position;
void main(){
 float i=float(gl_VertexID);
 float a=i*2.39996;
 float t=age-.058-.051*fract(i*.17);
 float speed=.78+fract(sin(i*31.)*489.3)*1.15;
 float r=.14+t*(.23+.66*fract(i*.37));
 float h=.045+t*speed-2.66*t*t;
 float radius=.004+.012*fract(i*.172);
 if(i==0.){
  // Original falling drop. Its bottom meets the moving surface at age zero.
  r=0.;radius=.058;
  h=radius-(age*2.08+.37*age*age);
 }else if(i==1.){
  t=age-.41;r=.008;radius=.022;h=.29+.98*t-4.1*t*t;
 }
 vec2 p=center+r*vec2(cos(a),sin(a));
 h+=sea(center).x;
 alpha=i==0.?float(age>-.821&&age<.08)*smoothstep(-.821,-.72,age):float(t>0.&&h>sea(p).x);
 position=vec3(p.x,h,p.y);
 gl_Position=vec4(2.*p.x/aspect,(1.-2.*horizon)*p.y-2.*(1.-h),p.y-2.,p.y);
 gl_PointSize=max(1.,2.*radius*size/p.y);
}`
const sprayFrag=`#version 300 es
precision highp float;
in float alpha;
in vec3 position;
uniform sampler2D sky;
out vec4 color;
void main(){
 vec2 p=2.*gl_PointCoord-1.;
 if(alpha<.001||dot(p,p)>1.)discard;
 vec3 n=vec3(p.x,-p.y,sqrt(1.-dot(p,p)));
 vec3 v=normalize(vec3(-position.x,1.-position.y,position.z));
 vec3 r=reflect(-v,n);
 vec3 skyLight=texture(sky,vec2(.5+.42*r.x,.4-.37*r.y)).rgb;
 vec3 through=texture(sky,vec2(.5+.32*p.x,.36-.28*p.y)).rgb;
 float grazing=pow(1.-n.z,2.);
 vec3 c=mix(through,skyLight*1.25,.06+.91*grazing);
 c+=vec3(.48)*grazing;
 c+=pow(max(0.,dot(r,normalize(vec3(.38,.72,.6)))),24.);
 color=vec4(c*1.14,alpha*(.74+.26*grazing));
}`
export function makePond(canvas){
 const gl=canvas.getContext('webgl2',{alpha:true,antialias:false,premultipliedAlpha:false})
 if(!gl)return null
 const info=gl.getExtension('WEBGL_debug_renderer_info')
 if(info&&/swiftshader|llvmpipe|software rasterizer/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)))return null
 function program(v,f){
  const p=gl.createProgram()
  for(const [kind,text] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){
   const s=gl.createShader(kind)
   gl.shaderSource(s,text);gl.compileShader(s)
   if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
   gl.attachShader(p,s)
  }
  gl.linkProgram(p)
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p))
  return p
 }
 const mesh=program(vertex,frag),spray=program(sprayVertex,sprayFrag)
 const mobile=innerWidth<760
 const cols=mobile?176:306,rows=206
 const vertices=[],indices=[]
 for(let y=0;y<=rows;y++)for(let x=0;x<=cols;x++){
  vertices.push(x/cols-.5,.008+.77*y/rows)
  const i=y*(cols+1)+x
  if(x&&y)indices.push(i-cols-2,i-cols-1,i,i-cols-2,i,i-1)
 }
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
 gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.STATIC_DRAW)
 const loc=gl.getAttribLocation(mesh,'grid')
 gl.enableVertexAttribArray(loc)
 gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0)
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer())
 gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices),gl.STATIC_DRAW)
 const passes=[mesh,spray].map(p=>[p,uniforms(gl,p)])
 let loaded=0
 for(const [unit,src] of ['swell.png','woodland.webp'].entries()){
  const img=new Image()
  img.onload=()=>{
   gl.activeTexture(gl.TEXTURE0+unit)
   gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img)
   gl.generateMipmap(gl.TEXTURE_2D)
   if(unit)for(const axis of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,axis,gl.CLAMP_TO_EDGE)
   loaded++
  }
  img.src=src
 }
 gl.enable(gl.DEPTH_TEST)
 gl.enable(gl.BLEND)
 gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
 return (t,age)=>{
  if(loaded!==2||gl.isContextLost())return false
  const aspect=canvas.clientWidth/canvas.clientHeight
  const h=Math.min(1080,Math.round(canvas.clientHeight*Math.min(1.35,devicePixelRatio)),Math.round(Math.sqrt((document.documentElement.classList.contains("economy")?280000:mobile?540000:1120000)/aspect)))
  const w=Math.round(aspect*h)
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;gl.viewport(0,0,w,h)}
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
  for(const [p,at] of passes){
   gl.useProgram(p)
   for(const [k,v] of Object.entries({aspect,size:h,clock:t,age}))gl.uniform1f(at(k),v)
   gl.uniform1i(at('sky'),1)
   if(p===mesh)gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_SHORT,0)
   else gl.drawArrays(gl.POINTS,0,98)
  }
  return true
 }
}
