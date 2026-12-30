// Sloshing water pointer. The main drop is always on the pointer. Lobes inside
// it lag and overshoot, and quick moves fling off drops that carry their own
// momentum, drift, and then get pulled back in.
const LOBES=5,N=24,ALL=LOBES+N,R=16,SIZE=680
const vertex=`#version 300 es
void main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0,1);}`
const fragment=`#version 300 es
precision highp float;
uniform vec4 b[${ALL}],l[${ALL}];uniform vec2 size;uniform float px,t;uniform vec2 vel[${ALL}];
out vec4 o;
vec3 hue(float x){x=fract(x)*5.;vec3 c[6]=vec3[6](vec3(.10,.95,.62),vec3(.08,.80,1.),vec3(.22,.42,1.),vec3(.66,.36,1.),vec3(1.,.68,.38),vec3(.10,.95,.62));int i=int(x);return mix(c[i],c[i+1],smoothstep(0.,1.,fract(x)));}
void join(vec2 q,float R,float id,inout float d,inout vec2 g,inout float r,inout float s){
 if(R<.2)return;
 float l=length(q),e=l-R,k=min(9.,2.5+R*.7),h=clamp(.5+.5*(d-e)/k,0.,1.);
 d=mix(d,e,h)-k*h*(1.-h);g=mix(g,q/max(l,.01),h);r=mix(r,R,h);s=mix(s,id,h);
}
void main(){
 vec2 p=vec2(gl_FragCoord.x,size.y-gl_FragCoord.y)/px;
 float d=1e3,w=0.,r=0.,s=0.;vec2 g=vec2(0);
 // A little wander in space, so no outline is a perfect circle.
 p+=vec2(sin(p.y*.17+t*5.1)+.6*sin(p.y*.31-t*3.7),sin(p.x*.15-t*4.3)+.6*sin(p.x*.29+t*6.1))*.85;
 for(int i=0;i<${ALL};i++){
  vec4 A=b[i],B=l[i];if(A.z<.3)continue;
  vec2 q=p-A.xy;
  // b.w is the stretch along the direction of travel.
  float sp=length(vel[i]);vec2 a=sp>1.?vel[i]/sp:vec2(1,0);float k1=1.+A.w;
  join(a*dot(q,a)/k1+vec2(-a.y,a.x)*dot(q,vec2(-a.y,a.x))*sqrt(k1),A.z,float(i),d,g,r,s);
  if(B.w>=1.||B.z<.3)continue;
  vec2 v=B.xy-A.xy;float len=length(v);if(len<1.)continue;
  float h=clamp(dot(q,v)/(len*len),0.,1.);
  join(q-v*h,mix(A.z,B.z,h)*(.9-B.w*pow(4.*h*(1.-h),.7)),float(i),d,g,r,s);
 }
 float a=clamp(.5-d*px,0.,1.);if(a<=0.){float sh=exp(-max(d,0.)*.45)*.22;o=vec4(0,0,0,sh);return;}
 float x=clamp(1.+d/max(r,1.),0.,1.);
 vec3 n=vec3(g*x,sqrt(1.-x*x));
 vec3 c=hue(dot(p,vec2(.0032,.0021))+t*.09+.2);
 float rim=pow(x,5.),L=max(0.,dot(n,normalize(vec3(-.5,-.65,.58))));
 float spec=pow(L,26.)*1.7,back=pow(max(0.,dot(n.xy,normalize(vec2(.55,.7)))),2.)*x;
 vec3 col=c*(.42+.95*back)+mix(c,vec3(1),.6)*rim*.95+spec;
 float al=clamp(.26+.5*rim+.28*back+spec,0.,1.);
 o=vec4(min(col,1.),1.)*vec4(vec3(1),al)*a;o.rgb=min(o.rgb,vec3(o.a));
}`
export function makeStreak(canvas,random=Math.random){
 const gl=canvas.getContext('webgl2',{premultipliedAlpha:true,antialias:false,preserveDrawingBuffer:!!window.keep});if(!gl)return
 const dpr=Math.min(1.5,devicePixelRatio||1);canvas.width=canvas.height=SIZE*dpr;canvas.style.width=canvas.style.height=SIZE+'px'
 const pr=gl.createProgram()
 for(const [k,s] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){const h=gl.createShader(k);gl.shaderSource(h,s);gl.compileShader(h);if(!gl.getShaderParameter(h,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(h));gl.attachShader(pr,h)}
 gl.linkProgram(pr);gl.useProgram(pr);const U=n=>gl.getUniformLocation(pr,n),ub=U('b'),ul=U('l'),uv=U('vel'),ut=U('t')
 gl.viewport(0,0,canvas.width,canvas.height);gl.uniform2f(U('size'),canvas.width,canvas.height);gl.uniform1f(U('px'),dpr);gl.enable(gl.SCISSOR_TEST)
 const B=new Float32Array(ALL*4),L=new Float32Array(ALL*4),V=new Float32Array(ALL*2),mix=(a,b,k)=>a+(b-a)*k
 const spread=()=>random()+random()-1
 // Lobes: share of the size, spring rate, damping. Different rates never line up.
 const lobes=[[.80,0,0],[.62,15,.16],[.54,21,.13],[.46,11,.2],[.36,27,.11]].map(([size,rate,damp])=>({size,rate,damp,x:0,y:0,vx:0,vy:0}))
 const drops=Array.from({length:N},()=>({r:0,live:false}))
 let lx,ly,pvx=0,pvy=0,carry=0,last=null
 return {step(x,y,dt,time){
  if(lx===undefined){lx=x;ly=y}
  const mx=x-lx,my=y-ly,vx=mx/dt,vy=my/dt,v=Math.hypot(vx,vy)
  const ax=vx-pvx,ay=vy-pvy
  // Fling drops off by distance travelled, more when changing direction.
  carry+=Math.hypot(mx,my)+Math.hypot(ax,ay)*.012
  while(carry>17){
   carry-=17*(.55+random()*1.1)
   const d=drops.find(d=>!d.live);if(!d){carry=0;break}
   const k=random(),big=random()
   const n=v||1,side=spread()*(60+v*.20),keep=.05+random()*.42
   Object.assign(d,{live:true,x:lx+mx*k+spread()*7,y:ly+my*k+spread()*7,
    vx:pvx*keep-vy/n*side,vy:pvy*keep+vx/n*side,
    size:big>.82?7.5+random()*3.5:big>.4?3.6+random()*3:1.4+random()*1.8,r:0,age:0,
    loose:.10+random()*.38,pull:70+random()*150,swirl:spread()*5,hold:14+random()*random()*52,cut:random()<.28,pinch:0,link:null})
   if(last?.live)last.link=d
   last=d
  }
  let out=0,gx=0,gy=0
  for(const d of drops){
   if(!d.live)continue
   d.age+=dt
   const dx=x-d.x,dy=y-d.y,l=Math.hypot(dx,dy)||1
   // Drift freely first, then the main drop draws it in harder and harder.
   const w=Math.max(0,d.age-d.loose),pull=d.pull*w*(9+w*30),drag=Math.exp(-dt*(3.2+w*7))
   d.vx=d.vx*drag+(dx/l*pull-dy/l*pull*d.swirl*.09*Math.min(1,l/80))*dt*Math.min(3,.6+l/50)
   d.vy=d.vy*drag+(dy/l*pull+dx/l*pull*d.swirl*.09*Math.min(1,l/80)+(w?0:240))*dt*Math.min(3,.6+l/50)
   d.x+=d.vx*dt;d.y+=d.vy*dt
   if(l>330){d.x=x-dx*330/l;d.y=y-dy*330/l}
   d.r=mix(d.r,d.size,1-Math.exp(-dt*38))
   if(w>0&&l<R*.8){
    // Swallowed: its momentum sets the lobes sloshing.
    const f=d.size**2/90;gx+=d.vx*f;gy+=d.vy*f;d.live=false;continue
   }
   out+=d.r*d.r
  }
  const main=Math.sqrt(Math.max(R*R*.42,R*R-out*.42))
  lobes.forEach((b,i)=>{
   if(i){
    // The lobe feels the pointer's acceleration backwards, then swings through.
    b.vx+=-ax*.17*(.6+i*.18)+gx*.5*Math.sin(i*2.1+1);b.vy+=-ay*.17*(.6+i*.18)+gy*.5*Math.cos(i*1.7)
    const rest=main*.34,tx=Math.cos(i*2.4+time*.9)*rest,ty=Math.sin(i*2.4+time*.7)*rest
    b.vx+=((tx-b.x)*b.rate**2-2*b.damp*b.rate*b.vx)*dt;b.vy+=((ty-b.y)*b.rate**2-2*b.damp*b.rate*b.vy)*dt
    b.x+=b.vx*dt;b.y+=b.vy*dt
    const l=Math.hypot(b.x,b.y),most=main*1.75;if(l>most){b.x*=most/l;b.y*=most/l;b.vx*=.8;b.vy*=.8}
   }
   B.set([x+b.x,y+b.y,main*b.size,Math.min(.35,v*.00016)],i*4);L.set([0,0,0,1],i*4);V.set([vx,vy],i*2)
   if(i&&Math.hypot(b.x,b.y)>main*.5)L.set([x,y,main*.6,.1],i*4)
  })
  let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9
  drops.forEach((d,i)=>{
   const k=i+LOBES
   if(!d.live){B.set([0,0,0,0],k*4);L.set([0,0,0,1],k*4);return}
   const to=d.link?.live?d.link:d===last?{x,y,r:main*.7}:null
   if(to){
    const gap=Math.hypot(to.x-d.x,to.y-d.y)
    if(gap>d.hold+d.r+to.r)d.cut=true
    d.pinch=mix(d.pinch,d.cut?1.05:Math.min(.82,gap/(d.hold+12)*.8),1-Math.exp(-dt*24))
    L.set([to.x,to.y,to.r,d.pinch],k*4)
   }else L.set([0,0,0,1],k*4)
   B.set([d.x,d.y,d.r,Math.min(.75,Math.hypot(d.vx,d.vy)*.0011)],k*4);V.set([d.vx,d.vy],k*2)
  })
  for(let i=0;i<ALL;i++)if(B[i*4+2]){x0=Math.min(x0,B[i*4]);x1=Math.max(x1,B[i*4]);y0=Math.min(y0,B[i*4+1]);y1=Math.max(y1,B[i*4+1])}
  const left=Math.round((x0+x1-SIZE)/2),top=Math.round((y0+y1-SIZE)/2)
  for(let i=0;i<ALL;i++){B[i*4]-=left;B[i*4+1]-=top;L[i*4]-=left;L[i*4+1]-=top}
  canvas.style.transform=`translate3d(${left}px,${top}px,0)`
  gl.uniform4fv(ub,B);gl.uniform4fv(ul,L);gl.uniform2fv(uv,V);gl.uniform1f(ut,time)
  gl.scissor(0,0,canvas.width,canvas.height);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT)
  // Shade only the part that holds water.
  const m=34;gl.scissor((x0-left-m)*dpr,(SIZE-(y1-top)-m)*dpr,(x1-x0+2*m)*dpr,(y1-y0+2*m)*dpr);gl.drawArrays(gl.TRIANGLES,0,3)
  lx=x;ly=y;pvx=vx;pvy=vy
 }}
}
