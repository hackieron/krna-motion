import {uniforms} from './gl.js?v=1'
import {decay,spring} from './motion.js?v=1'
// A leaf that bends. Its midrib is a curve with four control points, turned
// about the stem by `bend`, so the blade keeps its length as it droops. The
// travelling drop is not drawn here, but it rests on this curve: at(u).
//
// Units inside the canvas: x 0..1.5, y 0..1 downwards. u runs stem to tip.
const {sin,cos,PI,exp,hypot,atan2}=Math
const clamp=n=>Math.max(0,Math.min(1,n))
// Rest pose, and how far each point turns when the leaf bends.
const pose=[[-.26,.30],[.26,.25],[.84,.30],[1.24,.74]],turning=[0,.22,.62,1]
export function curve(bend,flick=0){
 return pose.map(([x,y],i)=>{
  const a=bend*turning[i]+(i===3?flick:0),dx=x-pose[0][0],dy=y-pose[0][1],c=cos(a),s=sin(a)
  return [pose[0][0]+dx*c-dy*s,pose[0][1]+dx*s+dy*c]
 })
}
function along(c,u){
 const v=1-u,k=[v*v*v,3*v*v*u,3*v*u*u,u*u*u],d=[-3*v*v,3*v*v-6*v*u,6*v*u-3*u*u,3*u*u]
 const sum=(w,i)=>w[0]*c[0][i]+w[1]*c[1][i]+w[2]*c[2][i]+w[3]*c[3][i]
 return {x:sum(k,0),y:sum(k,1),dx:sum(d,0),dy:sum(d,1)}
}
const shape=`
uniform vec2 rib[4];
uniform float twist,variant;
vec3 blade(float u,float v){
 float w=1.-u,arc=sin(3.141593*u);
 vec2 at=w*w*w*rib[0]+3.*w*w*u*rib[1]+3.*w*u*u*rib[2]+u*u*u*rib[3];
 vec2 T=normalize(w*w*(rib[1]-rib[0])+2.*w*u*(rib[2]-rib[1])+u*u*(rib[3]-rib[2])+1e-6);
 // Broad at the stem, drawn out into a drip tip.
 float breadth=pow(max(0.,arc),.77)*(.36-.19*u)*(.92+.07*sin(7.*u+variant))*(1.-.42*smoothstep(.62,1.,u))+.004*u;
 float side=v*breadth*(1.+.026*sin(32.*u+v*1.8)+.012*cos(71.*u));
 float a=abs(v),fold=arc*(.032*a+.053*v*v+.013*cos(41.*u-5.*a)*a);
 return vec3(at+vec2(-T.y,T.x)*side*(1.+.2*twist)+vec2(0.,fold*.53),fold+arc*.15+side*twist+.012*arc*exp(-a*39.));
}`
const vert=`#version 300 es
in vec2 grid;
out vec2 uv;
out vec3 pos,normal;`+shape+`
void main(){
 float u=grid.x,v=grid.y,e=.004,s=u>.5?-1.:1.;
 pos=blade(u,v);
 normal=cross(blade(u+s*e,v)-pos,blade(u,v+e)-pos)*s;
 float arc=sin(3.141593*u);
 uv=vec2(u,.469+v*pow(max(0.,arc),.77)*(.36-.19*u)*1.57);
 gl_Position=vec4(pos.x/.75-1.,1.-2.*pos.y,-pos.z,1.);
}`
const frag=`#version 300 es
precision highp float;
in vec2 uv;
in vec3 pos,normal;
uniform sampler2D leaf,forest;
uniform vec4 spot; // the drop: x, y, radius, how close it is to the blade
uniform vec3 film; // wet stretch of the midrib: from, to, how wet
uniform float time;
out vec4 color;
void main(){
 vec3 n=normalize(normal);
 vec3 albedo=texture(leaf,uv).rgb;
 // The picture stands in for the relief of the veins.
 vec2 e=vec2(.0016,.0032);
 vec2 slope=vec2(texture(leaf,uv+vec2(e.x,0)).g,texture(leaf,uv+vec2(0,e.y)).g)-albedo.g;
 n=normalize(n+vec3(-slope*1.5,0.));
 vec3 light=normalize(vec3(.25,-.76,.65)),view=normalize(vec3(-.08,-.12,1.));
 vec3 r=reflect(-view,n);
 vec3 canopy=textureLod(forest,clamp(.5+.47*r.xy,.01,.99),2.).rgb;
 float gloss=pow(max(0.,dot(r,light)),27.),rim=pow(1.-max(0.,dot(n,view)),3.),line=abs(uv.y-.469);
 // What the drop leaves behind: a thin film that shines and then dries.
 float ends=smoothstep(film.x,film.x+.05,uv.x)*(1.-smoothstep(film.y-.01,film.y+.004,uv.x));
 float edge=.017+.006*sin(uv.x*61.+3.*sin(uv.x*23.));
 float wet=film.z*ends*(1.-smoothstep(edge*.7,edge,line)),lip=film.z*ends*exp(-pow((line-edge*.84)*420.,2.));
 vec3 base=albedo*(.60+.52*max(0.,dot(n,light)));
 base=mix(base,vec3(dot(base,vec3(.25,.63,.12))),.20);
 // Light comes through the blade where it turns away from us.
 base+=albedo*albedo*vec3(.9,1.1,.35)*(.35+.6*rim);
 vec3 c=base*.86*(1.-.14*wet)+canopy*(.10+.55*gloss+.34*rim+.30*wet)+(.26*gloss+.55*wet*gloss+.16*lip)*vec3(.93,1.,.96);
 // Under the drop: its shadow, and the light it gathers just beyond it.
 vec2 d=(pos.xy-spot.xy)/spot.z;
 float shade=exp(-pow(length((d-vec2(-.10,.40))*vec2(.92,1.05)),4.)*.62)*spot.w;
 float caustic=exp(-dot((d-vec2(-.16,.62))*vec2(1.5,2.6),(d-vec2(-.16,.62))*vec2(1.5,2.6)))*spot.w;
 c=c*(1.-.62*shade)+albedo*vec3(1.5,1.7,1.)*caustic*.62;
 color=vec4(c,1.);
}`
// Small resting drops, drawn over a copy of the lit blade that they bend.
const capVertex=`#version 300 es
uniform vec2 size;
uniform vec4 bead;
out vec2 local;
void main(){
 local=(vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.)*1.85;
 gl_Position=vec4(((bead.xy+local*bead.z)/size*2.-1.)*vec2(1,-1),0.,1.);
}`
const capFragment=`#version 300 es
precision highp float;
uniform vec2 size;
uniform vec4 bead;
uniform sampler2D blade,forest;
uniform float mirror;
in vec2 local;
out vec4 color;
float bell(vec2 q,float k){return exp(-dot(q,q)*k);}
vec4 under(vec2 at){vec2 v=at/size;return textureLod(blade,vec2(v.x,1.-v.y),0.);}
void main(){
 vec2 p=local*vec2(1.,1.08);
 float r=length(p),aa=max(1./bead.z,.009);
 vec4 floor=under(bead.xy+local*bead.z);
 vec3 ground=floor.rgb*(1.-.7*bell((p-vec2(-.08,.45))*vec2(.87,1.14),1.6)+1.07*bell((p-vec2(-.21,.91))*vec2(.36,1.),39.));
 float mask=1.-smoothstep(1.-aa,1.+aa,r);
 if(mask==0.){color=vec4(ground,1.)*floor.a;return;}
 vec3 n=normalize(vec3(p,sqrt(max(.0001,1.-dot(p,p)))));
 vec3 ray=refract(vec3(0.,0.,-1.),n,.75);
 vec4 leaf=under(bead.xy+bead.z*(local+ray.xy*(.56+n.z)/max(.1,-ray.z)));
 vec3 back=reflect(vec3(0.,0.,-1.),n),sky=textureLod(forest,.5+vec2(mirror*back.x,back.y)*.475,1.1).rgb;
 float f=.021+.979*pow(1.-n.z,5.);
 vec3 c=leaf.rgb*(.82+.42*smoothstep(.15,.94,p.y-.25*p.x))+sky*(.14+.5*f);
 c=mix(c,sky*1.6+vec3(.45),f);
 vec2 light=vec2(.36*mirror,-.62);
 c+=vec3(.97,1.,.99)*(bell(p-light,135.)*1.9+bell((p-light)*vec2(.56,1.),14.)*.35)+bell((p-vec2(-.32*mirror,.68))*vec2(.52,1.),50.)*.5;
 float a=mix(floor.a,1.,mask*floor.a);
 color=vec4(mix(ground,c,mask),1.)*a;
}`
const dots=[[.23,.5,.014],[.264,.59,.006],[.37,-.39,.009],[.51,.63,.017],[.472,.69,.005],[.71,-.57,.011],[.60,.41,.007],[.56,-.68,.005]]
const breadth=u=>sin(PI*u)**.77*(.36-.19*u)
function paintLive(canvas,index){
 const gl=canvas.getContext('webgl2',{alpha:true,antialias:true})
 if(!gl)return null
 function make(vertex,fragment){
  const p=gl.createProgram()
  for(const [kind,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
   const s=gl.createShader(kind)
   gl.shaderSource(s,source);gl.compileShader(s)
   if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)&&!gl.isContextLost())throw Error(gl.getShaderInfoLog(s))
   gl.attachShader(p,s)
  }
  gl.linkProgram(p)
  if(!gl.getProgramParameter(p,gl.LINK_STATUS)&&!gl.isContextLost())throw Error(gl.getProgramInfoLog(p))
  return {p,at:uniforms(gl,p)}
 }
 const leaf=make(vert,frag),cap=make(capVertex,capFragment)
 const cols=112,rows=48,coords=[],tri=[]
 for(let i=0;i<=cols;i++)for(let j=0;j<=rows;j++){
  coords.push(i/cols,2*j/rows-1)
  const k=i*(rows+1)+j
  if(i&&j)tri.push(k-rows-2,k-1,k,k-rows-2,k,k-rows-1)
 }
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
 gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(coords),gl.STATIC_DRAW)
 const attr=gl.getAttribLocation(leaf.p,'grid')
 gl.enableVertexAttribArray(attr);gl.vertexAttribPointer(attr,2,gl.FLOAT,false,0,0)
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer())
 gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(tri),gl.STATIC_DRAW)
 const copy=gl.createTexture()
 gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,copy)
 for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.LINEAR)
 for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE)
 let ready=0,width=0
 nearby(canvas,()=>{for(const [unit,url] of ['veins.webp','woodland.webp'].entries()){
  const img=new Image()
  img.onload=()=>{
   gl.activeTexture(gl.TEXTURE0+unit)
   gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img)
   gl.generateMipmap(gl.TEXTURE_2D)
   for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE)
   if(++ready===2&&matchMedia('(prefers-reduced-motion: reduce)').matches)requestAnimationFrame(()=>dispatchEvent(new Event('resize')))
  }
  img.src=url
 }})
 return s=>{
  if(ready<2||gl.isContextLost())return false
  const most=document.documentElement.classList.contains('economy')?660:1500
  const w=Math.round(Math.min(most,s.width*Math.min(2,devicePixelRatio*1.25))*(s.quality>.8?1:.8)),h=Math.round(w/1.5)
  if(width!==w){
   canvas.width=width=w;canvas.height=h;gl.viewport(0,0,w,h)
   gl.activeTexture(gl.TEXTURE2);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null)
  }
  gl.useProgram(leaf.p)
  gl.uniform1i(leaf.at('leaf'),0);gl.uniform1i(leaf.at('forest'),1)
  gl.uniform2fv(leaf.at('rib[0]')||leaf.at('rib'),s.points.flat())
  gl.uniform1f(leaf.at('twist'),s.twist);gl.uniform1f(leaf.at('variant'),index)
  gl.uniform4fv(leaf.at('spot'),s.spot);gl.uniform3fv(leaf.at('film'),s.film)
  gl.clear(gl.COLOR_BUFFER_BIT)
  gl.drawElements(gl.TRIANGLES,tri.length,gl.UNSIGNED_SHORT,0)
  gl.useProgram(cap.p)
  gl.activeTexture(gl.TEXTURE2);gl.copyTexSubImage2D(gl.TEXTURE_2D,0,0,0,0,0,w,h)
  gl.uniform1i(cap.at('blade'),2);gl.uniform1i(cap.at('forest'),1)
  gl.uniform2f(cap.at('size'),w,h);gl.uniform1f(cap.at('mirror'),index?-1:1)
  for(const [a,v,r] of dots){
   const u=index?.96-a:a,q=along(s.points,u),l=hypot(q.dx,q.dy),side=v*breadth(u)*(1+.2*s.twist)
   gl.uniform4f(cap.at('bead'),(q.x-q.dy/l*side)*w/1.5,(q.y+q.dx/l*side)*h,r*w,0)
   gl.drawArrays(gl.TRIANGLE_STRIP,0,4)
  }
  return true
 }
}
// The picture of the leaf is large, so it waits until the page comes closer.
function nearby(canvas,load){
 const el=canvas.closest('.leaf')||canvas,watch=new IntersectionObserver(entries=>{
  if(!entries.some(e=>e.isIntersecting))return
  watch.disconnect();el.classList.add('near');load()
 },{rootMargin:'250% 0px'})
 watch.observe(el)
}
// The same blade in narrow slices of the picture, without WebGL 2.
function paintPlain(canvas,index){
 const c=canvas.getContext('2d')
 if(!c)return null
 const img=new Image()
 img.onload=()=>dispatchEvent(new Event('resize'))
 nearby(canvas,()=>{img.src='veins.webp'})
 let last
 return s=>{
  if(!img.naturalWidth)return false
  const w=Math.min(document.documentElement.classList.contains('economy')?550:1104,Math.round(s.width*1.5)),h=Math.round(w/1.5)
  if(w===canvas.width&&Math.abs(s.points[3][1]-last)<.0012)return true
  last=s.points[3][1]
  canvas.width=w;canvas.height=h
  const n=w<=550?44:80,q=Array.from({length:n+1},(_,i)=>along(s.points,i/n))
  const out=(i,v)=>{const p=q[i],l=hypot(p.dx,p.dy),u=i/n,d=v*breadth(u)*(1-.42*clamp((u-.62)/.38))*(1+.026*sin(32*u+v*1.8));return [(p.x-p.dy/l*d)*h,(p.y+p.dx/l*d)*h]}
  c.beginPath()
  for(let i=0;i<=n;i++)c.lineTo(...out(i,1))
  for(let i=n;i>=0;i--)c.lineTo(...out(i,-1))
  c.clip()
  for(let i=0;i<n;i++){
   const a=q[i],b=q[i+1],l=hypot(a.dx,a.dy)
   c.setTransform((b.x-a.x)*n*h,(b.y-a.y)*n*h,-a.dy/l*h,a.dx/l*h,a.x*h,a.y*h)
   c.drawImage(img,i/n*img.width,0,img.width/n,img.height,0,-.469/1.57,1/n+.004,1/1.57)
  }
  return true
 }
}
// A gust every ten seconds or so, a different one each time.
function gust(t,index){
 const every=11,n=Math.floor(t/every+index*.37),noise=k=>{const x=sin(n*127.1+k*311.7)*43758.5453;return x-Math.floor(x)}
 const since=(t/every+index*.37-n)*every-1-noise(1)*6
 if(since<0||since>3.6)return 0
 return sin(PI*since/3.6)**2*(.45+.55*noise(2))
}
export function makeLeaf(el,index){
 const numeral=el.parentElement.querySelector('.role-index img')
 let canvas=el.querySelector('canvas'),draw,started=false,live=false
 // The whole blade swings slowly, its thin tip follows with a quicker whip.
 const sag=spring({rate:7.4,damping:.15}),whip=spring({rate:17,damping:.2})
 let rect,points=curve(0),twist=.26,wind=0,film=[0,0,0],spot=[0,0,1,0],bend=0
 function start(){
  started=true
  try{draw=paintLive(canvas,index);live=!!draw}catch(error){console.warn(error)}
  if(live){
   canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();el.classList.remove('painted')},{once:true})
   canvas.addEventListener('webglcontextrestored',start,{once:true})
  }else{
   const plain=document.createElement('canvas')
   canvas.replaceWith(plain);canvas=plain
   draw=paintPlain(canvas,index)
  }
 }
 const self={
  get rect(){return rect},get canvas(){return live&&el.classList.contains('painted')?canvas:null},mirrored:!!index,
  get droop(){return sag.value},
  // Where things are now, before anything moves.
  measure(){
   const b=el.getBoundingClientRect()
   rect={left:b.left,top:b.top,bottom:b.bottom,width:b.width,height:b.height}
   return rect
  },
  // A place on the midrib in window coordinates, with the direction to the tip.
  at(u){
   const q=along(points,u),k=rect.height,l=hypot(q.dx,q.dy)||1,m=index?-1:1
   const x=index?rect.width-q.x*k:q.x*k
   return {x:rect.left+x,y:rect.top+q.y*k,tx:m*q.dx/l,ty:q.dy/l,length:l*k,angle:atan2(q.dy,m*q.dx)}
  },
  // Something hit the leaf, or let go of it. Speeds are in droops per second.
  push(speed){sag.velocity+=speed;whip.velocity+=speed*1.6},
  // weight: share of the drop's weight the leaf carries, at u.
  step({t,dt,weight,u,kick,still}){
   const force=weight*(.16+.84*clamp(u)**1.6)
   if(still){sag.value=whip.value=force;sag.velocity=whip.velocity=0;wind=0}
   else{sag.step(force,dt);whip.step(sag.value,dt);wind+=(gust(t,index)-wind)*decay(5,dt)}
   const breath=still?0:.0045*sin(t*.83+index*2)+.0025*sin(t*1.9+index)
   bend=.088*sag.value+breath-.030*wind+.010*wind*sin(t*7.3)+.012*(kick||0)
   points=curve(bend,.05*(whip.value-sag.value)+.05*whip.value+.02*wind*sin(t*9.1+1))
   twist=.26+(still?0:.03*sin(t*.61+index*2.5)+.22*wind*sin(t*3.1)-.10*sag.value)
  },
  // drop: window coordinates and radius, close: 1 touching, 0 far away.
  mark(drop,close,from,to,wet){
   const k=1/rect.height,x=(drop.x-rect.left)*k
   spot=[index?1.5-x:x,(drop.y-rect.top)*k,Math.max(.001,drop.r*k),close]
   film=[from,to,wet]
  },
  draw(quality){
   const near=rect.bottom>-innerHeight*.45&&rect.top<innerHeight*1.5
   if(!started&&near)start()
   if(!(rect.bottom>-rect.height*.1&&rect.top<innerHeight*1.02))return
   if(numeral)numeral.style.transform=`translateY(${-bend*14}%) scaleY(${1-.014*sag.value})`
   const ok=draw?.({width:rect.width,points,twist,spot,film,quality})
   el.classList.toggle('painted',!!ok)
   if(!ok)el.style.setProperty('--bend',bend*50+'deg')
  }
 }
 return self
}
