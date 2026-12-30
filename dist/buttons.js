import {decay,pace} from './motion.js?v=1'
// Share a single WebGL context among the controls. A displaced surface
// mesh gives each control a rounded meniscus and propagating capillary waves.
const vertex=`#version 300 es
precision highp float;
uniform vec2 bounds,origin;
uniform float age,hover,clock;
out vec3 point;
out float edge;
void main(){
 int col=gl_VertexID%113,row=gl_VertexID/113;
 vec2 uv=vec2(float(col)/112.,float(row)/48.);
 // Rounded ends with a flatter contact patch along the long axis.
 vec2 xy=uv*2.-1.;
 float r=min(bounds.x,bounds.y)*.5;
 vec2 p=xy*bounds*.5;
 float cap=length(max(abs(p)-bounds*.5+r,0.)/r);
 float a=atan(xy.y,xy.x+.00001);
 float ring=sin(3.*a+clock*1.85)+.52*sin(5.*a-clock*2.43)+.36*cos(2.*a+clock*3.);
 float idle=.048*ring+.051*sin(clock*2.4)*cos(2.*a);
 float bounce=.16*sin(age*22.)*exp(-age*4.5);
 float d=length((uv-origin)*bounds)/r;
 float wave=d-age*6.1;
 float ripple=.135*sin(wave*11.)*exp(-wave*wave*1.75-age*1.62);
 float wobble=idle*(1.+.48*hover)+bounce*cos(2.*a)+ripple*.36;
 vec2 shift=normalize(xy+vec2(.00001))*wobble*r;
 vec2 offset=vec2(shift.x,shift.y+.066*r*sin(4.7*xy.x+clock*2.05)*xy.y);
 p+=offset*min(1.,dot(xy,xy));
 edge=cap;
 float z=sqrt(max(0.,1.-cap*cap));
 float lens=.64+.065*hover-.12*xy.x*xy.x+.04*sin(4.*xy.x+clock*2.3);
 point=vec3(p,r*z*(lens+ripple-bounce*.42));
 gl_Position=vec4(p*2./(bounds+24.),-point.z/r,1.);
}`
const frag=`#version 300 es
precision highp float;
in vec3 point;
in float edge;
uniform float hover;
uniform vec2 origin,bounds;
out vec4 color;
void main(){
 vec3 n=normalize(cross(dFdx(point),dFdy(point)));
 vec3 eye=normalize(vec3(-.17*point.x/bounds.x,.05,1.));
 vec3 r=reflect(-eye,n);
 float f=.02+.98*pow(1.-clamp(dot(n,eye),0.,1.),4.);
 vec3 light=normalize(vec3(-.42+.32*hover*(origin.x-.5),.79,.45));
 vec3 c=mix(vec3(.025,.105,.17),vec3(.075,.42,.58),.27+.24*hover-.25*r.y);
 c+=vec3(.36,.78,.91)*pow(max(0.,-r.y),5.)*.52;
 c+=vec3(.69,.91,.99)*pow(max(0.,r.y),8.)*.38;
 c+=vec3(.8,.96,1.)*(.64*pow(max(0.,dot(r,light)),38.)+f*.9);
 float streak=exp(-abs(r.y-.79)*18.)*smoothstep(.25,.96,-point.x/bounds.x+.53);
 c+=vec3(.88,.98,1.)*(streak*.84+pow(max(0.,dot(r,light)),160.));
 c+=vec3(.61,.87,1.)*exp(-abs(edge-.936)*50.)*.54;
 color=vec4(c,.91*(1.-smoothstep(.97,1.,edge)));
}`
export const controls='.pill,button.round,button.menu,button.playback,#opening button'
export function wetButtons(reduced){
 const surface=document.createElement('canvas')
 const gl=surface.getContext('webgl2',{alpha:true,premultipliedAlpha:false})
 if(!gl)return
 const program=gl.createProgram()
 for(const [kind,text] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,frag]]){
  const shader=gl.createShader(kind)
  gl.shaderSource(shader,text);gl.compileShader(shader)
  if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader))
  gl.attachShader(program,shader)
 }
 gl.linkProgram(program)
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
 gl.useProgram(program)
 const loc=k=>gl.getUniformLocation(program,k)
 const triangles=[]
 for(let j=0;j<48;j++)for(let i=0;i<112;i++){
  const a=j*113+i
  triangles.push(a,a+1,a+113,a+113,a+1,a+114)
 }
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer())
 gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(triangles),gl.STATIC_DRAW)
 // Pack the visible buttons into a shared render target and blit the
 // result once per frame. The hit boxes and label layout stay fixed.
 const known=new WeakMap(),visible=new Set()
 const atlas=document.createElement('canvas'),copy=atlas.getContext('2d')
 const uniforms=Object.fromEntries(['bounds','origin','age','hover','clock'].map(k=>[k,loc(k)]))
 let frame=0,last=0,serial=0
 function request(){if(!frame)frame=requestAnimationFrame(draw)}
 const resize=new ResizeObserver(request)
 const observer=new IntersectionObserver(entries=>{
  for(const entry of entries){
   if(entry.isIntersecting)visible.add(entry.target)
   else visible.delete(entry.target)
  }
  request()
 })
 function draw(now){
  frame=0
  if(!visible.size)return
  pace.sample(now)
  const economy=document.documentElement.classList.contains("economy")
  if(!reduced&&now-last<pace.spacing(economy?20:60)-pace.period*.5){request();return}
  const dt=Math.min(.1,(now-last)*.001)
  last=now
  let width=0,height=0
  const tiles=[]
  for(const el of visible){
   if(!el.isConnected){visible.delete(el);continue}
   if(!el.clientWidth||!el.clientHeight||el.closest('[inert]'))continue
   const data=known.get(el)
   const w=el.clientWidth*2+24,h=el.clientHeight*2+24
   tiles.push({data,w,h,top:height})
   height+=h;width=Math.max(width,w)
  }
  if(!tiles.length){if(!reduced)request();return}
  if(surface.width!==width||surface.height!==height){
   surface.width=atlas.width=width;surface.height=atlas.height=height
  }
  gl.clear(gl.COLOR_BUFFER_BIT)
  for(const {data,w,h,top} of tiles){
   data.hover=reduced?0:data.hover+decay(10.5,dt)*(data.over-data.hover)
   const age=Math.min(3,Math.max(0,(now-data.start)*.001))
   gl.viewport(0,height-top-h,w,h)
   gl.uniform2f(uniforms.bounds,w-24,h-24)
   gl.uniform2f(uniforms.origin,data.x,data.y)
   gl.uniform1f(uniforms.clock,data.phase+(reduced?0:now*.001))
   gl.uniform1f(uniforms.age,age)
   gl.uniform1f(uniforms.hover,data.hover)
   gl.drawElements(gl.TRIANGLES,triangles.length,gl.UNSIGNED_SHORT,0)
  }
  copy.clearRect(0,0,width,height);copy.drawImage(surface,0,0)
  for(const {data:{lens,ctx},w,h,top} of tiles){
   if(lens.width!==w||lens.height!==h){lens.width=w;lens.height=h}
   ctx.clearRect(0,0,w,h);ctx.drawImage(atlas,0,top,w,h,0,0,w,h)
  }
  if(!reduced)request()
 }
 function mount(el){
  if(known.has(el))return
  const lens=document.createElement('canvas'),ctx=lens.getContext('2d')
  lens.className='control-water';lens.setAttribute('aria-hidden','true')
  el.classList.add('wet-control');el.append(lens)
  const data={lens,ctx,x:.5,y:.5,hover:0,over:0,start:-5000,phase:++serial*2.4}
  known.set(el,data)
  observer.observe(el);resize.observe(el)
  function hit(e){
   const box=el.getBoundingClientRect()
   data.x=e?(e.clientX-box.left)/box.width:.5
   data.y=e?1-(e.clientY-box.top)/box.height:.5
   if(!reduced)data.start=performance.now()
   request()
  }
  el.addEventListener('pointerdown',hit)
  el.addEventListener('click',e=>{if(!e.detail)hit()})
  el.addEventListener('pointerenter',()=>{data.over=1;request()})
  el.addEventListener('pointerleave',()=>{data.over=0;request()})
 }
 function find(node){
  if(node.matches?.(controls))mount(node)
  node.querySelectorAll?.(controls).forEach(mount)
 }
 find(document)
 new MutationObserver(list=>{
  for(const change of list){
   if(change.type==='attributes')request()
   for(const node of change.addedNodes)if(node.nodeType===1)find(node)
  }
 }).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['inert']})
}
