import {makeSpill,BLOBS,FIELDS,SPLASH} from './spill.js?v=1'
import {GRAVITY,decay,every,spring,springs} from './motion.js?v=1'
// The end of the journey. The scene opens inside the ripple where the drop fell,
// the pond throws a drop back up, and that drop spreads into the contact form.
//
// Two clocks. `open` runs along the opening and turns round when the visitor
// leaves. The letter (the water of the form) has its own, so that it can also
// come back later, or arrive without the opening after a jump. The form itself
// is ordinary HTML from form.js and works at any moment, with or without this.
//
// Lengths are those of the drawings (see spill.js), measured from the footer.
const {sin,cos,sqrt,max,min,abs,exp,hypot,atan2,PI}=Math
const mix=(a,b,p)=>a+(b-a)*p,clamp=x=>min(1,max(0,x)),smooth=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)}
const THROW=.83 // seconds after the impact at which the column lets its drop go
const COVERED=1.55,END=3.05 // the ripple fills the page, the camera has come to rest
const HEAD=.098,HEIGHT=.835 // the drop on the column, in splash units
// Colours of the five drops, along the cycle of the water.
const tones=[.53,.71,.886,1.066,1.29],SEND=1.03
// Where beads stay on the dry patches, clear of the text: x, y in half sizes, radius.
const dew=[[0,.93,.45,3.4],[1,.87,-.5,2.8],[1,.95,.22,3.6],[1,.90,.60,4],[2,.86,.05,4.6],[2,.94,.24,5.4]]
const splats=[[-345,-125,17],[-327,135,12],[340,-175,14],[355,185,20],[15,310,16],[-165,287,9],[165,-275,12]]

