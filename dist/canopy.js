// Coordinates are normalized to the leaf's 1.5:1 viewport. The midrib
// parameter u is also the contact coordinate used by the travelling lens.
const {sin,cos,PI}=Math
const clamp=n=>Math.max(0,Math.min(1,n))
function spine(u,bend,index){
 return .15+.34*u+.39*u*u+.041*sin(PI*u*2+index)*sin(PI*u)+bend*u*u
}
const vert=`#version 300 es
in vec2 grid;
out vec2 uv;
out vec3 pos;
uniform float bend,twist,variant;
void main(){
 float u=grid.x,v=grid.y;
 float arc=sin(3.141593*u);
 float mid=.15+.34*u+.39*u*u+.041*sin(6.283185*u+variant)*arc+bend*u*u;
 float breadth=pow(max(0.,arc),.77)*(.42-.23*u)*(.92+.07*sin(7.*u+variant));
 float edge=1.+.026*sin(32.*u+v*1.8)+.012*cos(71.*u);
 float side=v*breadth*edge;
 float fold=arc*(.032*abs(v)+.053*v*v+.013*cos(41.*u-5.*abs(v))*abs(v));
 float x=-.15+1.105*u-.28*side;
 float y=mid+side*(1.+.2*twist)+fold*.53;
 float z=fold+arc*.15+side*twist+.012*arc*exp(-abs(v)*39.);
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
 float trail=wet*smoothstep(.08,.25,uv.x)*(1.-smoothstep(contact,contact+.008,uv.x))*exp(-line*104.);
 float shadow=wet*exp(-pow(distance(uv,vec2(contact,.475))*26.,2.));
 vec3 base=albedo*(.57+.49*max(0.,dot(n,light)));
 vec3 sheen=canopy*(.15+.68*gloss+.42*rim+.64*trail);
 vec3 c=base+sheen+(.31*gloss+.13*trail)*vec3(.93,1.,.96);
 color=vec4(c*(1.-.42*shadow),1.);
}`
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
 const loc=name=>gl.getUniformLocation(program,name)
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
 let width=0
 return (rect,bend,twist,contact,wet)=>{
  if(ready<2||gl.isContextLost())return false
  const w=Math.min(1600,Math.round(rect.width*Math.min(2,devicePixelRatio*1.25)))
  if(width!==w){canvas.width=width=w;canvas.height=Math.round(w/1.5);gl.viewport(0,0,w,canvas.height)}
  for(const [key,val] of Object.entries({bend,twist,contact,wet}))gl.uniform1f(loc(key),val)
  gl.clear(gl.COLOR_BUFFER_BIT)
  gl.drawElements(gl.TRIANGLES,tri.length,gl.UNSIGNED_SHORT,0)
  return true
 }
}
// Project the same blade into narrow textured strips on software devices.
function blade(canvas,index){
 const ctx=canvas.getContext('2d')
 if(!ctx)return
 const img=new Image()
 img.onload=()=>window.dispatchEvent(new Event("resize"))
 img.src='veins.webp'
 let last
 return (rect,bend,twist)=>{
  if(!img.naturalWidth)return false
  const w=Math.min(1104,Math.round(rect.width*1.5)),h=Math.round(w/1.5)
  if(w===canvas.width&&Math.abs(bend-last)<.0015)return true
  last=bend
  canvas.width=w;canvas.height=h
  const n=90
  ctx.setTransform(w,0,0,h,0,0)
  ctx.beginPath()
  for(const v of [1,-1])for(let k=0;k<=n;k++){
   const u=v>0?k/n:1-k/n
   const d=v*sin(PI*u)**.77*(.42-.23*u)*(.92+.07*sin(7*u+index))*(1+.026*sin(32*u+v*1.8))
   ctx.lineTo(-.15+1.105*u-.28*d,spine(u,bend,index)+d*(1+.2*twist)+.045*sin(u*PI))
  }
  ctx.clip()
  for(let i=0;i<n;i++){
   const u=i/n,y=spine(u,bend,index)
   ctx.setTransform(w*1.105,h*n*(spine(u+1/n,bend,index)-y),-.28*w,h*(1+.2*twist),w*(-.15+1.105*u),h*y)
   ctx.drawImage(img,u*img.width,0,img.width/n,img.height,0,-.469/1.57,1/n+.001,1/1.57)
  }
  return true
 }
}
export function makeLeaf(el,index){
 const canvas=el.querySelector('canvas')
 let draw,started=false
 return (t,rect,u,load)=>{
  const near=rect.bottom>-innerHeight*.45&&rect.top<innerHeight*1.5
  if(!started&&near){
   started=true
   try{draw=mesh(canvas,index)}catch(err){console.warn(err)}
   if(!draw){
    const fallback=document.createElement('canvas')
    canvas.replaceWith(fallback)
    draw=blade(fallback,index)
   }
  }
  const bend=.022*sin(1.37*t+index*2)+.009*cos(2.16*t)+.042*load*u
  const twist=.26+.19*sin(t*.85+index*2.5)
  if(near){
   const ok=draw?.(rect,bend,twist,u,load)
   el.classList.toggle('painted',!!ok)
   if(!ok)el.style.setProperty('--bend',bend*30+'deg')
  }
  const x=-.15+1.105*u
  return {x:rect.left+rect.width*(index?1-x:x),y:rect.top+rect.height*spine(u,bend,index)}
 }
}
