import {GRAVITY,decay,spring} from './motion.js?v=1'
// The last part of the journey: onto the first leaf, onto the second, and into
// the pond. stack.js draws the drop, this module says where it is.
//
// Scroll only picks the stop wanted. Between stops the drop falls or is thrown
// in page coordinates under the one GRAVITY, so a flight always finishes and is
// fixed to the page, not to the scroll position. On a leaf it rolls to the tip,
// gathers and hangs there until it is wanted further down.
//
// Stops: 0 with stack.js, 1 and 2 the leaves, 3 the pond. Phones also use 1.5
// and 2.5, a lane in the margin where the drop waits while the copy passes.
const {sqrt,max,min,PI,abs,sin,cos,atan2}=Math
const mix=(a,b,p)=>a+(b-a)*p,smooth=(a,b,x)=>{x=max(0,min(1,(x-a)/(b-a)));return x*x*(3-2*x)}
const DOWN=.42,UP=.74 // where it lands on the midrib, coming from above or below
const RESTING=.22 // stretch of a drop that just hangs, in radii
export function makeDescent(leaves,reduced){
 let mode='free',stop=0,want=0,P={x:0,y:0},r=20,u=DOWN,speed=0,wait=0,held=0,stretch=0,crouch=0,fresh=1
 let flight=null,impact=-99,power=1,bloom=0,neck=0,hit=0,angle=PI/2,V={x:0,y:0}
 const hang=spring({rate:13,damping:.26},RESTING),swing=spring({rate:6.5,damping:.12})
 const load=[0,0],film=leaves.map(()=>({from:DOWN,to:DOWN,wet:0}))
 const order=[0,1,1.5,2,2.5,3]
 const body=()=>min(46,leaves[0].rect.width*.060)
 function choose(s,tall){
  if(!s.called)return 0
  const {H}=s,first=leaves[0],second=leaves[1],seen=(y,now,on,off)=>y<H*(want>=now?off:on)
  let w=0
  if(seen(first.at(DOWN).y,1,.86,.97))w=1
  if(tall&&w&&seen(first.at(1).y,1.5,.15,.23))w=1.5
  if(seen(second.at(DOWN).y,2,tall?.70:.84,tall?.80:.98))w=2
  if(tall&&w===2&&seen(second.at(1).y,2.5,.15,.23))w=2.5
  if(s.pool.top<H*(want>=3?(tall?.27:.36):(tall?.19:.29)))w=3
  return w
 }
 // Where a stop is now, in window coordinates, and how big the drop is there.
 function place(k,s,at){
  const {W,H}=s
  if(k===0)return {...s.home}
  if(k===1||k===2){const q=leaves[k-1].at(at),R=body();return {x:q.x,y:q.y-R*.06,r:R*.94}}
  if(k===3)return {...s.pool.hit}
  return {x:k===1.5?W-15:15,y:H*.46,r:13}
 }
 function launch(to,s,from=0){
  const {H}=s,g=GRAVITY*H,at=to<stop?UP:DOWN
  const end=place(to,s,at)
  let {x,y}=P,v=from
  // Out of sight it may start at the edge it is about to cross.
  if(y<-2*r){y=-2*r;v=max(v,H*.75);x=mix(x,end.x,.6)}
  if(y>H+2*r)y=H+2*r
  const dy=end.y-y
  let T
  if(dy>H*.05){v=v||-.16*H;T=(-v+sqrt(v*v+2*g*dy))/g}
  else{const over=H*.07;v=-sqrt(2*g*(over-dy));T=-v/g+sqrt(2*over/g)}
  flight={to,at,x,y:y+scrollY,vx:(end.x-x)/T,vy:v,T,time:0,ex:end.x,ey:end.y+scrollY,r}
  mode='air';stop=to
 }
 function arrive(s,t){
  const {to,at,vy,T}=flight,v=vy+GRAVITY*s.H*T
  flight=null
  if(to===0)mode='free'
  else if(to===3){mode='sunk';impact=t;power=1}
  else if(to%1){mode='lane';V={x:0,y:v}}
  else{
   mode='leaf';u=at;speed=0;wait=.20;held=stretch=crouch=0;fresh=0
   hang.value=RESTING;hang.velocity=0
   leaves[to-1].push(min(3.4,1.3*max(.5,v/s.H)));hit=5
   const f=film[to-1];f.from=u-.05;f.to=u;f.wet=.35
  }
 }
 function letGo(s,to){
  // The blade is free of the weight and springs back.
  leaves[stop-1].push(-1.5)
  const v=2.6*r/.42
  if(to%1){mode='lane';stop=to;V={x:0,y:v}}
  else launch(to,s,v)
  neck=hang.value+.2
 }
 const self={
  get stop(){return stop},
  // s: W, H, called (stack.js has let the drop go on), from (its place), home
  // (where stack.js takes it back), pool (top, height, hit).
  step(s,t,dt){
   const {W,H}=s,tall=W<=820,g=GRAVITY*H
   const steps=max(1,Math.ceil(dt/.02)),R=body()
   hit=0
   if(reduced)return this.still(s)
   leaves.forEach((leaf,i)=>{
    const on=mode==='leaf'&&stop===i+1
    load[i]+=((on?1+.22*stretch+1.1*crouch:0)-load[i])*decay(on?16:40,dt)
    leaf.step({t,dt,weight:load[i],u:on?u:1,kick:s.kick(leaf.rect,t)})
   })
   want=choose(s,tall)
   // After a jump nobody waits for a fall, and the pond keeps the drop while the
   // form is still made of it.
   if(s.skip&&want===3&&mode!=='sunk'){mode='sunk';stop=3;flight=null;impact=-99;P={...s.pool.hit}}
   const asked=want
   if(s.hold&&mode==='sunk')want=3
   const stops=tall?order:order.filter(k=>k%1===0)
   if(mode==='free'){P={x:s.from.x,y:s.from.y};r=s.from.r;stop=0}
   const away=y=>y<-1.5*r||y>H+1.5*r
   const lost=mode!=='air'&&mode!=='free'&&away(P.y)
   // The next stop on the way, or the wanted one if nobody can see the drop.
   const next=want===stop?stop:lost||mode==='free'&&P.y<0?want:stops[stops.indexOf(stops.includes(stop)?stop:Math.floor(stop))+(want>stop?1:-1)]
   if(mode==='air'){
    const f=flight
    f.time+=dt
    if(f.time>=f.T){P=place(f.to,s,f.at);r=P.r;arrive(s,t)}
    else{
     const k=f.time/f.T,e=place(f.to,s,f.at),bend=k*k*k
     P={x:f.x+f.vx*f.time+(e.x-f.ex)*bend,y:f.y+f.vy*f.time+.5*g*f.time**2+(e.y+scrollY-f.ey)*bend-scrollY}
     V={x:f.vx,y:f.vy+g*f.time};r=mix(f.r,e.r,smooth(.1,1,k))
     angle=atan2(V.y,V.x)
     // A jump left this flight behind.
     if(want!==stop&&away(P.y)&&away(e.y)){if(want===0)mode='free';else launch(want,s)}
    }
   }else if(mode==='free'){if(want>0)launch(next,s)}
   else if(mode==='sunk'){
    P={...s.pool.hit};V={x:0,y:0}
    if(want<3){
     if(want===0&&away(P.y))mode='free'
     else{impact=t;power=.42;r=P.r;stop=3;launch(next,s)}
    }
   }else if(want===0&&lost)mode='free'
   else if(mode==='lane'){
    if(next!==stop&&(lost||abs(P.x-place(stop,s).x)<6))launch(next,s)
    else{
     // Out into the margin first, then down it.
     const e=place(stop,s),kx=11,ky=6,d=dt/steps
     for(let i=0;i<steps;i++){
      V.x+=(kx*kx*(e.x-P.x)-2*kx*V.x)*d;V.y+=(ky*ky*(e.y-P.y)-2*ky*V.y)*d
      P.x+=V.x*d;P.y+=V.y*d
     }
     r+=(e.r-r)*decay(7,dt)
    }
   }else if(mode==='leaf'){
    if(lost&&next!==stop)launch(next,s)
    else{
     const leaf=leaves[stop-1],down=next>stop,up=next<stop
     fresh+=dt
     wait-=dt
     if(up){
      // The leaf dips under it, then throws it.
      crouch=min(1,crouch+dt/.30)
      u+=(min(u,.93)-u)*decay(14,dt);speed=0;held=0;stretch=0
      hang.step(RESTING,dt)
     }else if(u<1){
      crouch=max(0,crouch-dt*4)
      if(wait<0)for(let i=0;i<steps;i++){
       const q=leaf.at(u)
       speed+=(g*max(.36,q.ty)*.74-2.3*speed)*dt/steps
       u=min(1,u+speed/q.length*dt/steps)
      }
      if(u===1){hang.velocity+=min(9,speed/r*.55);swing.velocity-=speed/r*.16*(leaf.mirrored?-1:1);held=0}
     }else{
      held+=dt
      // Pulled longer and longer by its own weight, until the neck gives way.
      if(down&&held>.45)stretch=min(1,stretch+dt/.42);else stretch=max(0,stretch-dt*3)
      hang.step(RESTING+1.25*stretch*stretch,dt)
      swing.step(0,dt)
     }
     r+=(R*mix(.94,1.04,smooth(0,.8,held))-r)*decay(8,dt)
     const q=leaf.at(u),under=smooth(.88,1,u)
     const tip=1.18+hang.value,a=swing.value*.5
     const x=q.x+r*under*tip*sin(a),y=q.y+r*mix(-.06,tip*cos(a),under)
     V={x:q.tx*speed,y:q.ty*speed}
     P={x,y}
     let turn=mix(q.angle,PI/2-a,under)
     angle=turn;neck=under*max(0,hang.value-RESTING*.4)
     const f=film[stop-1]
     f.to=min(1,u);f.wet+=(1-f.wet)*decay(5,dt);f.from=max(f.from,mix(f.from,u-.30,decay(.8,dt)))
     if(up&&crouch===1){leaf.push(-3.2);launch(next,s);load[stop-1]=0}
     else if(stretch===1&&down)letGo(s,next)
    }
   }
   if(mode!=='leaf')neck*=1-decay(15,dt)
   if(mode==='lane')angle=atan2(V.y,V.x)
   film.forEach((f,i)=>{if(mode!=='leaf'||stop!==i+1)f.wet*=1-decay(.55,dt)})
   const age=mode==='air'&&stop===3?flight.time-flight.T:t-impact
   // Only used where contact.js cannot draw the last scene.
   const reveal=mode==='sunk'
   bloom=max(0,min(1,bloom+dt*(reveal?1/2.1:-1/.7)))
   return this.finish(s,{age:age<6?age:-5,wanted:asked,sunk:mode==='sunk',spread:bloom*bloom*(3-2*bloom)*smooth(tall?.27:.36,tall?.08:.17,s.pool.top/H)})
  },
  // Text has the right of way: where phones have copy, the drop passes behind the
  // page. It is in front near the leaves, and over the pond, which is opaque.
  front(s){
   if(s.W>820||mode==='leaf'||P.y+r*1.6>s.pool.top)return true
   return leaves.some(({rect})=>P.y>rect.top-r*3&&P.y<rect.bottom+r)
  },
  finish(s,more){
   const on=mode==='leaf'?leaves[stop-1]:null,resting=on?smooth(.88,1,u):0
   leaves.forEach((leaf,i)=>{
    const f=film[i],gap=flight&&stop===i+1?max(0,1-abs(P.y-leaf.at(flight.at).y)/(r*3)):0
    leaf.mark({...P,r},on===leaf?1-resting:gap*gap*.6,f.from,f.to,f.wet)
    leaf.draw(s.quality)
   })
   const strip=[]
   if(on){
    strip.push([P.x,P.y,r])
    if(resting>.5){const q=on.at(1);strip.push([mix(P.x,q.x,.6),mix(P.y,q.y,.6),r*.42],[q.x,q.y,r*.3])}
    for(let i=1;i<9;i++){const at=u-i*.035;if(at<film[stop-1].from)break;const q=on.at(at);strip.push([q.x,q.y,r*(.42-.03*i)])}
   }
   return {
    own:mode!=='free'&&(!reduced||leaves[0].rect.top<s.H*.75),x:P.x,y:P.y,r,vx:V.x,vy:V.y,angle,hit,
    // Free flight stretches with speed. On the leaf the shape is given.
    stretch:on?mix(min(.42,Math.hypot(V.x,V.y)/s.H*.62),.06,resting):null,
    taper:on?mix(min(.55,Math.hypot(V.x,V.y)/s.H*1.1),.92,resting):null,neck,
    page:mode!=='lane',front:this.front(s),shown:mode!=='sunk',water:s.pool.hit.y,floor:s.pool.top+s.pool.height+scrollY,sinking:mode==='air'&&stop===3||mode==='sunk'||s.pool.top<s.H&&mode==='air',
    near:mode==='leaf'||mode==='air',power,...more,active:!!on,strip
   }
  },
  // One settled picture, for reduced motion: the drop hangs from the leaf in view.
  still(s){
   const {H}=s
   let i=0
   leaves.forEach((leaf,k)=>{if(leaf.rect.top<H*.72)i=k})
   leaves.forEach((leaf,k)=>{leaf.step({t:0,dt:0,weight:k===i?1:0,u:1,still:true});film[k].wet=0})
   mode='leaf';stop=i+1;u=1;r=body()*1.04;hang.value=RESTING;V={x:0,y:0};angle=PI/2;neck=RESTING*.6
   const q=leaves[i].at(1)
   P={x:q.x,y:q.y+r*(1.18+RESTING)}
   return this.finish(s,{age:-5,spread:1})
  }
 }
 return self
}