export function makeContact({footer,wave,sea,reduced}){
 const canvas=document.createElement('canvas')
 canvas.id='contact-water';canvas.setAttribute('aria-hidden','true')
 footer.querySelector('.wave-scene').after(canvas)
 let spill=null,lost=false
 const wrap=footer.querySelector('.wrap')
 const find=q=>footer.querySelector(q)
 // Without WebGL 2, and until it is ready, the page below is complete by itself.
 function plain(){lost=true;canvas.hidden=true;footer.classList.remove('live','waiting');footer.style.removeProperty('--wet')}
 function prepare(){
  if(spill||lost)return
  try{spill=makeSpill(canvas)}catch(error){console.warn(error)}
  if(!spill){plain();return}
  canvas.addEventListener('webglcontextlost',plain)
  spill.wood.addEventListener('load',()=>{live();changed()})
 }
 let changed=()=>{},warmed=false
 // Draws everything once, tiny and unseen, so that no shader is new when it counts.
 function warm(){
  if(stale)measure()
  if(!L)return
  warmed=true
  letter.mode='sheet';letter.time=9;wide.value=high.value=dry.value=1
  const all=water(0,0)
  letter.mode='none';letter.time=wide.value=high.value=dry.value=0
  spill.draw({width:L.W,height:L.H,unit:L.unit,density:.15,t:0,tall:L.tall,hit,rest:hit,R:.3,zoom:1,near:1,rings:.8,wash:0,opening:true,ribbon:null,sea:null,pond:false,scenePixels:20000,water:all,
   splash:{age:.3,power:1,size:splashSize(),ball:.2,neck:.5,column:.3,density:.3,coarse:L.tall}})
 }
 function show(on){const v=on?'':'hidden';if(canvas.style.visibility!==v)canvas.style.visibility=v}
 function live(){footer.classList.add('live');if(!reduced&&state.open<=0&&!state.settled)footer.classList.add('waiting')}

 // Layout: read once, and again when something in the footer changes size.
 let L=null,stale=true
 const watch=new ResizeObserver(()=>{stale=true;changed()})
 function measure(){
  stale=false
  const form=find('.letter'),W=footer.clientWidth,H=footer.clientHeight
  if(!form||!W||!H){L=null;stale=true;return}
  const from=footer.getBoundingClientRect(),k=1/((W<=820?680:690)/form.offsetWidth)
  // Offsets, so that transitions of the page do not count.
  const box=el=>{
   let x=0,y=0,n=el
   while(n&&n!==footer){x+=n.offsetLeft;y+=n.offsetTop;n=n.offsetParent}
   return {x:(x+el.offsetWidth/2)/k,y:(y+el.offsetHeight/2)/k,w:el.offsetWidth/2/k,h:el.offsetHeight/2/k}
  }
  const drops=[...footer.querySelectorAll('.channels .drop')].filter(n=>n.offsetWidth).map(box)
  const sent=find('.sent button')
  // A drop that is under way was aimed at the old layout.
  if(L&&(L.W!==W||L.H!==H)&&letter.mode==='leap')if(letter.path.sink)letter.mode='none';else splat(0)
  L={W,H,unit:k,top:from.top+scrollY,card:box(form),fields:[...form.querySelectorAll('input:not([type=hidden],[type=checkbox]),textarea')].map(box),send:box(form.querySelector('.send')),again:sent?.offsetWidth?box(sent):null,drops,tall:W<=820}
 }
 for(const el of [footer,wrap])watch.observe(el)
 document.fonts.ready.then(()=>{stale=true;changed()})

 const state={open:0,settled:false}
 let hit=[.5,.7],going=0,wash=0,origin=null,was=0,far=-9,leaving=false,shown=false,arrived=0,crown=null
 const letter={mode:'none',time:0,path:null}
 const wide=spring({rate:10,damping:.42}),high=spring({rate:8.6,damping:.40}),dry=spring({rate:7.5,damping:1}),jig=spring({rate:17,damping:.16})
 const lit=Array.from({length:FIELDS},()=>spring({rate:13,damping:1})),bad=Array.from({length:FIELDS},()=>spring({rate:10,damping:1}))
 const rise=tones.map(()=>spring({rate:13,damping:.62})),grip=spring({rate:14,damping:.5}),swell=tones.map(()=>spring({rate:16,damping:.4}))
 const a=new Float32Array(BLOBS*4),b=new Float32Array(BLOBS*4),beads=new Float32Array(48)
 let sheet='open',wanted=null,strips=[]
 // How the ripple grows: with the splash at first, then over everything.
 const small=()=>L?min(1,L.W/(L.H*.62)):1
 const reach=o=>o<=0?0:small()*.42*o**.75+3.2*max(0,o-.9)**2
 const glide=o=>1+.22*smooth(1.22,1.68,o)*(1-smooth(1.66,END,o))
 const splashSize=()=>L.H*.478*small()/(SPLASH*L.unit)
 const g=()=>GRAVITY*L.H/L.unit
 // The throw of the rebound, solved so that the drop parts at THROW.
 function column(){
  const u=SPLASH*splashSize()*.946,pull=g()/u,end=.6*L.H/L.unit/u,rise=HEIGHT+HEAD,start=sqrt(end*end+2*pull*rise)
  return {pull,end,start,from:THROW-(start-end)/pull}
 }
 function throwTo(x,y,r,vy,to,R,curve=1.5){
  // Along x it speeds up with the camera, along y only gravity acts.
  const G=g(),dy=to.y-y
  if(vy*vy+2*G*dy<0)vy=-sqrt(-2*G*dy)*1.03
  const T=max(.16,(-vy+sqrt(max(0,vy*vy+2*G*dy)))/G)
  letter.mode='leap';letter.time=0
  letter.path={T,r,R,x,y,at:s=>({x:mix(x,to.x,clamp(s/T)**curve),y:y+vy*s+.5*G*s*s})}
  letter.path.vy=s=>vy+G*s
 }
 function fromAbove(){
  if(!L)return
  throwTo(L.card.x+(L.tall?0:40),-90,L.tall?44:56,.25*L.H/L.unit,L.card,L.tall?56:62,1)
 }
 function splat(speed){
  letter.mode='sheet';letter.time=0
  wide.value=high.value=0;wide.velocity=9;high.velocity=6;dry.value=dry.velocity=0
  jig.velocity+=min(5,speed/g()*2.4)
 }
 // Arriving without the show: after a jump, a key press, or when nothing came.
 function settle(){
  if(state.settled||!spill?.ready)return
  state.settled=true
  if(state.open<COVERED){wash=max(wash,.001);state.open=END}
  going=1;leaving=false
  footer.classList.remove('waiting')
  if(letter.mode==='none'&&sheet==='open')fromAbove()
 }
 footer.addEventListener('focusin',e=>{if(wrap.contains(e.target)&&!state.settled&&state.open<COVERED)settle()})
 document.addEventListener('click',e=>{if(e.target.closest?.('a[href="#contact"]'))wanted=performance.now()})
 if(location.hash==='#contact')wanted=performance.now()

 // What the form reports: typing, sending, sent, failed, open again.
 footer.addEventListener('letter',e=>{
  const {kind}=e.detail
  if(kind==='type')jig.velocity+=.35
  else if(kind==='sending')jig.velocity+=2.2
  else if(kind==='failed')jig.velocity-=3
  else if(kind==='sent'){
   sheet='sent';stale=true
   if(!reduced&&spill?.ready&&letter.mode==='sheet'&&onScreen())e.detail.wait=new Promise(done=>{letter.mode='curl';letter.time=0;letter.done=done;setTimeout(done,2200)})
   else{letter.mode='gone';letter.time=9}
  }else if(kind==='done')stale=true
  else if(kind==='again'){
   sheet='open';stale=true
   if(reduced||!spill?.ready)letter.mode='none'
   else{measure();fromAbove()}
  }
  changed()
 })
 let bottom=1e9
 const onScreen=()=>{const r=footer.getBoundingClientRect();return r.top<innerHeight*.8&&r.bottom>0}

 // The blobs: 0-9 the five drops, 10 the button, 11-12 arms of the splat, 13-15
 // the drop in flight, 16-20 what it sheds, 21-27 what the splat throws off.
 const put=(i,x,y,r,id=0,x2=x,y2=y,r2=r,pin=0)=>{a.set([x,y,max(0,r),id],i*4);b.set([x2,y2,max(0,r2),pin],i*4)}
 function water(t,dt){
  a.fill(0);b.fill(0);strips=[]
  const {card,unit}=L,m=letter,up=g(),scale=L.tall?.82:1,base=(L.tall?.8145:.897)+(t-origin)*.02
  // Colours meet on the short way round.
  const near=(tone,to)=>tone+Math.round(to-tone)
  L.drops.forEach((q,i)=>{
   if(i>4)return
   const s=max(0,rise[i].value),r=q.w*.98*s*(1+.05*swell[i].value),y=q.y+(1-min(1,s))*90,tone=tones[i]+.035*sin(t*.35+i*1.7)
   if(s<.03)return
   put(i*2,q.x,y,r,tone);put(i*2+1,q.x+r*.22*cos(t*.5+i),y+r*.16+r*.05*sin(t*.8+i*2),r*.86,tone+.03)
   strips.push([q.x*unit,y*unit,r*unit,-1])
  })
  let cx=card.x,cy=card.y,hw=0,hh=0,corner=60,rough=0,clear=0,busy=true
  const send=base+(L.send.y-card.y)*.001+(L.send.x-card.x)*.00065
  if(m.mode==='leap'||m.mode==='away'){
   const {T,at,r,R}=m.path,s=m.time,p=at(s),k=clamp(s/T),size=mix(r,R,k**1.4),tone=near(.60,base)
   // The tail follows the speed: long when it is fast, gone at the top of the arc.
   const e=at(max(0,s-.02)),o=at(max(0,s-.02)+.02),vx=(o.x-e.x)*50,vy=(o.y-e.y)*50,v=max(1,hypot(vx,vy))
   const long=min(3.4,v*.20/size)*size*smooth(0,.14,s),lean=clamp(long/size/1.6),bent=atan2(vy,vx)
   const q=[.36,.70,1].map((d,i)=>{const w=bent+PI+(vx>0?1:-1)*.16*i*lean;return {x:p.x+cos(w)*long*d,y:p.y+sin(w)*long*d}})
   put(13,p.x,p.y,size,tone,q[0].x,q[0].y,size*mix(.98,.60,lean))
   put(14,q[0].x,q[0].y,size*mix(.98,.60,lean),tone,q[1].x,q[1].y,size*mix(.94,.24,lean))
   put(15,q[1].x,q[1].y,size*mix(.94,.24,lean),tone,q[2].x,q[2].y,size*mix(.9,.11,lean),.8*lean)
   for(let i=0;i<5;i++){
    const born=T*(.10+.13*i),d=s-born
    if(d<0)continue
    const o=at(born),v=m.path.vy(born)
    put(16+i,o.x+(at(born+.05).x-o.x)*8*d+(i%2?1:-1)*(8+60*d),o.y+v*.55*d+.5*up*d*d*.8,[12,8,10,6,13][i]*scale*(1-smooth(.25,.55,d)),tone)
   }
   clear=m.mode==='away'?.35:1-smooth(.75,1,k)*.8
   strips.push([p.x*unit,p.y*unit,size*unit,-1])
  }else if(m.mode==='sheet'||m.mode==='curl'||m.mode==='leave'){
   const f=m.time,R=L.tall?56:62,soft=v=>v>1?1+(v-1)*(L.tall?.12:.32):max(0,v)
   hw=mix(R,card.w,soft(wide.value));hh=mix(R,card.h,soft(high.value))
   const full=clamp(min(wide.value,high.value)),young=m.mode==='sheet'?exp(-f*2.7):0
   corner=mix(min(hw,hh),mix(L.tall?66:62,170,m.mode==='sheet'?1-smooth(.35,1.05,f):1-full),smooth(0,.35,full))
   rough=(10+(L.tall?22:34)*young)*smooth(0,.3,full)+abs(jig.value)*7*full
   clear=m.mode==='sheet'?.2*(1-smooth(0,.18,f)):0
   if(young>.02){
    const e=sin(PI*clamp(f/.62))**.8*(f<.62?1:0),x=hw/270*.92,y=hh/215*.92
    if(e>0){
     put(11,cx-235*x*mix(.6,1,e),cy+175*y*mix(.6,1,e),52*e*scale,base+.1,cx-285*x*mix(.5,1,e),cy+235*y*mix(.5,1,e),22*e*scale)
     put(12,cx+255*x*mix(.6,1,e),cy-175*y*mix(.6,1,e),50*e*scale,base-.05,cx+313*x*mix(.5,1,e),cy-229*y*mix(.5,1,e),20*e*scale)
    }
    splats.forEach(([dx,dy,r],i)=>{
     const far=.45+.75*(1-exp(-f*4.6)),fit=L.tall?.86:1
     put(21+i,cx+dx*far*fit,cy+dy*far+.5*up*f*f*.35,r*scale*smooth(0,.05,f)*(1-smooth(.38,.85,f)),base+.2+i*.05)
    })
   }
   busy=young>.12||m.mode!=='sheet'
   // The button is a heavy drop that hangs from the lower edge.
   const grown=smooth(.45,1,dry.value)*full*(1+.07*grip.value),h=min(L.send.h,60),w=max(0,L.send.w-h)
   if(grown>.02){
    const y=L.send.y+3*sin(t*1.1)-(1-grown)*40,tone=near(SEND+.02*sin(t*.4),send)
    put(10,L.send.x-w,y,h*grown,tone,L.send.x+w,y+1.5*sin(t*1.7),h*.97*grown)
   }
  }
  if(sheet==='sent'&&L.again&&(m.mode==='gone')){
   const q=L.again,h=min(q.h,60),w=max(0,q.w-h),s=smooth(0,.5,m.time)
   put(10,q.x-w,q.y+(1-s)*50,h*s,SEND+.02*sin(t*.4),q.x+w,q.y+(1-s)*50+1.5*sin(t*1.7),h*.97*s)
   strips.push([q.x*unit,q.y*unit,h*unit,-1])
  }
  const fields=new Float32Array(FIELDS*4),open=new Float32Array(FIELDS),back=new Float32Array(FIELDS),focus=new Float32Array(FIELDS),wrong=new Float32Array(FIELDS)
  const shift=hw?[1,1]:[0,0]
  L.fields.forEach((q,i)=>{
   if(i>=FIELDS)return
   fields.set([cx+(q.x-card.x)*mix(.8,1,clamp(wide.value))*shift[0],cy+(q.y-card.y)*mix(.8,1,clamp(high.value)),q.w,q.h],i*4)
   open[i]=hw?clamp(dry.value*1.02):0;focus[i]=lit[i].value;wrong[i]=bad[i].value;back[i]=max(focus[i],wrong[i])*5
  })
  beads.fill(0)
  dew.forEach(([i,x,y,r],n)=>{const q=L.fields[i];if(q&&q.w*L.unit>95)beads.set([q.x+x*q.w,q.y+y*q.h,r*(L.tall?1.2:1)*smooth(.75,1,open[i]),0],n*4)})
  // Regions that hold water. In flight everything is one region.
  const bound=(from,to,m)=>{
   let x=1e9,y=1e9,x2=-1e9,y2=-1e9
   for(let i=from;i<to;i++)for(const c of [a,b]){const r=c[i*4+2];if(r>0){x=min(x,c[i*4]-r);y=min(y,c[i*4+1]-r);x2=max(x2,c[i*4]+r);y2=max(y2,c[i*4+1]+r)}}
   if(hw&&to>10){x=min(x,cx-hw-rough);y=min(y,cy-hh-rough);x2=max(x2,cx+hw+rough);y2=max(y2,cy+hh+rough)}
   return x<x2?[x-m,y-m,x2+m,y2+m]:null
  }
  const groups=[]
  if(busy){const box=bound(0,BLOBS,56);if(box)groups.push({from:0,to:BLOBS,sheet:hw>0,box})}
  else{
   const row=bound(0,10,L.tall?42:52),form=bound(10,11,L.tall?30:52)
   // Regions that touch would wipe each other's edges.
   const touch=row&&form&&row[0]<form[2]&&row[2]>form[0]&&row[1]<form[3]&&row[3]>form[1]
   if(touch)groups.push({from:0,to:11,sheet:hw>0,box:[0,1].map(i=>min(row[i],form[i])).concat([2,3].map(i=>max(row[i],form[i])))})
   else if(row)groups.push({from:0,to:10,sheet:false,box:row})
   if(form&&!touch)groups.push({from:10,to:11,sheet:hw>0,box:form})
  }
  if(!groups.length)return null
  return {a,b,card:hw?[cx,cy,hw,hh]:[0,0,0,0],cp:[corner,rough,0,base],fields,open,back,focus,wrong,beads,groups,clear,deep:m.mode==='sheet'?1-smooth(.05,.4,exp(-m.time*2.7)):1}
 }
 // The letter's own clock.
 function letterStep(dt,moving){
  const m=letter
  m.time+=dt
  jig.step(0,dt)
  const active=document.activeElement,inputs=footer.querySelectorAll('.letter .field :is(input,textarea)')
  inputs.forEach((n,i)=>{if(i<FIELDS){lit[i].step(n===active?1:0,dt);bad[i].step(n.getAttribute('aria-invalid')==='true'?1:0,dt)}})
  const button=find('.letter .send')
  grip.step(button&&(button.matches(':hover,:focus-visible'))?1:0,dt)
  footer.querySelectorAll('.channels .drop').forEach((n,i)=>{const q=n.closest('a,button');swell[i]?.step(q.matches(':hover,:focus-visible')?1:0,dt)})
  if(m.mode==='leap'){
   if(m.time>=m.path.T){const v=m.path.vy(m.path.T);if(m.path.sink){m.mode='none'}else splat(v)}
  }else if(m.mode==='sheet'){
   const steps=max(1,Math.ceil(dt/.02))
   for(let i=0;i<steps;i++){wide.step(1,dt/steps);high.step(1,dt/steps)}
   // Whoever is already typing gets the fields at once.
   if(m.time>.42||wrap.querySelector('.letter').contains(active))dry.step(1,dt)
  }else if(m.mode==='curl'){
   dry.step(0,dt*2)
   if(m.time>.26){wide.step(0,dt*1.25);high.step(0,dt*1.25)}
   if(m.time>.30&&wide.value<.14&&high.value<.2){
    const {x,y}=L.card,H=L.H/L.unit,G=g(),R=L.tall?56:62
    m.mode='away';m.time=0
    m.path={T:.62,r:R,R:R*.9,at:s=>({x:x+(L.tall?.35:.7)*H*s+1.1*H*s*s,y:y+.10*H*sin(min(1,s/.16)*PI)*.4-2.9*H*max(0,s-.06)**1.7}),vy:s=>-2*H*s}
   }
  }else if(m.mode==='away'){
   if(m.time>m.path.T){m.mode='gone';m.time=0;m.done?.()}
  }else if(m.mode==='leave'){
   dry.step(0,dt*2.4);wide.step(0,dt*1.7);high.step(0,dt*1.7)
   if(wide.value<.16&&high.value<.22){
    const s={...L.card}
    throwTo(s.x,s.y,L.tall?56:62,.5*L.H/L.unit,{x:hit[0]*L.W/L.unit,y:hit[1]*L.H/L.unit},20,1);m.path.sink=true
   }
  }
 }
 const due=every(.031),slow=every(.046)
 let value='',scene=0,quiet=0
 function css(name,v){if(footer.style.getPropertyValue(name)!==v)footer.style.setProperty(name,v)}
 const self={
  prepare,settle,
  onchange(f){changed=f},
  get live(){return !!spill?.ready&&!lost},
  get covered(){return state.open>=COVERED+.08&&(wash===0||wash===1)&&going>=0},
  // The pond keeps the drop until the letter has gone back into it.
  get hold(){return self.live&&onScreen()&&(state.open>.02||letter.mode!=='none')},
  get skip(){return self.live&&state.settled},
  // How far the ripple has opened: the pond inside it cannot be seen.
  get mark(){return hit[1]},
  get hole(){return self.live&&wash===0?reach(state.open):0},
  get lead(){return self.live&&going>=0?reach(state.open):null},
  // Drops for the pointer, and the sheet it can dip into, in window coordinates.
  touch(top){
   const q=L?.card,on=letter.mode==='sheet'&&q
   return {strips:strips.map(([x,y,r,j])=>[x,y+top,r,j]),sheet:on?{left:(q.x-q.w)*L.unit,right:(q.x+q.w)*L.unit,top:(q.y-q.h)*L.unit+top,bottom:(q.y+q.h)*L.unit+top}:null}
  },
  // s: t, dt, H (window), end (footer box), sunk, age, power, want, impact
  step(s){
   const {t,dt,H,end}=s
   if(end.top>H*2.2)far=t
   if(end.top>=H||end.bottom<=0){
    // Out of sight it goes back to the start at once, unless something was written.
    if(state.open>0||letter.mode!=='none'){state.open=0;state.settled=false;wash=0;going=0;crown=null;for(const r of rise)r.value=r.velocity=0;if(letter.mode!=='gone')letter.mode='none';footer.classList.remove('opening');if(self.live&&!reduced)footer.classList.add('waiting')}
    if(self.live&&!reduced){show(false);if(!warmed&&letter.mode==='none')warm()}
    arrived=0;return
   }
   if(stale)measure()
   if(!self.live||!L)return
   if(reduced){self.still(s);return}
   hit=[.5,s.impact]
   arrived+=dt
   const busy=wrap.contains(document.activeElement)
   // A jump: a link to this place, or a very long way in no time.
   const jumped=wanted!==null&&performance.now()-wanted<6000&&end.top<H*.5
   if(jumped||end.top<H*.36&&t-far<.75&&!state.settled&&state.open===0)settle()
   if(wanted!==null&&(jumped||performance.now()-wanted>6000))wanted=null
   // Something kept the drop from arriving: do not leave the page empty.
   if(end.top<H*.3&&!s.sunk&&state.open===0){quiet+=dt;if(quiet>2.6)settle()}else quiet=0
   const stay=busy||(state.settled?end.top<H*.62:s.want===3)
   if(s.sunk&&s.age>=0&&s.age<.2&&state.open===0&&s.want===3){going=1;origin=null;footer.classList.add('opening')}
   if(s.age>=0&&s.age<2.2)crown={age:s.age,power:s.power};else crown=null
   if(state.open>0||going>0){
    if(stay)going=1
    else if(going>0)going=-1
   }
   if(going>0){
    state.open=min(END,state.open+dt)
    // In step with the splash, so that the column and the drop change over in one frame.
    if(crown&&crown.power>.9&&!state.settled&&abs(state.open-crown.age)<.2)state.open=crown.age
    if(state.open>=THROW&&letter.mode==='none'&&sheet==='open'){
     if(crown&&crown.power>.9&&crown.age<THROW+.25){
      const u=SPLASH*splashSize(),c=column()
      throwTo(hit[0]*L.W/L.unit-.024*u,hit[1]*L.H/L.unit-HEIGHT*u*.946,HEAD*u,-.6*L.H/L.unit,L.card,L.tall?56:62,1.18)
     }else fromAbove()
    }
    if(letter.mode==='leave'||letter.path?.sink&&letter.mode==='leap'){letter.path&&(letter.path.sink=false);if(letter.mode==='leave'){letter.mode='sheet';letter.time=.5}}
    if(state.open>COVERED&&footer.classList.contains('waiting'))footer.classList.remove('waiting')
   }else if(going<0){
    if(letter.mode==='sheet'){letter.mode='leave';letter.time=0}
    if(letter.mode==='leap'&&!letter.path.sink){letter.mode='none'}
    footer.classList.add('waiting')
    // The ripple closes once the form has let go of its shape.
    if(letter.mode!=='leave')state.open=max(0,min(state.open,COVERED)-dt*2.4)
    if(state.open===0&&letter.mode!=='leap'){going=0;state.settled=false;wash=0;footer.classList.remove('opening')}
   }
   if(wash>0&&wash<1&&going>0)wash=min(1,wash+dt/.45)
   else if(going<0)wash=0
   const here=going>0&&state.open>COVERED
   rise.forEach((r,i)=>{const on=here&&(state.settled||state.open>COVERED+.25+i*.07);r.step(on?1:0,dt*(on?1:1.8))})
   letterStep(dt)
   const dryness=letter.mode==='sheet'?smooth(.55,.95,dry.value):0
   // Until the water has parted for them, the fields have their own background.
   css('--wet',letter.mode==='sheet'?smooth(.5,.9,dry.value).toFixed(2):'0')
   // The example texts wait until the patch is as wide as they are.
   css('--hint',letter.mode==='sheet'?max(state.settled?1-smooth(.2,.45,dry.value):0,smooth(.93,.99,dry.value)).toFixed(2):'1')
   css('--ready',state.settled||letter.mode==='gone'?'1':dryness.toFixed(2))
   footer.classList.toggle('ready',state.settled||letter.mode==='gone'||dryness>.5)
   // Nothing has fallen yet: this canvas would be empty, the page itself shows.
   if(state.open===0&&going<=0&&letter.mode==='none'&&!crown){show(false);css('--hint','1');return}
   show(true)
   const moving=state.open<END||going<0||letter.mode!=='sheet'&&letter.mode!=='gone'||letter.time<1.6||wash>0&&wash<1
   // At rest a slower picture is enough, and slower still while someone types.
   if(!(busy&&!moving?slow(t,false):moving?true:due(t,false)))return
   self.paint(s,moving)
  },
  paint(s,moving){
   const {t}=s,{W,H,unit}=L,open=state.open
   if(origin===null)origin=t
   // Start from the bend of the ribbons that was drawn.
   const ribbon=wave.paint(t-origin+10.2)
   const R=wash>0?(going<0?reach(open):3):reach(open),zoom=glide(open)
   const opening=!(open>=END||wash===1)||going<0
   const showSea=opening&&R<1.9&&sea&&!sea.hidden&&sea.width>1
   const limit=s.economy?520000:L.tall?980000:2200000
   const density=min(devicePixelRatio,2,sqrt(limit/(W*H)))*max(s.economy?.8:.6,s.economy?s.quality/.52:s.quality)
   let splash=null
   if(crown&&wash===0&&going>=0||crown&&crown.power<.9){
    const c=column(),T=crown.age-c.from,big=crown.power>.9,past=crown.age-THROW
    const ball=big&&T>0&&past<0?-HEAD+c.start*T-.5*c.pull*T*T:-9
    const top=big&&past>=0?.70+.12*c.end*past-.5*c.pull*past*past:0
    if(crown.age<THROW+.7)splash={age:crown.age,power:crown.power,size:splashSize(),ball,neck:past<0?smooth(-.17,0,past)*.999:1,column:max(0,top),density:min(2.2,density*(L.tall||s.economy?1.25:1.7)),coarse:L.tall||s.economy}
   }
   spill.draw({
    width:W,height:H,unit,density,t,tall:L.tall,hit,rest:L.tall?[.5,.60]:[.72,.62],R,zoom,near:1+(zoom-1)*.5,rings:L.tall?.75:.8,wash,opening,
    ribbon,sea:showSea?sea:null,pond:showSea,scenePixels:s.economy?320000:L.tall?620000:1300000,splash,water:water(t,s.dt)
   })
  },
  // One settled picture, for reduced motion.
  still(s){
   hit=[.5,s.impact];state.open=END;state.settled=true;wash=1;going=1
   footer.classList.remove('waiting');footer.classList.add('ready')
   for(const r of rise)r.value=1
   if(sheet==='open'){letter.mode='sheet';letter.time=9;wide.value=high.value=dry.value=1}
   letterStep(0);lit.forEach((q,i)=>q.value=footer.querySelectorAll('.letter .field :is(input,textarea)')[i]===document.activeElement?1:0)
   bad.forEach((q,i)=>q.value=footer.querySelectorAll('.letter .field :is(input,textarea)')[i]?.getAttribute('aria-invalid')==='true'?1:0)
   css('--wet',sheet==='open'?'1':'0');css('--ready','1');css('--hint','1')
   origin=s.t;self.paint({...s,dt:0},false)
  }
 }
 if(reduced)for(const kind of ['focusin','focusout','input'])footer.addEventListener(kind,()=>changed())
 return self
}
