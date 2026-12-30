import {GRAVITY,decay,spring,springs} from './motion.js?v=1'
import {ringAt} from './hero.js?v=4'
// The journey from the ring to Experience: the ring gathers into a drop, the
// drop passes About, lands and throws up the streams of "What flows into the
// work", and everything runs back into one drop.
//
// Scroll only picks a goal. The motion toward it runs on the clock, so it
// always finishes, and can turn round at any moment.
//
// `way` counts the stops: 0 the ring, 1 above the About heading, 2 beside the
// text, 3 landed in the stack, 4 on to the leaf, where descent.js takes over.
const {sin,cos,sqrt,hypot,abs,max,min,exp,atan2,PI}=Math
const clamp=x=>min(1,max(0,x)),mix=(a,b,p)=>a+(b-a)*p
const smooth=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)}

// Layout comes from here as percentages of the stage, so the text, the water
// and the still picture always agree. wide: 1600 x 790, tall: 390 x 794.
const work=[
 {name:'HRIS',kind:'Web application',text:'Employees file leave, managers review requests, and HR runs payroll in one workspace.',open:[['Explore project',0]],side:'left',
  head:[215,8,165,36],tools:[['Laravel','laravel',348,167,74,118],['React','react',468,271,84,171],['MySQL','mysql',588,375,86,227]]},
 {name:'DateMate + Inventory',kind:'Mobile apps',text:'DateMate plans a day out with friends. Inventory tracks your things and who borrowed them.',open:[['Explore DateMate',1],['Explore Inventory',2]],
  head:[800,8,165,258],tools:[['React Native','react',782,167,63,340],['Expo','expo',794,271,52,393],['TypeScript','typescript',776,375,49,446]]},
 {name:'Pixel8',kind:'Client REST APIs',text:'Client specifications turned into REST endpoints in PHP, tested against the business requirements.',open:[],
  head:[1385,8,165,504],tools:[['PHP','php',1262,167,73,586],['CodeIgniter','code',1153,271,84,639],['MySQL','mysql',1040,375,86,692]]}
]
// Their projects are not known yet, so they make no claim about one.
const shared=[['Git','git'],['Docker','docker'],['Postman','postman'],['VS Code','code'],['Claude Code','claude'],['Redis','redis'],['PostgreSQL','postgresql'],['JavaScript','javascript'],['TanStack Query','reactquery'],['MapLibre','maplibre']]
const base={wide:[800,672],tall:[78,762],tip:[56,14]}
const icon=name=>'<i><img alt="" src="icons/'+name+'.svg"></i>'
const spot=(wide,tall)=>'--x:'+wide[0]/16+'%;--y:'+wide[1]/7.9+'%;--tx:'+tall[0]/3.9+'%;--ty:'+tall[1]/7.94+'%'

export function stackMarkup(pool){
 pool.innerHTML='<h2 id="flow-title">What flows into the work</h2><div class="flow-stage">'+work.map((w,i)=>
  '<article class="flow flow-'+i+' '+(w.side||'right')+'"><h3 style="'+spot(w.head,w.head.slice(2))+'"><button type="button" aria-expanded="false" aria-controls="flow-panel-'+i+'"><span>'+w.name+'</span> <small>'+w.kind+'</small></button></h3>'+
  '<ul aria-label="'+w.name+' technologies">'+w.tools.map(([name,file,...at])=>'<li style="'+spot(at,at.slice(2))+'">'+icon(file)+'<span>'+name+'</span></li>').join('')+'</ul>'+
  '<div class="flow-panel" id="flow-panel-'+i+'" style="--ty:'+(w.head[3]+48)/7.94+'%"><strong>'+w.name+'</strong><p>'+w.text+'</p>'+
  w.open.map(([label,id])=>'<button type="button" data-project="'+id+'">'+label+' <span aria-hidden="true">↗</span></button>').join('')+'</div></article>').join('')+
  '</div><div class="flow-tools"><h3>Tools</h3><ul>'+shared.map(([name,file])=>'<li>'+icon(file)+'<span>'+name+'</span></li>').join('')+'</ul></div>'
 pool.setAttribute('aria-labelledby','flow-title')
}
// Selecting works on the plain page. The water only follows it.
export function choosing(pool,changed=()=>{}){
 const stage=pool.querySelector('.flow-stage'),flows=[...stage.querySelectorAll('.flow')]
 const heads=flows.map(f=>f.querySelector('h3 button'))
 let chosen=-1
 function choose(i){
  if(i===chosen)return
  chosen=i
  flows.forEach((f,k)=>{f.classList.toggle('chosen',k===i);heads[k].setAttribute('aria-expanded',k===i)})
  stage.classList.toggle('choosing',i>=0)
  changed()
 }
 const self={near:null,choose,get chosen(){return chosen}}
 const at=e=>{
  const own=e.target.closest('.flow-panel')?-2:flows.indexOf(e.target.closest('h3 button,li')?.closest('.flow'))
  return own===-1&&self.near?self.near(e.clientX,e.clientY):own
 }
 stage.addEventListener('click',e=>{
  const project=e.target.closest('[data-project]')
  if(project){explore(+project.dataset.project);return}
  const i=at(e)
  if(i>=0)choose(i===chosen?-1:i)
 })
 stage.addEventListener('pointermove',e=>{if(e.pointerType==='mouse')stage.style.cursor=at(e)>=0?'pointer':''},{passive:true})
 document.addEventListener('keydown',e=>{
  if(e.key!=='Escape'||chosen<0||document.querySelector('.dive,dialog[open]'))return
  if(flows[chosen].querySelector('.flow-panel').contains(document.activeElement))heads[chosen].focus({preventScroll:true})
  choose(-1)
 })
 new IntersectionObserver(([entry])=>{if(!entry.isIntersecting&&!document.querySelector('.dive'))choose(-1)},{rootMargin:'-12% 0px'}).observe(stage)
 return self
}
// The app opens a project from its own buttons, so press the matching one.
function explore(id){
 const button=document.querySelector('.story.s'+id+' button')||
  [...document.querySelectorAll('#root button')].filter(b=>/^Explore \S/.test(b.getAttribute('aria-label')||''))[id]
 button?.click()
}
// Coming back must not jump to the section an earlier menu link named.
document.addEventListener('click',e=>{
 if(location.hash&&e.target.closest('.focus-project,.story button,button[aria-label^="Explore "]'))history.replaceState(history.state,'',location.pathname+location.search)
},true)

