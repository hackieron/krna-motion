import {uniforms} from './gl.js?v=1'
import {GRAVITY} from './motion.js?v=1'
// Where the drop lands: its distance from the viewer, and its height on the page
// as a share of the pond's. A length at that distance looks 1/depth as large.
export const pondDepth=aspect=>{const x=Math.max(0,Math.min(1,(aspect-.52)/.58));return 2.35+.60*x*x*(3-2*x)}
export const pondLine=depth=>.395+.942/depth
// A projected grid puts most of the vertices near the viewer.
// World space uses X for the shoreline and Z for distance from the camera.
const shared=`
precision highp float;
uniform float clock, age, aspect, size, reach, power, glow, lead, splash;
uniform sampler2D sheet, sky;
const float horizon=.395;
#define center vec2(0.,reach)
// The splash keeps its size on the page: nearer to the viewer it is smaller.
#define big (reach/2.93*mix(.80,1.,smoothstep(.52,1.1,aspect)))
#define pull (${(GRAVITY/2).toFixed(3)}*reach/big)
vec3 sea(vec2 p){
 vec2 t=vec2(.025,-.048)*clock;
 vec3 a=textureLod(sheet,p*.104+t*.4,0.).rgb-.502;
 vec3 b=textureLod(sheet,p.yx*.189-t*.67,0.).rbg-.502;
 vec3 c=textureLod(sheet,p*.43+t,0.).rgb-.502;
 return .085*(a*vec3(.36,3.19,3.19)+b*vec3(.16,2.58,2.58)+c*vec3(.054,1.98,1.98));
}
float sq(float a){return a*a;}
// Every height below is a throw under the gravity of the falling drop, so the
// splash rises and falls at the pace the drop came down.
float thrown(float v,float t){return max(0.,v*t-pull*t*t);}
float ring(float r,float late,float k,float speed){
 float t=age-late;if(t<=0.)return 0.;
 float front=r-speed*t-.04;
 return sin(front*k)*exp(-sq(front/(.13+.17*t))-t*.62)*smoothstep(0.,.25,t)/sqrt(1.+3.2*r);
}
float impact(vec2 q){
 if(age<0.||age>6.)return 0.;
 q/=big;float r=length(q);
 if(r>max(age*1.25,lead)+.6)return 0.;
 float a=atan(q.y,q.x);
 // The dent, then a smooth crown that leans outward with a gently scalloped lip.
 float dent=-.085*exp(-sq((age-.10)/.085)-sq(r/.12));
 float wall=.085+.40*pow(age+.001,.62),wide=.040+.07*age;
 float lip=1.+.13*sin(7.*a+.6)+.07*sin(11.*a+2.1);
 float crown=thrown(1.12,age)*lip*exp(-sq((r-wall)/wide))*smoothstep(0.,.05,age);
 // The water that closes the dent rises once as a rounded swell.
 float swell=thrown(1.22,age-.27),core=.088+.05*smoothstep(.4,.65,age);
 float jet=swell*exp(-sq(r/core))+.22*swell*exp(-sq(r/.17));
 // With contact.js the first train carries the edge of the scene that opens in it,
 // and the crown and the column are drawn there.
 dent*=mix(1.6,1.,splash);crown*=splash;jet*=splash;
 float first=lead>0.?sin((r-lead)*27.)*exp(-sq((r-lead+.04)/(.13+.10*lead))-age*.5)*smoothstep(0.,.25,age)/sqrt(1.+3.2*r):ring(r,.05,27.,.80);
 float waves=.030*first+.022*ring(r,.78,23.,.72)+.010*ring(r,1.5,21.,.66);
 return big*power*(dent+crown+jet+waves);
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
vec3 environment(vec3 v,float blur){
 vec2 uv=vec2(.5+.46*v.x,.41-.4*sqrt(clamp(v.y,0.,1.)));
 vec3 s=texture(sky,uv,blur).rgb;
 float sun=max(0.,dot(v,normalize(vec3(.36,.24,1.))));
 return s*s*1.48+vec3(1.,.99,.95)*(.55*pow(sun,34.)+3.8*pow(sun,460.));
}
uniform float holeY,hole;
void main(){
 // Inside the ripple the next scene covers the pond. Same shape as in spill.js,
 // with room for its wavy edge and for what it bends.
 if(hole>.12){
  vec2 q=vec2((gl_FragCoord.x/(size*aspect)-.5)*aspect,1.-gl_FragCoord.y/size-holeY);
  if(length(q*vec2(1.,mix(3.1,1.25,smoothstep(.15,1.15,hole))))<hole*.84-.06){color=vec4(0);return;}
 }
 vec2 p=world.xz;
 vec3 eye=normalize(vec3(0.,1.,0.)-world);
 // Raised water is stretched smooth, or the fine ripples would run down it in streaks.
 float still=1.-.9*smoothstep(.02,.07,world.y-sea(p).x);
 vec2 slope=sea(p).yz*still;
 float fade=still*(1.-smoothstep(3.,20.,p.y));
 slope+=fade*(.095*(texture(sheet,p*1.05+vec2(.09,-.13)*clock).gb-.502)
             +.067*(texture(sheet,p.yx*2.31+.116*clock).bg-.502));
 slope+=fade*.52*(rainfall(p*1.36)+rainfall(p*2.2+5.5));
 vec2 q=p-center;
 if(age>=0.&&age<6.&&length(q)<(max(age*1.25,lead)+.6)*big){
  vec2 e=vec2(.006,0.);
  slope+=83.3*vec2(impact(q+e)-impact(q-e),impact(q+e.yx)-impact(q-e.yx));
 }
 vec3 n=normalize(vec3(-slope.x,1.,-slope.y));
 vec3 reflected=reflect(-eye,n);
 float f=.021+.979*pow(1.-clamp(dot(eye,n),0.,1.),5.);
 vec3 deep=vec3(.012,.026,.013)*(.79+.5*n.y+world.y*.88);
 vec3 light=environment(reflected,5.*(1.-still));
 vec3 c=mix(deep,light,f+.045);
 // Forward scattering and sky transmission through thin crests.
 float crest=smoothstep(.035,.19,world.y)*smoothstep(.2,.85,length(slope));
 c+=vec3(.16)*max(0.,world.y-.045);
 if(age>0.&&age<1.1&&length(q)<.66){
  float veil=crest*(1.-smoothstep(.46,.72,length(q)));
  vec3 transmitted=environment(normalize(vec3(.38+n.x,.35+n.y,1.)),4.);
  c+=veil*(transmitted*.75+vec3(.05,.065,.055));
  c+=vec3(.74)*.24*veil*pow(1.-abs(dot(eye,n)),3.);
 }
 // The ripples carry the first light of the scene that opens from them.
 if(glow>0.){
  float r=length(q),front=.80*age,lit=smoothstep(front+.35,front-.25,r)*smoothstep(-.1,.5,r-front+1.7);
  c+=glow*lit*mix(vec3(.02,.20,.42),vec3(.10,.55,.42),.5+.5*sin(r*3.-clock))*(.10+1.5*min(1.,length(slope)));
 }
 // Blend to the forest bank along a curved waterline.
 vec2 st=vec2(gl_FragCoord.x/(aspect*size),1.-gl_FragCoord.y/size);
 vec2 photo=(st-.5)*min(vec2(1.),vec2(aspect/1.78,1.78/aspect))+.5;
 float mask=smoothstep(.54,.645,photo.y-.31*sq(photo.x-.5));
 vec3 reflection=texture(sky,clamp(photo+slope*.069,.002,.998)).rgb;
 vec3 tint=sqrt(c/(1.+c));
 float scatter=clamp(.18+.76*length(slope)+3.*abs(world.y),0.,1.);
 // Raised water is thin: the pond shows through it, and its edges catch the light.
 float edge=pow(1.-abs(dot(eye,n)),2.);
 scatter=mix(scatter,.30+.55*edge,1.-still);tint+=(1.-still)*edge*vec3(.30,.37,.32);
 color=vec4(mix(reflection,tint,scatter),mask);
}`
const sprayVertex=`#version 300 es
`+shared+`
out float alpha,soft;
out vec3 position;
void main(){
 float i=float(gl_VertexID);
 float a=i*2.39996;
 // Beads shed from the lip of the crown, a few at a time.
 float t=age-.05-.13*fract(i*.17);
 float out_=.22+.38*fract(i*.37);
 float speed=.75+fract(sin(i*31.)*489.3)*.85;
 float r=.12+t*out_;
 float h=.05+t*speed-pull*t*t;
 float radius=(.004+.011*pow(fract(i*.172),2.))*sqrt(power);
 // One bead pinches off the top of the swell.
 if(i==0.){t=age-.50;r=.004;radius=.019;h=.10+.72*t-pull*t*t;}
 r*=big;h*=big;radius*=big;
 vec2 p=center+r*vec2(cos(a),sin(a));
 h+=sea(center).x;
 alpha=float(t>0.&&h>sea(p).x)*step(i,power>.9?90.:26.);
 position=vec3(p.x,h,p.y);
 gl_Position=vec4(2.*p.x/aspect,(1.-2.*horizon)*p.y-2.*(1.-h),p.y-2.,p.y);
 gl_PointSize=2.*radius*size/p.y+1.;
 soft=2.5/gl_PointSize;
}`
const sprayFrag=`#version 300 es
precision highp float;
in float alpha,soft;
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
 color=vec4(c*1.14,alpha*(.74+.26*grazing)*(1.-smoothstep(1.-soft,1.,length(p))));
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
  // Finer near the landing place, so that small shapes there stay smooth.
  const a=2*x/cols-1,b=2*y/rows-1
  vertices.push(.5*(.45*a+.55*a**3),.31+(b<0?.302:.468)*(.40*b+.60*b**3))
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
 return (t,age,{power=1,glow=0,lead=0,splash=1,hole=0,holeY=.7}={})=>{
  if(loaded!==2||gl.isContextLost())return false
  const aspect=canvas.clientWidth/canvas.clientHeight
  const h=Math.min(1080,Math.round(canvas.clientHeight*Math.min(1.35,devicePixelRatio)),Math.round(Math.sqrt((document.documentElement.classList.contains("economy")?280000:mobile?460000:1120000)/aspect)))
  const w=Math.round(aspect*h)
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;gl.viewport(0,0,w,h)}
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
  for(const [p,at] of passes){
   gl.useProgram(p)
   for(const [k,v] of Object.entries({aspect,size:h,clock:t,age,reach:pondDepth(aspect),power,glow,lead,splash,hole,holeY}))gl.uniform1f(at(k),v)
   gl.uniform1i(at('sky'),1)
   if(p===mesh)gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_SHORT,0)
   else if(age>0&&age<1.2&&splash)gl.drawArrays(gl.POINTS,0,power>.9?91:27)
  }
  return true
 }
}
