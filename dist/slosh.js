// The water of the mouse pointer. The main drop is always exactly on the
// pointer. Lobes inside it lag and overshoot, and quick moves fling off drops
// that carry their own momentum, drift, and then get pulled back in.
// Sizes are CSS pixels, speeds are pixels per second.
import {decay} from './motion.js?v=1'
const LOBES=5,MOST=24,ALL=LOBES+1+MOST,R=16
// Drops never leave the leash, so the canvas always holds all of them.
const LEASH=300,SIZE=680,CELL=40,ROW=SIZE/CELL
// A strand thins to nothing at 1. Past that its two stumps draw back to SNAP.
const SNAP=5
const vertex=`#version 300 es
in vec2 cell;uniform float row;
void main(){
 vec2 p=(cell+vec2(gl_VertexID&1,gl_VertexID>>1))/row;
 gl_Position=vec4(p.x*2.-1.,1.-p.y*2.,0,1);
}`
const fragment=`#version 300 es
precision highp float;
uniform vec4 b[${ALL}],l[${ALL}];uniform vec2 axis[${ALL}],at;uniform int count;uniform float tall,px,t,shade,tint;
out vec4 o;
vec3 hue(float x){x=fract(x)*5.;vec3 c[6]=vec3[6](vec3(.10,.95,.62),vec3(.08,.80,1.),vec3(.22,.42,1.),vec3(.66,.36,1.),vec3(1.,.68,.38),vec3(.10,.95,.62));int i=int(x);return mix(c[i],c[i+1],smoothstep(0.,1.,fract(x)));}
void join(vec2 q,float R,inout float d,inout vec2 g,inout float r){
 // Thinner than a pixel it fades out, so a strand never breaks into dots.
 float l=length(q),e=l-R+max(0.,.5-R),k=clamp(2.5+R*.7,2.5,9.),h=clamp(.5+.5*(d-e)/k,0.,1.);
 d=mix(d,e,h)-k*h*(1.-h);g=mix(g,q/max(l,.01),h);r=mix(r,R,h);
}
void main(){
 // From the pointer, so the outline and colour hold still while the canvas moves.
 vec2 p=vec2(gl_FragCoord.x,tall-gl_FragCoord.y)/px-at;
 vec3 c=hue(dot(p,vec2(.0032,.0021))+shade);
 float d=1e3,r=0.;vec2 g=vec2(0);
 // A little wander in space, so no outline is a perfect circle.
 p+=vec2(sin(p.y*.17+t*5.1)+.6*sin(p.y*.31-t*3.7),sin(p.x*.15-t*4.3)+.6*sin(p.x*.29+t*6.1))*.85;
 for(int i=0;i<count;i++){
  vec4 A=b[i],B=l[i];
  vec2 q=p-A.xy,a=axis[i];
  // b.w is the stretch along the direction of travel.
  float k=1.+A.w;
  join(a*dot(q,a)/k+vec2(-a.y,a.x)*dot(q,vec2(-a.y,a.x))*sqrt(k),A.z,d,g,r);
  if(B.w>=${SNAP}.)continue;
  vec2 v=B.xy-A.xy;float len=length(v);if(len<1.)continue;
  float h=clamp(dot(q,v)/(len*len),0.,1.);
  join(q-v*h,mix(A.z,B.z,h)*(.9-B.w*pow(4.*h*(1.-h),.7)),d,g,r);
 }
 vec4 shadow=vec4(0,0,0,exp(-max(d,0.)*.45)*.22);
 float a=clamp(.5-d*px,0.,1.);if(a<=0.){o=shadow;return;}
 float x=clamp(1.+d/max(r,1.),0.,1.);
 vec3 n=vec3(g*x,sqrt(1.-x*x));
 c=mix(vec3(dot(c,vec3(.3,.5,.2))),c,tint);
 float rim=pow(x,5.),L=max(0.,dot(n,normalize(vec3(-.5,-.65,.58))));
 float spec=pow(L,26.)*1.7,back=pow(max(0.,dot(n.xy,normalize(vec2(.55,.7)))),2.)*x;
 vec3 col=c*(.42+.95*back)+mix(c,vec3(1),.6)*rim*.95+spec;
 float al=clamp(.26+.5*rim+.28*back+spec,0.,1.);
 o=vec4(min(col,vec3(al)),al)*a;
 o+=shadow*(1.-a);
}`
export function makeSlosh(canvas,random=Math.random){
 const gl=canvas.getContext('webgl2',{premultipliedAlpha:true,antialias:false,depth:false,stencil:false})
 if(!gl)return
 const later=gl.getExtension('KHR_parallel_shader_compile')
 let program,shaders,at,failed=false
 function build(){
  at=null;failed=false
  program=gl.createProgram()
  shaders=[[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]].map(([kind,text])=>{
   const shader=gl.createShader(kind)
   gl.shaderSource(shader,text);gl.compileShader(shader);gl.attachShader(program,shader)
   return shader
  })
  gl.bindAttribLocation(program,0,'cell')
  gl.linkProgram(program)
 }
 // False while the browser is still compiling, so nothing waits for it.
 function ready(){
  if(at)return true
  if(failed||gl.isContextLost())return false
  if(later&&!gl.getProgramParameter(program,later.COMPLETION_STATUS_KHR))return false
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)){
   if(!gl.isContextLost()){failed=true;console.warn(shaders.map(s=>gl.getShaderInfoLog(s)).join('\n')||gl.getProgramInfoLog(program))}
   return false
  }
  gl.useProgram(program)
  at=Object.fromEntries(['b','l','axis','at','count','tall','px','t','shade','tint','row'].map(k=>[k,gl.getUniformLocation(program,k)]))
  gl.uniform1f(at.row,ROW)
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER,cells.byteLength,gl.DYNAMIC_DRAW)
  gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.UNSIGNED_BYTE,false,0,0);gl.vertexAttribDivisor(0,1)
  return true
 }
 const B=new Float32Array(ALL*4),L=new Float32Array(ALL*4),A=new Float32Array(ALL*2),cells=new Uint8Array(ROW*ROW*2)
 const mix=(a,b,k)=>a+(b-a)*k,spread=()=>random()+random()-1
 // Lobes: share of the size, spring rate, damping. Different rates never line up.
 const lobes=[[.80,0,0],[.62,15,.16],[.54,21,.13],[.46,11,.2],[.36,27,.11]].map(([size,rate,damp])=>({size,rate,damp,x:0,y:0,vx:0,vy:0}))
 // The main drop as a link target. It is not a loose drop.
 const body={x:0,y:0,r:0}
 let drops=[],last,lx,ly,vx=0,vy=0,carry=0,grow=0,main=0,clock=0,shade=.2
 function reset(){
  drops=[];last=lx=undefined
  vx=vy=carry=grow=main=0
  for(const b of lobes)b.x=b.y=b.vx=b.vy=0
 }
 // One short step along the way of the pointer, h seconds long. pace is the
 // real speed, which differs from distance/h after a long frame.
 function move(x,y,px,py,h,s,most){
  const mx=x-lx,my=y-ly,soft=decay(55,h)
  // Mouse positions are whole pixels, so raw speed jumps from frame to frame.
  const ax=(px-vx)*soft,ay=(py-vy)*soft
  const lively=(1-.93*s.calm)*(1-.55*s.join),v=Math.hypot(vx,vy)
  const size=R*grow*Math.max(.34,(1-.4*s.calm)*(1-s.shrink*s.join))
  // Fling drops off by distance travelled, more when changing direction.
  carry+=(Math.hypot(mx,my)+Math.hypot(ax,ay)*.012)*lively
  while(carry>17){
   carry-=17*(.55+random()*1.1)
   if(drops.length>=most){carry=0;break}
   const k=random(),big=random(),n=v||1,side=spread()*(60+v*.20)*(.3+.7*lively),keep=.05+random()*.42
   const d={x:lx+mx*k+spread()*7,y:ly+my*k+spread()*7,
    vx:vx*keep-vy/n*side,vy:vy*keep+vx/n*side,
    size:(big>.82?7.5+random()*3.5:big>.4?3.6+random()*3:1.4+random()*1.8)*(.45+.55*lively),r:0,age:0,home:false,
    loose:.10+random()*.38,pull:70+random()*150,swirl:spread()*5,hold:14+random()*random()*52,cut:random()<.28,pinch:0,link:body}
   if(last&&!last.home)last.link=d
   last=d
   drops.push(d)
  }
  let out=0,gx=0,gy=0
  for(const d of drops){
   d.age+=h
   const dx=x-d.x,dy=y-d.y,l=Math.hypot(dx,dy)||1
   // Drift freely first, then the main drop draws it in harder and harder.
   const w=Math.max(0,d.age-d.loose*(1-.6*s.calm)),pull=d.pull*w*(9+w*30)*(1+1.5*s.calm),drag=Math.exp(-h*(3.2+w*7))
   const near=Math.min(3,.6+l/50)*h,turn=pull*d.swirl*.09*Math.min(1,l/80)
   d.vx=d.vx*drag+(dx*pull-dy*turn)/l*near
   d.vy=d.vy*drag+(dy*pull+dx*turn)/l*near+(w?0:240*near)
   d.x+=d.vx*h;d.y+=d.vy*h
   const gap=Math.hypot(x-d.x,y-d.y)
   if(gap>LEASH){d.x=x+(d.x-x)*LEASH/gap;d.y=y+(d.y-y)*LEASH/gap}
   if(!d.home&&w>0&&gap<Math.max(6,size*.8)){
    // Swallowed: its momentum sets the lobes sloshing.
    const f=d.size**2/90
    gx+=d.vx*f;gy+=d.vy*f;d.home=true
   }
   if(d.home){
    // It sinks into the main drop instead of vanishing at its edge.
    const k=decay(26,h)
    d.x=mix(d.x,x,k);d.y=mix(d.y,y,k);d.vx=mix(d.vx,vx,k);d.vy=mix(d.vy,vy,k)
    d.r*=1-k
   }else{
    d.r=mix(d.r,d.size,decay(38,h))
    out+=d.r*d.r
   }
  }
  drops=drops.filter(d=>!d.home||d.r>.35)
  main=mix(main,Math.sqrt(Math.max(size*size*.42,size*size-out*.42)),decay(24,h))
  body.x=x;body.y=y;body.r=main*.7
  lobes.forEach((b,i)=>{
   if(!i)return
   // The lobe feels the pointer's acceleration backwards, then swings through.
   const feel=.17*(.6+i*.18)*(1-.5*s.calm)
   b.vx+=-ax*feel+gx*.5*Math.sin(i*2.1+1);b.vy+=-ay*feel+gy*.5*Math.cos(i*1.7)
   const rest=main*.34,tx=Math.cos(i*2.4+clock*.9)*rest,ty=Math.sin(i*2.4+clock*.7)*rest
   b.vx+=((tx-b.x)*b.rate**2-2*b.damp*b.rate*b.vx)*h;b.vy+=((ty-b.y)*b.rate**2-2*b.damp*b.rate*b.vy)*h
   b.x+=b.vx*h;b.y+=b.vy*h
   const l=Math.hypot(b.x,b.y),far=main*1.75,slow=Math.exp(-13*h)
   if(l>far){b.x*=far/l;b.y*=far/l;b.vx*=slow;b.vy*=slow}
  })
  for(const d of drops){
   // A strand to a drop that sank now ends in the main drop.
   if(d.link.home)d.link=body
   const to=d.link,gap=Math.hypot(to.x-d.x,to.y-d.y)
   if(gap>d.hold+d.r+to.r)d.cut=true
   if(d.pinch>=1)d.pinch=Math.min(SNAP,d.pinch+(8+d.pinch*20)*h)
   else d.pinch=mix(d.pinch,d.cut?1.05:Math.min(.82,gap/(d.hold+12)*.8),decay(24,h))
  }
  vx+=ax;vy+=ay;lx=x;ly=y
 }
 // s: x, y, dt (real seconds since the last call), idle (1 moving, 0 at rest),
 // calm, join, shrink (size lost when joined), reach {x,y,r,pinch} toward other water, tint, sharp, most.
 // Returns true while something is still moving.
 function step(s){
  const dt=Math.max(.001,Math.min(.05,s.dt))
  // After a stall there is no telling how the pointer moved. Do not splash.
  if(lx===undefined||s.dt>.25){lx=s.x;ly=s.y;vx=vy=carry=0}
  const n=Math.ceil(dt*100-.01),h=dt/n,x0=lx,y0=ly
  const run=Math.hypot(s.x-x0,s.y-y0)/Math.max(s.dt,.001),most=Math.min(1,3600/Math.max(1,run))/Math.max(s.dt,.001)
  const px=(s.x-x0)*most,py=(s.y-y0)*most
  shade+=Math.hypot(s.x-x0,s.y-y0)*.0005
  for(let i=1;i<=n;i++){
   grow=mix(grow,1,decay(16,h))
   clock+=h*s.idle;shade+=h*.09*s.idle
   move(mix(x0,s.x,i/n),mix(y0,s.y,i/n),px,py,h,s,s.most)
  }
  draw(s)
  return drops.length>0||grow<.98||Math.hypot(vx,vy)>4||lobes.some(b=>Math.hypot(b.vx,b.vy)>1.5)
 }
 function draw(s){
  if(!ready())return
  const {x,y}=s
  let count=0
  let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9
  function add(bx,by,r,stretch,ux,uy,ex,ey,er,pinch){
   if(r<.3)return
   B.set([bx-x,by-y,r,stretch],count*4);L.set([ex-x,ey-y,er,pinch],count*4)
   const l=Math.hypot(ux,uy)
   A[count*2]=l>1?ux/l:1;A[count*2+1]=l>1?uy/l:0
   count++
   x0=Math.min(x0,bx);x1=Math.max(x1,bx);y0=Math.min(y0,by);y1=Math.max(y1,by)
  }
  const v=Math.hypot(vx,vy)
  lobes.forEach((b,i)=>add(x+b.x,y+b.y,main*b.size,Math.min(.35,v*.00016),vx,vy,x,y,main*.6,i&&Math.hypot(b.x,b.y)>main*.5?.1:SNAP))
  if(s.reach)add(s.reach.x,s.reach.y,s.reach.r,0,0,0,x,y,main*.6,s.reach.pinch)
  for(const d of drops)add(d.x,d.y,d.r,Math.min(.75,Math.hypot(d.vx,d.vy)*.0011),d.vx,d.vy,d.link.x,d.link.y,d.link.r,d.home?SNAP:d.pinch)
  const width=Math.round(SIZE*s.sharp)
  if(canvas.width!==width){canvas.width=canvas.height=width}
  const px=width/SIZE
  const left=Math.round((x0+x1-SIZE)/2),top=Math.round((y0+y1-SIZE)/2)
  canvas.style.transform='translate3d('+left+'px,'+top+'px,0)'
  // Shade only the cells that water or its shadow can reach.
  const ox=x-left,oy=y-top,margin=15+CELL*.71
  let used=0
  for(let j=0;j<ROW;j++)for(let i=0;i<ROW;i++){
   const cx=(i+.5)*CELL-ox,cy=(j+.5)*CELL-oy
   for(let k=0;k<count;k++){
    const a=k*4,qx=cx-B[a],qy=cy-B[a+1]
    let near=Math.hypot(qx,qy)<(B[a+2]+12)*(1+B[a+3])+margin-12
    if(!near&&L[a+3]<SNAP){
     const ex=L[a]-B[a],ey=L[a+1]-B[a+1],u=Math.max(0,Math.min(1,(qx*ex+qy*ey)/(ex*ex+ey*ey||1)))
     near=Math.hypot(qx-ex*u,qy-ey*u)<Math.max(B[a+2],L[a+2])+margin
    }
    if(near){cells[used*2]=i;cells[used*2+1]=j;used++;break}
   }
  }
  gl.viewport(0,0,width,width)
  gl.uniform4fv(at.b,B);gl.uniform4fv(at.l,L);gl.uniform2fv(at.axis,A)
  gl.uniform1i(at.count,count);gl.uniform2f(at.at,ox,oy)
  gl.uniform1f(at.tall,width);gl.uniform1f(at.px,px)
  gl.uniform1f(at.t,clock);gl.uniform1f(at.shade,shade);gl.uniform1f(at.tint,s.tint)
  gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT)
  gl.bufferSubData(gl.ARRAY_BUFFER,0,cells,0,used*2)
  gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,used)
  api.drops=drops.length;api.cells=used
 }
 build()
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();at=null})
 canvas.addEventListener('webglcontextrestored',()=>{build();reset()})
 const api={ready,step,reset,get lost(){return failed||gl.isContextLost()},drops:0,cells:0}
 return api
}