// A height between 0 and 1 that gravity pulls down. Going up is a throw with
// just enough speed to arrive, going down is a fall.
function thrown(){
 return {z:0,v:0,go(up,g,dt,delay=0){
  if(up){
   if(this.z>=1){this.z=1;this.v=0;this.wait=0;return}
   this.wait=(this.wait||0)+dt
   if(this.wait<delay)return
   if(this.v<=0)this.v=sqrt(2*g*(1-this.z))+.02
  }else this.wait=0
  this.v-=g*dt
  this.z+=this.v*dt
  if(up&&(this.v<=.02||this.z>1))this.z=1
  if(this.z<=0){this.z=0;this.v=0}
 }}
}
const tiers={
 desktop:{columns:160,around:44,bubbles:1500,spray:900,density:1.5},
 phone:{columns:256,around:32,bubbles:640,spray:420,density:1.7},
 economy:{columns:128,around:32,bubbles:460,spray:300,density:1.25}
}
// A picture of the water, where it cannot be drawn live.
export function stillStack(pool){
 if(pool.classList.contains('pictured'))return
 const picture=document.createElement('picture')
 picture.className='still-flow';picture.setAttribute('aria-hidden','true')
 picture.innerHTML='<source media="(max-width:820px)" srcset="flow-tall.webp"><img alt="" loading="lazy" src="flow-wide.webp">'
 pool.querySelector('.flow-stage').prepend(picture)
 pool.classList.remove('live');pool.classList.add('pictured')
}
export function makeStack({pool,ring,reduced}){
 stackMarkup(pool)
 let redraw=()=>{}
 const pick=choosing(pool,()=>redraw())
 const stage=pool.querySelector('.flow-stage'),toolbox=pool.querySelector('.flow-tools')
 const lists=[...stage.querySelectorAll('.flow')].map(f=>[...f.querySelectorAll('li')]),extras=[...toolbox.querySelectorAll('li')]
 const about=document.querySelector('#about')
 pool.classList.add('live')
 let L=null,data,columns=0
 // The ink of a text, not its box, in page coordinates.
 function ink(nodes){
  let r=[1e9,1e9,-1e9,-1e9]
  for(const node of nodes){
   if(!node)continue
   const range=document.createRange();range.selectNodeContents(node)
   for(const b of range.getClientRects())if(b.width>1)r=[min(r[0],b.left),min(r[1],b.top),max(r[2],b.right),max(r[3],b.bottom)]
  }
  return {left:r[0],top:r[1]+scrollY,right:r[2],bottom:r[3]+scrollY}
 }
 function measure(){
  const W=innerWidth,b=stage.getBoundingClientRect(),tall=W<=820
  if(!b.width)return
  const top=b.top+scrollY,s=b.width*(tall?.48:.2815)
  const spotOf=(el,k)=>{const q=el.querySelector('i').getBoundingClientRect();return {el,x:q.left+q.width/2,y:q.top+scrollY+q.height/2,r:q.width*k}}
  const place=([x,y],w,h)=>({x:b.left+b.width*x/w,y:top+b.height*y/h})
  const end=tall?place(base.tall,390,794):place(base.wide,1600,790)
  const tip=tall?place(base.tip,390,794):null
  const beads=lists.map(list=>list.map(li=>spotOf(li,.5)))
  const loose=extras.map(li=>spotOf(li,.5))
  const box=toolbox.getBoundingClientRect()
  L={W,tall,s,end,tip,left:b.left,top,width:b.width,height:b.height,bottom:box.bottom+scrollY,toolsTop:box.top+scrollY,loose,
   ox:b.left+b.width/2,oy:top+b.height/2,R:s*(tall?.115:.205)}
  // One tube a stream: bottom to top, even steps in height.
  const chains=tall?[[{...end,r:0},...beads.flat().reverse(),{...tip,r:0}]]:beads.map((list,i)=>{
   const f=i-1,up=[...list].reverse(),last=up.at(-1),before=up.at(-2)
   return [{x:end.x+f*s*.05,y:end.y-s*.10,r:0},{x:end.x+f*s*.085,y:mix(end.y,up[0].y,.42),r:0},{x:mix(end.x+f*s*.12,up[0].x,.42),y:mix(end.y,up[0].y,.68),r:0},...up,
    {x:last.x+(last.x-before.x)*.5-(f?0:s*.02),y:last.y-(last.y-before.y)*-.62,r:0}]
  })
  const N=columns=tall?document.documentElement.classList.contains('economy')?192:tiers.phone.columns:document.documentElement.classList.contains('economy')?tiers.economy.columns:tiers.desktop.columns
  const X=x=>(x-L.ox)/s,Y=y=>(L.oy-y)/s
  // Streams share their heights, so that one can look up another.
  const low=min(...chains.map(c=>Y(c[0].y))),high=max(...chains.map(c=>Y(c.at(-1).y))),step=(high-low)/(N-1)
  L.low=low;L.step=step;L.reach=high-low
  L.tubes=chains.map((chain,j)=>{
   const p=chain.map(q=>({x:X(q.x),y:Y(q.y),r:q.r/s,el:q.el}))
   const slope=p.map((q,k)=>k===0?0:k===p.length-1?(q.x-p[k-1].x)/(q.y-p[k-1].y):mix((q.x-p[k-1].x)/(q.y-p[k-1].y),(p[k+1].x-q.x)/(p[k+1].y-q.y),(q.y-p[k-1].y)/(p[k+1].y-p[k-1].y)))
   const tube={x:new Float32Array(N),y:new Float32Array(N),along:new Float32Array(N),tx:new Float32Array(N),ty:new Float32Array(N),top:p.at(-1).y,beads:[],near:new Int16Array(N),phase:j*2.1}
   let k=0
   for(let i=0;i<N;i++){
    const y=low+i*step
    while(k<p.length-2&&y>p[k+1].y)k++
    const a=p[k],c=p[k+1],h=c.y-a.y,f=min(1.2,(y-a.y)/h),g=f*f*(3-2*f)
    tube.y[i]=y
    tube.x[i]=f<0?a.x:mix(a.x,c.x,g)+h*(slope[k]*(f*(1-f)*(1-f))-slope[k+1]*(f*f*(1-f)))
   }
   for(let i=0;i<N;i++){
    const a=max(0,i-1),c=min(N-1,i+1),dx=tube.x[c]-tube.x[a],dy=tube.y[c]-tube.y[a],d=hypot(dx,dy)
    tube.tx[i]=dx/d;tube.ty[i]=dy/d
    tube.along[i]=i?tube.along[i-1]+hypot(tube.x[i]-tube.x[i-1],step):low
   }
   for(const q of p)if(q.r){
    const at=(q.y-low)/step,i=min(N-2,at|0)
    tube.beads.push({...q,along:mix(tube.along[i],tube.along[i+1],at-i)})
   }
   for(let i=0;i<N;i++){
    let best=1e9
    tube.beads.forEach((q,n)=>{const d=abs(tube.along[i]-q.along);if(d<best){best=d;tube.near[i]=n}})
   }
   // The phone's single tube passes from one project to the next between drops.
   if(tall){
    tube.part=new Float32Array(N)
    const b=tube.beads,pass=(k,a)=>smooth(b[k].along+b[k].r,b[k+1].along-b[k+1].r,a)
    for(let i=0;i<N;i++)tube.part[i]=2-pass(2,tube.along[i])-pass(5,tube.along[i])
   }
   return tube
  })
  data=new Float32Array(N*(L.tubes.length+2)*2*4)
  // Where the drop can go without crossing text.
  const heading=ink([about?.querySelector('h2')]),words=ink([...(about?.querySelectorAll('p')||[])].filter(p=>p.offsetWidth))
  const title=ink([pool.querySelector('h2')]),names=[...stage.querySelectorAll('h3 button')].map(n=>ink([n]))
  const beside=words.left>heading.right
  L.about=heading
  L.gap=tall||!beside?null:{x:(heading.right+words.left)/2,r:(words.left-heading.right)*.5-12}
  // The lane left of the title and the first name.
  L.title=title.top
  L.lane=tall?W-14:max(24,min(title.left,names[0].left)*.5)
  L.laneR=tall?17:max(20,min(L.R*.86,L.lane-8))
  L.exit=tall?16:max(L.R,min(W*.16,ink([document.querySelector('#experience h2')]).left*.55))
 }
 measure()
 const watch=new ResizeObserver(measure)
 watch.observe(stage);watch.observe(toolbox);if(about)watch.observe(about)
 document.fonts.ready.then(measure)

 const stretch=spring({rate:14,damping:.26}),press=spring(springs.water),bob=spring(springs.water)
 const swell=[],lit=work.map(()=>spring(springs.settle)),loose=extras.map(()=>spring({rate:18,damping:.4}))
 const rises=[thrown(),thrown(),thrown()],dry=thrown() // dry: how much of the phone stream has drained from its top
 const grow=spring({rate:8,damping:1},1),pace=spring({rate:8,damping:1})
 let goal=0,way=0,opened=false,calling=false,started=false,ringOn=true,burst=9,drift=0,quiet=0
 let turns=0,P=null,radius=0,vx=0,vy=0,angle=PI/2,anchor=PI*.8,cut=PI*1.8,seat=null,strips=[],settledDrop=0
 let rest=null,taper=0,close=0,lastDraw=0 // rest: what descent.js says about the drop
 const show=(el,on)=>{if(el.on!==on){el.on=on;el.classList.toggle('on',on)}}
 pick.near=(cx,cy)=>{
  let best=22,found=-1
  for(const [x,y,r,j] of strips){
   if(j<0)continue
   const d=hypot(cx-x,cy-y)-r
   if(d<best){best=d;found=j}
  }
  return found
 }
 const glow=v=>v<0?1+v:1+v*.55
 const self={
  get grown(){return grow.value},get way(){return way},get bead(){return P&&{...P,r:radius}},
  // True once the drop may leave for the leaves.
  get called(){return goal===4&&way>3.9},get scene(){return {anchor,cut}},get strips(){return strips},pick,
  onchange(f){redraw=f},
  get lane(){return L?.exit||0},get laneR(){return L?.laneR||20},
  // First half of a frame: decide the goal, move the drop, say how the ring looks.
  move({t,dt,W,H,release,intro,home,view,exit}){
   if(!L||L.W!==W)measure()
   if(!L)return
   const y=scrollY,g=GRAVITY,tall=L.tall
   // The opening bursts at the front of the ring, a little to the left.
   let script=null
   if(intro&&home){
    if(!opened){opened=true;anchor=PI*.6;cut=PI*1.6}
    const [a,b,,w]=ringAt(anchor,{...view,time:t,grown:0,anchor,cut,ball:.1,span:[1,1]})
    script=intro.step({x:home.x+a,y:home.y+b},.155*view.scale/w,H,t)
   }
   // Who leads the drop, if not this journey.
   const led=script||(exit.own?exit:null)
   const rowAt=(depth)=>{ // the phone stream at a depth from 0 (top) to 1
    const tube=L.tubes[0],f=clamp(1-depth)*(columns-1),i=min(columns-2,f|0)
    return {x:L.ox+L.s*mix(tube.x[i],tube.x[i+1],f-i),y:L.oy-L.s*mix(tube.y[i],tube.y[i+1],f-i)}
   }
   // Goal, with some slack each way so that it cannot flicker.
   const headTop=L.about.top-y,endY=L.end.y-y,over=L.bottom-y
   const mark=tall?L.tip.y-y:endY
   if(release<(goal===0?.3:.16))goal=0
   else if(over<H*(goal===4?.50:.42))goal=4
   // On a short window the landing place may still be below the edge.
   else if(mark<H*(goal===3?(tall?.62:1.06):(tall?.5:.94))||!tall&&L.top-y<H*(goal===3?.4:.3))goal=3
   else if(goal===2?headTop<H*.6:headTop<H*.5)goal=2
   else goal=1
   // The streams run back a little before the drop leaves.
   calling=goal===3&&!tall&&over<H*(calling?.70:.62)
   if(reduced){goal=mark<H*1.4&&over>0?3:goal;way=pace.value=goal;grow.value=goal?0:1}
   if(!started){started=true;way=pace.value=goal;grow.value=goal?0:1;P=goal===4?{x:exit.x,y:-H*.1}:null}
   // While descent.js has the drop, this journey waits at its end. A jump that
   // lands beyond the streams goes there at once, and falls in from above.
   if(exit.own)way=pace.value=4
   else if(goal===4&&way<3.9&&y>L.bottom&&P&&(P.y<-radius||P.y>H+radius||way<2.4)&&!reduced){way=pace.value=4;P={x:exit.x,y:-H*.1}}
   if(way===4)grow.value=0
   // The ring breaks at a thin tail, and gathers in a crest away from it.
   if(goal>0&&ringOn){
    ringOn=false
    if(grow.value>.97&&home){
     const crest=(1.04-1.05)/2-t*.25,near=[0,PI].map(k=>{const [a,b]=ringAt(crest+k,{...view,time:t,grown:1,anchor:crest,cut:crest+PI,span:[9,9]});return hypot(home.x+a-(L.gap?.x??W),home.y+b-H*.8)})
     anchor=crest+(near[0]<near[1]?0:PI);cut=anchor-1.04-PI
    }
   }
   if(goal===0&&way<.7)ringOn=true
   if(script){grow.value=script.grown;grow.velocity=0}
   else{
    const before=grow.value
    grow.step(ringOn?1:0,dt)
    if(!ringOn&&grow.value<.004){grow.value=0;grow.velocity=0;if(before>=.004)press.velocity+=2.6}
    if(ringOn&&grow.value>.999)grow.value=1
   }
   // Stops, in window coordinates.
   const R1=tall?L.laneR:min(L.laneR,L.gap?.r||L.laneR)
   const N0=home?{x:home.x,y:home.y}:{x:W/2,y:H/2}
   const N1=tall||!L.gap?{x:tall?L.lane:W*.96,y:H*.44}:{x:L.gap.x,y:min(H*.5,L.about.top-y-R1*2.1)}
   const under=L.about.bottom-y
   const N2=tall?{x:L.lane,y:H*.46}:{x:mix(max(L.lane,W*.2),L.lane,smooth(H*1.1,H*.8,L.title-y)),y:max(H*.58,under+R1*2)}
   const top3=tall?{x:L.tip.x,y:L.tip.y-y}:{x:L.end.x,y:endY}
   const N3=tall?(p=>({x:p.x,y:p.y-y}))(rowAt(1-rises[0].z)):top3
   const N4=exit
   function along(w){
    if(w>=4)return N4
    if(w>=3){const f=w-3,k=f*f*(3-2*f),c={x:mix(N3.x,N4.x,.75),y:N3.y};return {x:mix(mix(N3.x,c.x,k),mix(c.x,N4.x,k),k),y:mix(mix(N3.y,c.y,k),mix(c.y,N4.y,k),k)}}
    if(w>=2){
     const f=w-2
     if(tall)return {x:mix(N2.x,top3.x,f**2.6),y:mix(N2.y,top3.y-H*.018*sin(PI*f),1-(1-f)**2.6)}
     // A small hop, then a throw to the landing place.
     const hop=H*.10,d=top3.y-N2.y
     return {x:mix(N2.x,top3.x,f),y:N2.y-hop*4*f*(1-f)*(1-f)+d*f*f}
    }
    if(w>=1){
     // Straight down between heading and text, then round into the lane.
     const f=w-1,knee={x:N1.x,y:max(N1.y,under+R1*.6)}
     if(f<.5)return {x:N1.x,y:mix(N1.y,knee.y,f*2)}
     const k=f*2-1,c={x:N1.x,y:N2.y}
     return {x:mix(mix(knee.x,c.x,k),mix(c.x,N2.x,k),k),y:mix(mix(knee.y,c.y,k),mix(c.y,N2.y,k),k)}
    }
    return {x:mix(N0.x,N1.x,smooth(0,1,w)),y:mix(N0.y,N1.y,smooth(0,1,w))}
   }
   const height=L.reach*L.s/H,fallRate=g/height
   const busy=goal!==3&&(tall?(goal===4?dry.z<1:rises[0].z>0):rises.some(r=>r.z>.02)||loose.some(s=>s.fly>0&&s.fly<1))
   if(!reduced&&!exit.own){
    // A jump over several stops skips them.
    const away=goal-way,stop=y>L.bottom||y+H<L.top
    if(abs(away)>1.6&&(!busy||stop)){way=pace.value=goal-Math.sign(away);pace.velocity=0;for(const r of rises)r.z=r.v=0;dry.z=dry.v=0;for(const s of loose){s.value=0;s.fly=1}}
    if(way>2.999&&way<3.001&&busy){way=pace.value=3;pace.velocity=0} // wait until the streams are back
    else if(goal>=3&&way>=1.98&&way<3){
     // Free fall, the same gravity as everything else.
     const far=hypot(top3.x-N2.x,top3.y-N2.y)/H
     if(pace.falling===undefined)pace.falling=.9/max(.2,far)
     pace.falling+=g/max(.25,far)*dt*.8
     way+=pace.falling*dt;pace.value=way;pace.velocity=pace.falling
     if(way>=3){
      way=pace.value=3;pace.velocity=0;if(!tall)burst=0
      press.velocity+=tall?3:6.5;bob.velocity-=tall?0:1.1
     }
    }else{
     const next=goal>=3&&way<1.98?2:goal
     // Only step on once the ring has mostly let go.
     if(!(way<.02&&grow.value>.8&&goal>0))way=pace.step(next===0||grow.value<.1?next:min(next,.3),dt)
     if(abs(way-next)<.004&&abs(pace.velocity)<.02){way=pace.value=next}
    }
    if(way<1.98||way>=3)pace.falling=undefined
   }
   const here=way>2.999&&way<3.001&&goal===3&&!calling
   // Streams. On a phone the drop itself runs down and leaves the stream.
   if(reduced){for(const r of rises)r.z=1;if(tall)rises[0].z=0;dry.z=0}
   else if(tall){
    // rises[0] is the height of the drop above the end of the stream.
    const run=rises[0]
    if(way<2.999){run.z=1;run.v=0;dry.z=0;dry.v=0}
    else if(way<3.001){
     if(goal===3){run.go(false,fallRate*.8,dt);if(dry.z>0)dry.go(false,fallRate,dt)}
     else if(goal===4){run.go(false,fallRate,dt);if(run.z<.5)dry.go(true,fallRate,dt)}
     else run.go(true,fallRate,dt)
     if(run.z===0&&!run.done){run.done=true;press.velocity+=5}
     if(run.z>.02)run.done=false
    }else{run.z=0;run.v=0;dry.z=1}
   }else rises.forEach((r,j)=>r.go(here,fallRate,dt,abs(j-1)*.06))
   burst+=dt
   // The drop follows its course closely, and exactly once it stands.
   const rigid=way>=3&&way<3.001,want=along(way)
   if(!P||reduced)P={...want}
   const near=decay(way>3.6?exit.follow:rigid?400:20,dt)
   const px=P.x,py=P.y
   P.x=mix(P.x,want.x,near);P.y=mix(P.y,want.y,near)
   if(led){P.x=led.x;P.y=led.y}
   if(home&&way===0&&grow.value===1)P={x:N0.x,y:N0.y}
   const keep=decay(13,dt),still=rigid&&!tall?0:1
   const ux=still*(P.x-px)/max(dt,.001),uy=still*(P.y-py-(rigid?-(y-quiet):0))/max(dt,.001)
   quiet=y
   vx=mix(vx,ux,keep);vy=mix(vy,uy,keep)
   if(led){vx=led.vx;vy=led.vy}
   const speed=hypot(vx,vy)
   const course=led?led.angle:atan2(vy,vx)
   if(led||speed>H*.12)angle+=decay(led?24:16,dt)*atan2(sin(course-angle),cos(course-angle))
   // Small drops wobble fast, large ones slowly.
   const size=way<=1?mix(tall?26:R1,R1,way):way<=2?mix(R1,L.laneR,smooth(1.65,2,way)):way<=3?mix(L.laneR,L.R,way-2):mix(L.R,exit.r,smooth(3,3.8,way))
   radius=led?led.r:mix(radius||size,size,reduced?1:decay(14,dt))
   rest=led
   if(rest){press.velocity+=rest.hit;if(reduced)angle=rest.angle}
   if(!dt||reduced){stretch.value=0;press.value=0;bob.value=0}
   else{
    const quick=min(1.7,(66/radius)**.6)
    stretch.step(led&&led.stretch!==null?led.stretch:min(.75,speed/(H*2.3)),dt*quick);press.step(0,dt*quick);bob.step(0,dt)
   }
   settledDrop=mix(settledDrop,rigid?1:0,reduced?1:decay(rigid?9:14,dt))
   // Technologies and loose drops.
   let n=0
   L.tubes.forEach(tube=>{
    tube.beads.forEach(b=>{
     const s=swell[n]||(swell[n]=spring({rate:15,damping:.36}));n++
     const low=tall?L.low+L.reach*rises[0].z:-1e9,high=tall?mix(tube.top,L.low,dry.z):mix(L.low,tube.top,rises[L.tubes.indexOf(tube)].z)
     const on=(goal===3&&!calling||tall&&goal===4)&&way>2.99&&b.y+b.r*1.1<high&&b.y-b.r*.5>low
     if(reduced)s.value=1;else s.step(on?1:0,dt)
     b.size=s.value
     show(b.el,goal===3&&!calling&&on&&abs(s.value-1)<.07&&abs(s.velocity)<1.1)
    })
   })
   const out=tall?rises[0].z<.05&&dry.z<.5:rises[1].z>.9
   extras.forEach((el,i)=>{
    const s=loose[i],q=L.loose[i],on=goal===3&&way>2.99&&out
    // Coming in they swell one after another, leaving they are drawn into the drop.
    q.wait=(q.on===on?q.wait||0:0)+dt;q.on=on
    if(reduced){s.value=1;s.fly=0}
    else if(on){if(s.fly){s.fly=0;s.value=s.velocity=0};s.step(q.wait>i*.045?1:0,dt)}
    else if(goal!==3&&(s.fly||0)<1){
     if(s.value<.05)s.fly=1
     else if(q.wait>abs(i-4.5)*.05)s.fly=min(1,(s.fly||0)+dt*(.9+2.2*sqrt(s.fly||0)))
     if(s.fly===1)s.value=s.velocity=0
    }
    show(el,on&&abs(s.value-1)<.08&&abs(s.velocity)<1.2)
   })
   if(pick.chosen>=0&&goal!==3)pick.choose(-1)
   lit.forEach((s,i)=>s.step(pick.chosen<0?0:pick.chosen===i?1:-1,reduced?9:dt))
   drift=grow.value>0?t*.33:drift+dt*mix(.33,-.95,settledDrop)
   return {grown:grow.value,anchor,cut,bead:P,radius,curl:script?.curl||0,burst:script?script.burst:9,falling:script&&!script.grown?script:null}
  },
  // Second half: draw. The ring has already drawn itself if any of it is left.
  draw({t,W,H,hidden,economy,quality,opacity,ribbons,camera,seated,front,leaves}){
   if(!L||!ring.water)return
   if(seated)seat=seated
   // Reach the colours of the stack the short way round.
   // On its way to the leaf the water turns as clear as the leaf's own drops.
   const pale=rest?.pale??.85*smooth(3.25,3.9,way)
   const tinted=reduced?1:smooth(.1,1.2,way)
   if(tinted<.02)turns=Math.round(anchor/(2*PI)-(.29-t*.085))
   strips=[]
   const streams=L.tubes.length,tall=L.tall
   const wet=way>2.99&&way<3.01
   const up=wet&&(tall?rises[0].z<.999&&dry.z<.999:rises.some(r=>r.z>.004))||loose.some(s=>s.value>.02)&&goal===3
   const visible=L.top-scrollY<H+80&&L.bottom-scrollY>-80
   if(hidden||grow.value>0||opacity<.003||rest&&(!rest.shown||P.y<-radius*4||P.y>H+radius*4)||reduced&&!rest&&!(up&&visible)||up&&!visible){ring.hideFlow();return}
   const N=columns,s=up?L.s:mix(seat?.scale||L.s,L.s,smooth(1.6,2.6,way))
   // Doc coordinates while it stands, so that it scrolls with the text.
   const ox=up?L.ox:P.x,oy=up?L.oy:P.y+scrollY
   const R=radius/s,dx=(P.x-ox)/s,dy=(oy-P.y-scrollY)/s+(up?bob.value*.12:0)
   const tier=economy?tiers.economy:tall?tiers.phone:tiers.desktop
   const row=(j,i)=>(j*2*N+i)*4
   if(up){
    L.tubes.forEach((tube,j)=>{
     const rise=tall?1:rises[j].z,moving=tall?0:clamp(abs(rises[j].v)*.8)
     const high=tall?mix(tube.top,L.low,dry.z):mix(L.low,tube.top,rise),low=tall?dy:-1e9
     const present=tall?1:smooth(0,.08,rise)
     for(let i=0;i<N;i++){
      const y=tube.y[i],a=row(j+1,i),c=row(j+1.5,i),d=high-y,h=(y-L.low)/L.reach
      const b=tube.beads[tube.near[i]],l=abs(tube.along[i]-b.along),r=b.r*max(0,b.size),free=smooth(b.r*.7,b.r*1.7,l)
      const calm=1-smooth(b.r*1.35,b.r*.8,l)*min(1,b.size)
      let w=(tall?.050:mix(.098,.037,smooth(.0,.45,h)))*(1+.24*sin(y*9-t*2.3+tube.phase)+.14*sin(y*21-t*3.9+tube.phase*2))
      w+=.036*moving*exp(-(((d-.08)/.07)**2))
      const bead=l<r?sqrt(r*r-l*l):0,k=.028
      w=(w+bead+sqrt((w-bead)**2+k*k))*.5
      w*=present*(d<=0||y<low?0:Math.pow(min(1,d/(tall?.34:.20)),.72))
      const sway=.018*sin(y*5-t*1.3+tube.phase)*free*smooth(.05,.35,h)
      data[a]=tube.x[i]+sway;data[a+1]=y;data[a+2]=w;data[a+3]=tube.along[i]
      data[c]=tube.tx[i];data[c+1]=tube.ty[i];data[c+2]=(tall?.42:.52)*calm*smooth(0,.1,d)
      const at=tall?tube.part[i]:j,of=Math.round(at),part=tall?1:smooth(.12,.46,h)
      const light=mix(glow(lit[at|0].value),glow(lit[min(2,(at|0)+1)].value),at%1)
      data[c+3]=mix(1,light,part)
      if(w>0&&i%5===0)strips.push([ox+data[a]*s,oy-y*s-scrollY,w*s,of])
     }
    })
    // Loose drops, joined by nothing.
    const j=streams+1,each=N/extras.length|0
    for(let i=0;i<N;i++){
     const n=min(extras.length-1,i/each|0),q=L.loose[n],f=min(1,(i-n*each)/(each-1)),size=max(0,loose[n].value)
     const a=row(j,i),c=row(j+.5,i)
     const home=(loose[n].fly||0)**1.3
     const x=mix((q.x-ox)/s,dx,home),y=mix((oy-q.y)/s+.006*sin(t*1.5+n*1.9),dy,home),r=q.r/s*min(1.15,size)*(1-.6*smooth(.7,1,home))
     const e=-cos(PI*f)
     data[a]=x+e*r;data[a+1]=y;data[a+2]=f===0||f===1?0:r*sin(PI*f);data[a+3]=x+e*r
     data[c]=1;data[c+1]=0;data[c+2]=.1;data[c+3]=.9
    }
   }
   strips.push([P.x,P.y,radius,-1])
   const since=reduced?1:min(.16,t-lastDraw);lastDraw=t
   // Stretch along the motion, squash on landing, the same volume throughout.
   const e=max(-.3,min(.85,stretch.value)),long=1+e,thin=1/sqrt(long),ca=cos(angle),sa=-sin(angle)
   const squash=max(-.3,min(.34,press.value*.6)),breathe=reduced?0:.018*sin(t*3.1)
   const flat=1-squash+breathe,wide=1/sqrt(flat)
   taper+=((rest&&rest.taper!==null?rest.taper:clamp(e*2)*(1-settledDrop))-taper)*(rest?decay(20,since):1)
   close+=((rest?.near?1:0)-close)*decay(9,since)
   const m=[long*ca*ca+thin*sa*sa,(long-thin)*ca*sa,long*sa*sa+thin*ca*ca]
   const a=m[0]*wide,b=m[1]*sqrt(wide*flat),d=m[2]*flat,z=thin*wide,det=a*d-b*b
   const pull=new Float32Array([a,b,0,b,d,0,0,0,z]),unpull=new Float32Array([d/det,-b/det,0,-b/det,a/det,0,0,0,1/z])
   let box
   if(up){
    // The tools can reach further than the stage, which is narrow from 460 to 820 px.
    const left=max(0,Math.floor(min(L.left,...L.loose.map(q=>q.x-60)))),width=Math.ceil(min(W-left,max(L.width+(L.left-left)*2,...L.loose.map(q=>q.x+60-left))))
    const from=L.top-40,full=L.bottom-from+10,height=Math.ceil(min(full,H+160))
    box={page:true,left,top:Math.round(max(from,min(from+full-height,scrollY-80))),width,height}
   }else if(rest?.page){
    // On a leaf and in flight it belongs to the page, which may scroll between frames.
    const side=Math.ceil(max(L.R,L.laneR,46)*6.4)
    // The box stays inside the page, or phones would widen their layout for it.
    const inside=(v,end)=>Math.round(max(0,min(v,end-side)))
    box={page:true,left:inside(P.x-side/2,document.documentElement.clientWidth),top:inside(P.y+scrollY-side/2,rest.floor),width:side,height:side}
   }else{
    const side=Math.ceil(max(L.R,L.laneR,46)*6.4)
    box={page:false,left:Math.round(P.x-side/2),top:Math.round(P.y-side/2),width:side,height:side}
   }
   const top=box.page?box.top:box.top+scrollY
   if(up)ring.water.table(data,N,(streams+2)*2)
   const lowest=scrollY+H>L.toolsTop-20
   ring.flow({
    ...box,economy,leaf:rest?.near&&leaves.length?{sheets:leaves,x:P.x,y:P.y,size:radius*6}:null,rest:rest?.sinking?rest.water:undefined,time:t,front,opacity,scale:s,x:ox-box.left,y:box.height-(oy-top),
    W,H,ribbons,camera,density:tier.density,quality,still:reduced,
    uniforms:{streams:up?streams:0,drop:[dx,dy,R,settledDrop],pull,unpull,trail:[ca,sa,taper],neck:rest?rest.neck:0,close,
     body:seat?.body||new Float32Array([1,0,0,0,1,0,0,0,1]),ladder:[L.low,L.step,tall?.10:.17,.16*settledDrop],
     drift,anchor,lift:dy-(seat?.level||0),fine:mix(.12,1,settledDrop),shift:tinted*(.29+.04*sin(t*.21)-.12*(seat?.level||0)-t*.085+turns-anchor/(2*PI)*(1-settledDrop)),fade:.17/L.reach,vivid:tinted*(1-pale)*(1-close),pale,eye:seat?[seat.eye[0]*(1-smooth(0,1,way)),seat.eye[1]*(1-smooth(0,1,way))]:[0,0],
     burst:reduced?9:burst,pullDown:GRAVITY*H/s*.8},
    detail:{mesh:[N,tier.around,streams+2],rows:up?(lowest?streams+2:streams+1):1,bubbles:up?tier.bubbles:Math.round(110-65*close),spray:up?tier.spray:0}
   })
  }
 }
 return self
}
