import {uniforms} from './gl.js?v=1'
// Coordinates are normalized to the leaf's 1.5:1 viewport. The midrib
// parameter u is also the contact coordinate used by the travelling lens.
const {sin,cos,PI}=Math
const clamp=n=>Math.max(0,Math.min(1,n))
// Leave room in the viewport for the pendant cap below the tip.
function streamLength(u,t,slip){return Math.min(u-.18,.37+.033*sin(1.63*t)+.048*slip)*clamp((u-.32)/.065)*clamp((1-u)/.04)}
function horizontal(u){return -.15+1.105*u-.023*clamp((u-.75)*4)**2}
function spine(u,bend,index){
 return .15+.34*u+.39*u*u-.082*clamp((u-.75)*4)**2+.041*sin(PI*u*2+index)*sin(PI*u)+bend*u*u
}
const vert=`#version 300 es
in vec2 grid;
out vec2 uv;
out vec3 pos;
uniform float bend,twist,variant;
uniform vec4 camera;
uniform vec3 pivot;
void main(){
 float u=grid.x,v=grid.y;
 float arc=sin(3.141593*u);
 float tip=max(0.,4.*(u-.75));
 float mid=-.082*tip*tip+.15+.34*u+.39*u*u+.041*sin(6.283185*u+variant)*arc+bend*u*u;
 float breadth=pow(max(0.,arc),.77)*(.42-.23*u)*(.92+.07*sin(7.*u+variant));
 float edge=1.+.026*sin(32.*u+v*1.8)+.012*cos(71.*u);
 float side=v*breadth*edge;
 float fold=arc*(.032*abs(v)+.053*v*v+.013*cos(41.*u-5.*abs(v))*abs(v));
 float x=-.023*tip*tip-.15+1.105*u-.28*side;
 float y=mid+side*(1.+.2*twist)+fold*.53;
 float z=fold+arc*.15+side*twist+.012*arc*exp(-abs(v)*39.);
 vec3 eyeSpace=vec3(x*1.5,y,z)-pivot;
 eyeSpace.xz=mat2(camera.x,camera.y,-camera.y,camera.x)*eyeSpace.xz;
 eyeSpace.yz=mat2(camera.z,camera.w,-camera.w,camera.z)*eyeSpace.yz;
 eyeSpace.xy*=1./(1.-eyeSpace.z*.32);
 eyeSpace+=pivot;
 x=eyeSpace.x/1.5;y=eyeSpace.y;z=eyeSpace.z;
 pos=vec3(x*1.5,-y,z);
 uv=vec2(u,.469+side*1.57);
 gl_Position=vec4(2.*x-1.,1.-2.*y,-z,1.);
}`
const frag=`#version 300 es
precision highp float;
in vec2 uv;
in vec3 pos;
uniform sampler2D leaf,forest;
uniform float time,contact,wet;
out vec4 color;
void main(){
 vec3 n=normalize(cross(dFdx(pos),dFdy(pos)));
 vec3 albedo=texture(leaf,uv).rgb;
 float height=albedo.g;
 n=normalize(n+vec3(-dFdx(height),-dFdy(height),0.)*.95);
 vec3 light=normalize(vec3(.25,.76,.65));
 vec3 view=normalize(vec3(-.08,.12,1.));
 vec3 r=reflect(-view,n);
 vec2 env=clamp(.5+.47*vec2(r.x,-r.y),.01,.99);
 vec3 canopy=textureLod(forest,env,1.).rgb;
 float gloss=pow(max(0.,dot(r,light)),27.);
 float rim=pow(1.-max(0.,dot(n,view)),3.);
 float line=abs(uv.y-.469);
 float trail=.25*wet*smoothstep(.08,.25,uv.x)*(1.-smoothstep(contact,contact+.008,uv.x))*exp(-line*104.);
 float shadow=wet*exp(-pow(distance(uv,vec2(contact,.475))*26.,2.));
 vec3 base=albedo*(.57+.49*max(0.,dot(n,light)));
 vec3 sheen=canopy*(.15+.68*gloss+.42*rim+.64*trail);
 base=mix(base,vec3(dot(base,vec3(.25,.63,.12))),.38);
 vec3 c=base*.87+sheen+(.33*gloss+.17*trail+.14*exp(-abs(abs(uv.y-.469)-.014)*130.)*trail)*vec3(.93,1.,.96);
 color=vec4(c*(1.-.42*shadow),1.);
}`
// Sample the lit blade before compositing the refractive water caps.
// All coordinates in this pass use screen pixels, with Y increasing down.
const capVertex=`#version 300 es
uniform vec2 size;
uniform vec4 bead;
uniform vec2 tail;
out vec2 local;
void main(){
 vec2 corner=vec2(gl_VertexID & 1,gl_VertexID >> 1)*2.-1.;
 local=corner*1.85+min(corner,vec2(0.))*tail;
 gl_Position=vec4(((bead.xy+local*bead.z)/size*2.-1.)*vec2(1,-1),0.,1.);
}`
const capFragment=`#version 300 es
precision highp float;
uniform vec2 size;
uniform vec4 bead;
uniform sampler2D blade, forest;
uniform float stretch,clock,mirror;
uniform vec2 tail;
uniform vec3 stream[13];
in vec2 local;
out vec4 color;
float bell(vec2 q,float k){return exp(-dot(q,q)*k);}
vec4 sampleBlade(vec2 v){return textureLod(blade,vec2(v.x,1.-v.y),0.);}
void main(){
 vec2 p=local;
 float angle=.46+.13*sin(clock);
 vec2 tangent=vec2(cos(angle),sin(angle));
 p-=tangent*dot(tangent,p)*stretch;
 p.y*=1.12+.035*sin(clock*2.7)-.27*bead.w;
 p.x*=1.+bead.w*(.17-.23*p.y);
 p.x+=.041*p.y*p.y;
 // Sweep a varying water section along the actual deformed midrib.
 // The round leading meniscus and the narrow flow share one surface.
 float width=1.;
 if(tail.x>0.){
  float best=1e5;
  vec2 q=vec2(0.);
  float along=0.;
  for(int i=0;i<12;i++){
   vec3 a=stream[i], b=stream[i+1];
   vec2 axis=b.xy-a.xy;
   float f=clamp(dot(local-a.xy,axis)/max(.0001,dot(axis,axis)),0.,1.);
   vec3 section=mix(a,b,f);
   vec2 delta=local-section.xy;
   float d=dot(delta,delta);
   if(d<best){
    best=d;q=delta;width=section.z;along=(float(i)+f)/12.;
   }
  }
  float edge=length(q)/width;
  float head=length(p);
  float h=clamp(.5+.5*(edge-head)/.63,0.,1.);
  float surface=mix(edge,head,h)-.63*h*(1.-h);
  vec2 gradient=mix(q/width,p,h);
  p=gradient*(max(0.,surface)/max(.001,length(gradient)));
  p.x+=.085*sin(along*32.+clock*5.)*(1.-h)*max(0.,1.-surface);
  width=mix(width,1.,h);
 }
 float r=length(p);
 float aa=max(1./(width*bead.z),.009);
 vec4 under=sampleBlade((bead.xy+local*bead.z)/size);
 float shadow=bell((p-vec2(-.08,.45))*vec2(.87,1.14),1.6);
 float caustic=bell((p-vec2(-.21,.91))*vec2(.36,1.),39.);
 vec3 ground=under.rgb*(1.-.94*shadow)+under.rgb*1.65*caustic*.65;
 float mask=1.-smoothstep(1.-aa,1.+aa,r);
 if(mask==0.){
  color=vec4(ground,under.a);return;
 }
 vec3 n=normalize(vec3(p,sqrt(max(.0001,1.-dot(p,p)))));
 vec3 ray=refract(vec3(0.,0.,-1.),n,1./1.333);
 vec2 hit=local+width*ray.xy*(.56+n.z)/max(.1,-ray.z);
 vec4 leaf=sampleBlade((bead.xy+bead.z*hit)/size);
 vec3 reflected=reflect(vec3(0.,0.,-1.),n);
 vec2 uv=.5+vec2(mirror*reflected.x,reflected.y)*.475;
 vec3 sky=textureLod(forest,uv,1.1).rgb;
 vec3 transmitted=mix(textureLod(forest,.5-.35*p,2.).rgb,leaf.rgb,leaf.a);
 float f=.021+.979*pow(1.-n.z,5.);
 float backlight=smoothstep(.15,.94,p.y-.25*p.x);
 vec3 c=transmitted*(.78+.38*backlight)+sky*(.19+.6*f);
 c=mix(c,sky*1.6+vec3(.57),f);
 vec2 light=vec2(.36*mirror+.08*sin(clock),-.65);
 float sparkle=bell(p-light,135.)+bell(p-light-vec2(.12,.076),410.);
 float windowLight=bell((p-light)*vec2(.56,1.),14.);
 float rim=exp(-abs(r-.941)*49.)*(.32+.27*abs(p.y));
 c+=vec3(.97,1.,.99)*(sparkle*2.1+windowLight*.45+rim);
 c+=vec3(1.)*bell((p-vec2(-.32*mirror,.68))*vec2(.52,1.),50.)*.68;
 color=vec4(mix(ground,c,mask),mix(under.a,mix(.76+.24*f,1.,leaf.a),mask));
}`
// Project attachment points with exactly the same camera as the leaf mesh.
function rig(u,bend,twist,index,slide){
 const move=sin(PI*slide)
 const azimuth=(index?-.34:.37)*move
 const elevation=(index?.63:-.48)*move
 const camera=[cos(azimuth),sin(azimuth),cos(elevation),sin(elevation)]
 const pivot=[horizontal(u)*1.5,spine(u,bend,index),sin(PI*u)*.162]
 function project(k,side=0,v=0){
  const [a,b,c,d]=camera
  const arc=sin(PI*k)
  const fold=arc*(.032*Math.abs(v)+.053*v*v+.013*cos(41*k-5*Math.abs(v))*Math.abs(v))
  const x=(horizontal(k)-.28*side)*1.5-pivot[0]
  const y=spine(k,bend,index)+side*(1+.2*twist)+.53*fold-pivot[1]
  const z=fold+arc*.15+side*twist+.012*arc*Math.exp(-39*Math.abs(v))-pivot[2]
  const depth=b*x+a*z,zoom=1/(1-.32*(d*y+c*depth))
  return [(pivot[0]+(a*x-b*z)*zoom)/1.5,pivot[1]+(c*y-d*depth)*zoom]
 }
 return {camera,pivot,project}
}
function droplets(gl,index){
 const prog=gl.createProgram()
 for(const [kind,src] of [[gl.VERTEX_SHADER,capVertex],[gl.FRAGMENT_SHADER,capFragment]]){
  const shader=gl.createShader(kind)
  gl.shaderSource(shader,src);gl.compileShader(shader)
  if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader))
  gl.attachShader(prog,shader)
 }
 gl.linkProgram(prog)
 if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog))
 const loc=uniforms(gl,prog)
 const image=gl.createTexture()
 gl.activeTexture(gl.TEXTURE2)
 gl.bindTexture(gl.TEXTURE_2D,image)
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
 let previous=0
 const dots=[[.23,.5,.014],[.264,.59,.006],[.37,-.39,.009],[.51,.63,.019],[.472,.69,.005],[.71,-.57,.012],[.81,.37,.007],[.56,-.68,.005]]
 return (w,h,bend,twist,u,t,amount,radius,slip,rig)=>{
  gl.useProgram(prog)
  gl.activeTexture(gl.TEXTURE2)
  if(previous!==w)gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null)
  previous=w
  gl.copyTexSubImage2D(gl.TEXTURE_2D,0,0,0,0,0,w,h)
  gl.uniform1i(loc('blade'),2);gl.uniform1i(loc('forest'),1)
  gl.uniform2f(loc('size'),w,h)
  gl.uniform1f(loc('mirror'),index?-1:1)
  gl.uniform1f(loc('clock'),t+twist*4)
  const cap=loc('bead'),shape=loc('stretch')
  function draw(x,y,r,s,hang=0){
   gl.uniform4f(cap,x,y,r,hang)
   gl.uniform1f(shape,s)
   gl.drawArrays(gl.TRIANGLE_STRIP,0,4)
  }
  gl.uniform2f(loc('tail'),0,0)
  for(const [a,v,r] of dots){
   const k=index?1.025-a:a
   const side=v*sin(PI*k)**.77*(.42-.23*k)*(.92+.07*sin(7*k+index))
   const pt=rig.project(k,side,v)
   draw(w*pt[0],h*pt[1],r*w,.03)
  }
  if(amount>0){
   const hang=clamp((u-.89)/.11)
   const x=w*horizontal(u),y=h*spine(u,bend,index)+radius*(-.33+.95*hang*hang)
   const length=streamLength(u,t,slip)
   const r=radius*(1-.34*clamp(length/.28))
   if(length>.003){
    const strip=[]
    for(let j=0;j<=12;j++){
     const a=j/12,k=u-length*a
     const pulse=sin(17*a+3.7*t)
     const width=(.54+.092*pulse+.049*sin(35*a+6*t))*(1-.68*a)
     const pt=rig.project(k)
     const dy=(h*pt[1]-y)/r-.19+.087*sin(11*a+2.7*t)+.046*pulse
     strip.push((w*pt[0]-x)/r,dy,width)
    }
    gl.uniform3fv(loc('stream[0]'),strip)
    gl.uniform2f(loc('tail'),-strip[36],Math.max(0,-strip[37]))
   }
   draw(x,y,r,.035+.022*sin(4*t)+slip*.14,hang)
  }
 }
}
function mesh(canvas,index){
 const gl=canvas.getContext('webgl2',{alpha:true,antialias:true})
 if(!gl)return null
 const program=gl.createProgram()
 for(const [type,src] of [[gl.VERTEX_SHADER,vert],[gl.FRAGMENT_SHADER,frag]]){
  const sh=gl.createShader(type)
  gl.shaderSource(sh,src);gl.compileShader(sh)
  if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh))
  gl.attachShader(program,sh)
 }
 gl.linkProgram(program)
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
 gl.useProgram(program)
 const loc=uniforms(gl,program)
 const coords=[],tri=[]
 const cols=160,rows=72
 for(let i=0;i<=cols;i++)for(let j=0;j<=rows;j++){
  coords.push(i/cols,2*j/rows-1)
  const k=i*(rows+1)+j
  if(i&&j)tri.push(k-rows-2,k-1,k,k-rows-2,k,k-rows-1)
 }
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
 gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(coords),gl.STATIC_DRAW)
 const attr=gl.getAttribLocation(program,'grid')
 gl.enableVertexAttribArray(attr);gl.vertexAttribPointer(attr,2,gl.FLOAT,false,0,0)
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer())
 gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(tri),gl.STATIC_DRAW)
 let ready=0
 for(const [unit,url] of ['veins.webp','woodland.webp'].entries()){
  const img=new Image()
  img.onload=()=>{
   gl.activeTexture(gl.TEXTURE0+unit)
   gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img)
   gl.generateMipmap(gl.TEXTURE_2D)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
   if(++ready===2 && matchMedia("(prefers-reduced-motion: reduce)").matches) requestAnimationFrame(()=>window.dispatchEvent(new Event("resize")))
  }
  img.src=url
 }
 gl.uniform1i(loc('forest'),1)
 gl.uniform1f(loc('variant'),index)
 const water=droplets(gl,index)
 let width=0
 return (rect,bend,twist,contact,wet,t,amount,slip,view)=>{
  if(ready<2||gl.isContextLost())return false
  const w=Math.min(document.documentElement.classList.contains("economy")?660:1600,Math.round(rect.width*Math.min(2,devicePixelRatio*1.25)))
  if(width!==w){canvas.width=width=w;canvas.height=Math.round(w/1.5);gl.viewport(0,0,w,canvas.height)}
  gl.useProgram(program)
  gl.uniform4fv(loc('camera'),view.camera)
  gl.uniform3fv(loc('pivot'),view.pivot)
  for(const [key,val] of Object.entries({bend,twist,contact,wet}))gl.uniform1f(loc(key),val)
  gl.clear(gl.COLOR_BUFFER_BIT)
  gl.drawElements(gl.TRIANGLES,tri.length,gl.UNSIGNED_SHORT,0)
  water(w,canvas.height,bend,twist,contact,t,amount,w*dropRadius(rect.width)/rect.width,slip,view)
  return true
 }
}
function dropRadius(w){return Math.min(40,w*.052)}
// Project the same blade into narrow textured strips on software devices.
function blade(canvas,index){
 const ctx=canvas.getContext('2d')
 if(!ctx)return
 const img=new Image()
 img.onload=()=>window.dispatchEvent(new Event("resize"))
 img.src='veins.webp'
 let last
 return (rect,bend,twist,contact,wet,t,amount,slip)=>{
  if(!img.naturalWidth)return false
  const w=Math.min(document.documentElement.classList.contains("economy")?550:1104,Math.round(rect.width*1.5)),h=Math.round(w/1.5)
  if(!amount&&w===canvas.width&&Math.abs(bend-last)<.0015)return true
  last=amount?NaN:bend
  canvas.width=w;canvas.height=h
  const n=w<=550?44:90
  ctx.setTransform(w,0,0,h,0,0)
  ctx.beginPath()
  for(const v of [1,-1])for(let k=0;k<=n;k++){
   const u=v>0?k/n:1-k/n
   const d=v*sin(PI*u)**.77*(.42-.23*u)*(.92+.07*sin(7*u+index))*(1+.026*sin(32*u+v*1.8))
   ctx.lineTo(horizontal(u)-.28*d,spine(u,bend,index)+d*(1+.2*twist)+.045*sin(u*PI))
  }
  ctx.clip()
  for(let i=0;i<n;i++){
   const u=i/n,y=spine(u,bend,index)
   ctx.setTransform(w*n*(horizontal(u+1/n)-horizontal(u)),h*n*(spine(u+1/n,bend,index)-y),-.28*w,h*(1+.2*twist),w*horizontal(u),h*y)
   ctx.drawImage(img,u*img.width,0,img.width/n,img.height,0,-.469/1.57,1/n+.001,1/1.57)
  }
  if(amount){
   const span=Math.min(contact-.18,.37+.033*sin(1.63*t)+.048*slip)*clamp((contact-.32)/.065)*clamp((1-contact)/.04)
   ctx.resetTransform()
   const r=dropRadius(rect.width)*w/rect.width
   ctx.lineJoin='round'
   ctx.lineCap='round'
   for(const [dy,weight,color] of [[.11,.95,'#020d0777'],[-.1,.8,'#e0f6e440'],[-.44,.095,'#fff9']]){
    ctx.beginPath()
    for(let j=0;j<=38;j++){
     const a=j/38,u=contact-a*span
     ctx.lineTo(w*horizontal(u),h*spine(u,bend,index)+r*(dy-.18+.065*sin(15*a+3*t)))
    }
    ctx.lineWidth=r*weight
    ctx.strokeStyle=color
    ctx.stroke()
   }
  }
  return true
 }
}
export function makeLeaf(el,index){
 const numeral=el.parentElement.querySelector(".role-index img")
 const canvas=el.querySelector('canvas')
 let deflection=0,velocity=0,priorLoad=0
 let draw,started=false,gpu=false,prevU=.32,lastTime=0,slip=0
 return (t,rect,u,load,amount,slide,kick)=>{
  const dt=Math.max(.001,t-lastTime)
  slip+=(clamp(Math.abs(u-prevU)/dt)-slip)*(1-Math.exp(-dt*11))
  prevU=u;lastTime=t
  let active=false
  const near=rect.bottom>-innerHeight*.45&&rect.top<innerHeight*1.5
  if(!started&&near){
   started=true
   try{draw=mesh(canvas,index);gpu=!!draw}catch(err){console.warn(err)}
   if(!draw){
    const fallback=document.createElement('canvas')
    canvas.replaceWith(fallback)
    draw=blade(fallback,index)
   }
  }
  // A damped elastic response to loading and release, also at scroll rest.
  const force=load*u
  if(dt>.24) { deflection=force;velocity=0 }
  else {
   velocity+=3*(force-priorLoad)
   const steps=Math.ceil(dt*120), step=dt/steps
   for(let j=0;j<steps;j++){
    velocity+=step*(142*(force-deflection)-11*velocity)
    deflection+=step*velocity
   }
  }
  priorLoad=force
  const bend=.018*kick+.022*sin(1.37*t+index*2)+.009*cos(2.16*t)+.042*deflection
  const twist=.26+.19*sin(t*.85+index*2.5)
  const view=rig(u,bend,twist,index,slide)
  if(near&&rect.bottom>0&&rect.top<innerHeight){
   if(numeral)numeral.style.transform=`translateY(${-bend*32}%) skewX(${bend*15}deg) scaleY(${1-.025*load})`
   const ok=draw?.(rect,bend,twist,u,load,t,amount,slip,view)
   active=gpu&&ok&&amount>0
   el.classList.toggle('painted',!!ok)
   if(!ok)el.style.setProperty('--bend',bend*30+'deg')
  }
  const x=horizontal(u)
  const strip=[]
  if(active){
   const length=streamLength(u,t,slip)
   for(let i=0;i<=22;i++){
    const pt=view.project(u-length*i/22)
    strip.push([rect.left+rect.width*(index?1-pt[0]:pt[0]),rect.top+rect.height*pt[1]-dropRadius(rect.width)*.17,dropRadius(rect.width)*(i===0 ? .71 :.33-.21*i/22)])
   }
  }
  return {active,strip,radius:dropRadius(rect.width),x:rect.left+rect.width*(index?1-x:x),y:rect.top+rect.height*spine(u,bend,index)}
 }
}
