import {contactWave} from './ink.js?v=9'
import {makeContact} from './contact.js?v=2'
import {ribbons} from './ribbons.js?v=6'
import {heroWater,orient,stillWater} from './hero.js?v=4'
import {choosing,makeStack,stackMarkup,stillStack} from './stack.js?v=3'
import {wetButtons} from './buttons.js?v=3'
import {camera,frameForest,projectView} from './camera.js?v=5'
import {pointerWater} from './pointer.js?v=8'
import {makeLeaf} from './canopy.js?v=8'
import {makeDescent} from './descent.js?v=2'
import {makePond,pondDepth,pondLine} from './pond.js?v=8'
import {makeIntro,rain} from './intro.js?v=1'
import {stand} from './stand.js?v=2'
import {GRAVITY,decay,pace} from './motion.js?v=1'
const $=s=>document.querySelector(s)
const clamp=x=>Math.min(1,Math.max(0,x))
const ease=x=>clamp(x)**2*(3-2*clamp(x))
const {sin,cos,PI}=Math, tau=PI*2
const lite=document.documentElement.classList.contains("lite")
const reduced=lite||matchMedia('(prefers-reduced-motion: reduce)').matches
const economy=()=>document.documentElement.classList.contains('economy')
if(navigator.hardwareConcurrency<=4)
 document.documentElement.classList.add('economy')
function add(parent,tag,id){
 const element=document.createElement(tag)
 element.id=id
 parent.append(element)
 return element
}
function surface(parent,id){
 const node=add(parent,'canvas',id)
 node.setAttribute('aria-hidden','true')
 return node.getContext('2d')
}
function clear(ctx){
 const el=ctx.canvas
 const w=el.clientWidth,h=el.clientHeight
 if(el.width!==w||el.height!==h){el.width=w;el.height=h}
 ctx.clearRect(0,0,w,h)
 return [w,h]
}
function visible(node){
 const r=node.getBoundingClientRect()
 return r.bottom>0&&r.top<innerHeight
}
const drop=new Image()
drop.alt=''
drop.src='still.webp?v=2'
const intro=!reduced&&!location.hash&&!scrollY?makeIntro():null
ready()
try{if(!lite)wetButtons(reduced)}catch(error){console.warn(error)}

// A picture of the drop, for browsers without WebGL 2 and lost contexts.
function software(canvas){
 const c=canvas.getContext('2d')
 return (x,y,radius)=>{
  const w=innerWidth,h=innerHeight,ratio=economy()?Math.min(.75,850/Math.max(w,h)):1
  const cw=Math.round(w*ratio),ch=Math.round(h*ratio)
  if(canvas.width!==cw||canvas.height!==ch){canvas.width=cw;canvas.height=ch}
  c.setTransform(cw/w,0,0,ch/h,0,0)
  c.clearRect(0,0,w,h)
  const width=radius*2.38
  if(drop.naturalWidth)c.drawImage(drop,x-width/2,y-width/2,width,width)
 }
}
function start(){
 const root=$('#root'),nature=add(document.body,'div','nature')
 document.body.prepend(nature)
 const currents=ribbons(nature,reduced)
 // Leaves at both edges stand in front of the ribbons.
 const foliage=add(document.body,'div','foliage')
 $('#ribbons').after(foliage)
 const showers=surface($('footer'),'showers')
 const travel=$('.travel')
 const chapterView=projectView($('.theater'),reduced)
 const canvas=add(document.body,'canvas','water-body')
 canvas.setAttribute('aria-hidden','true')
 root.before(canvas)
 const theater=$('.theater')
 const far=add(document.body,'canvas','far-water')
 far.setAttribute('aria-hidden','true')
 canvas.before(far)
 const render=lite?null:software(canvas)
 $('.signet').src='still.webp?v=2'
 const pool=add($('.lower'),'section','pool')
 $('#experience').before(pool)
 const ribbonLayer=$('#ribbons')
 // The ring keeps to the device, wherever the layout puts it.
 const upright=()=>innerWidth<=760&&innerHeight>innerWidth
 const ringSize=side=>side*(upright()?.48:.565)
 function ringPlace(box){return {x:box.left+box.width*(upright()?.5:.47),y:box.top+box.height*(upright()?.485:.505)}}
 // A small project label beside the arrows, inside the button it describes.
 let labelTop=1e5
 function label(){
  const frame=$('.focus-project'),arrows=$('.reel')
  if(!frame||!arrows)return
  const a=arrows.getBoundingClientRect(),b=travel.getBoundingClientRect()
  const tall=upright()
  // The layout boxes, without the idle float of the button.
  travel.style.setProperty('--label-x',(tall?a.left+a.width/2:a.left-26)-b.left-frame.offsetLeft+'px')
  labelTop=(tall?a.top-26-innerHeight*.03:a.top+a.height/2-10)-theater.getBoundingClientRect().top
  travel.style.setProperty('--label-y',(tall?a.top-26:a.top+a.height/2)-b.top-frame.offsetTop+'px')
 }
 label()
 new ResizeObserver(label).observe(theater)
 document.fonts.ready.then(label)
 function stillRing(picture){
  const place=()=>{
   const a=theater.getBoundingClientRect(),b=travel.getBoundingClientRect()
   const {x,y}=ringPlace({left:b.left-a.left,top:b.top-a.top,width:b.width,height:b.height})
   picture.show({x,y,scale:ringSize(b.width)})
  }
  place()
  new ResizeObserver(place).observe(theater)
 }
 // Lite pages use the static leaf and bead artwork and only repaint on resize.
 if(lite){
  canvas.remove()
  stackMarkup(pool);choosing(pool);stillStack(pool)
  stillRing(stillWater(far,theater))
  far.remove()
  const footer=$('footer')
  const wave=contactWave(footer,true)
  const resize=new ResizeObserver(()=>{
   currents({pan:0},0,0,1)
   wave.plain(0,.7,1)
  })
  resize.observe(footer)
  nature.style.setProperty('--forest',1)
  const forest=new IntersectionObserver(entries=>{
   for(const entry of entries){
    const show=entry.isIntersecting
    for(const id of ['ribbons','ribbon-light','foliage'])$('#'+id).style.visibility=show?'hidden':'visible'
   }
  })
  forest.observe($('#experience'))
  return
 }
 const ring=heroWater(far,theater)
 const stack=makeStack({pool,ring,reduced})
 if(!ring.water)stillStack(pool)
 // Page columns the ring keeps between, so spray stays off the project text.
 const lane=[-.1,1.1]
 const field=$('.flow-stage')
 const leaves=[...document.querySelectorAll('#experience .leaf')]
 const blades=leaves.map(makeLeaf),descent=makeDescent(blades,reduced)
 const pointer=pointerWater(reduced)
 const footer=$('footer')
 const waveScene=contactWave(footer,reduced)
 const sea=add(footer,'canvas','impact')
 sea.setAttribute('aria-hidden','true')
 const contact=makeContact({footer,wave:waveScene,sea,reduced})
 let simulate=null
 // Use the same forest plate for software rendering and GPU reflections.
 function backup(){
  sea.hidden=true
  const ripples=surface(footer,'pond-ripples')
  simulate=(t,age)=>{
   const [w,h]=clear(ripples)
   function crest(x,y,r,p){
    ripples.strokeStyle='rgba(232,247,221,'+.58*(1-p)+')'
    ripples.beginPath();ripples.ellipse(x,y,r,r*.26,0,0,tau);ripples.stroke()
   }
   for(let i=0;i<82;i++){
    const p=(t*(.6+i%4*.16)+i*.361)%1
    crest(w*(.12+.76*((i*.627)%1)),h*(.64+.36*((i*.736)%1)),p*(14+i%33),p)
   }
   const y=h*pondLine(pondDepth(w/h))
   if(age>0&&age<2.6){
    for(let i=0;i<4;i++){
     const p=(age-i*.14)/2
     if(p>0&&p<1)crest(w/2,y,p*Math.min(w*.4,340),p)
    }
    if(drop.naturalWidth)for(let i=0;i<36;i++){
     // Heights in shares of the pond, under the same gravity as the drop.
     const v=age*(.38+sin(i)*.16)-.5*GRAVITY*age*age
     if(v<=0)continue
     const r=2+i%7
     ripples.drawImage(drop,w/2+cos(i)*age*160-r,y-v*h-r,2*r,2*r)
    }
   }
   return true
  }
 }
 const nearby=new IntersectionObserver(entries=>{
  if(!entries.some(e=>e.isIntersecting))return
  nearby.disconnect()
  contact.prepare()
  if(reduced)return
  // Not in the same frame, because both compile shaders.
  setTimeout(()=>{
   try{simulate=makePond(sea)}catch(error){console.warn(error)}
   if(!simulate)backup()
   sea.addEventListener('webglcontextlost',backup,{once:true})
  },250)
 },{rootMargin:'150% 0px'})
 nearby.observe(footer)
 // The pond is drawn while it can be seen, until the last scene covers it.
 let filled=false
 function ocean(t,end,drop){
  // Once ahead of time, so that its shaders are ready when it comes into view.
  if(!filled&&simulate&&end.top>innerHeight)filled=simulate(t,-1)!==false
  if(end.top>innerHeight||reduced||!simulate||(contact.live?contact.covered:drop.spread===1))return
  const lead=contact.lead
  // Its first ripple runs just ahead of the scene that opens inside.
  simulate(t,drop.age,lead===null?{power:drop.power,glow:drop.spread*2*(1-.5*drop.spread)}:{power:drop.power,glow:.6*Math.min(1,lead*8),lead:lead*pondDepth(innerWidth/end.height)*1.04,splash:0,hole:contact.hole,holeY:contact.mark})
 }
 let smoothScroll=scrollY,dt=1/60
 // One screen-space anchor drives the drop and the sea impact.
 // Section bounds are sampled each frame so content and viewport changes
 // cannot strand the water at a stale document coordinate.
 const mix=(a,b,p)=>a+(b-a)*p
 // How far the page has passed the two leaves, for the forest's parallax.
 function passed(H,lag){
  const [a,b]=blades.map((blade,i)=>{
   const r=blade.measure()
   if(innerWidth<=820)return (.58*H-r.top-lag)/(.56*H)
   const offset=.54*H-r.top-r.height*.5-lag
   return .32+offset/((i&&offset>0 ? .42 : .72)*H)
  })
  return {arrival:ease((a+.52)/.52),flight:clamp((a-.84)/Math.max(.05,a-b-.84))}
 }
 function route(t){
  const W=innerWidth,H=innerHeight
  const lag=scrollY-smoothScroll
  const g=field.getBoundingClientRect(),below=pool.getBoundingClientRect().bottom,end=$('footer').getBoundingClientRect()
  const stage=travel?.getBoundingClientRect()
  const project=$('.film')?.getBoundingClientRect()
  const enter=ease((H*.92-g.top-lag)/(.66*H))
  const leave=ease((H*.45-below-lag)/(.50*H))
  const open=reduced?1:enter*(1-leave)
  const release=project?ease((H*1.28-project.bottom-lag)/(.84*H)):1

  const coast=W<=820?ease((H*.96-end.top)/(.7*H)):ease((H*.34-end.top)/(.165*H))
  const depth=pondDepth(W/end.height),impact=pondLine(depth)
  const leaf=passed(H,lag)
  // The drop beyond the stack: leaf, leaf, pond.
  const drop=descent.step({W,H,called:stack.called,from:stack.bead||{x:0,y:-99,r:20},home:{x:stack.lane,y:H*.42,r:stack.laneR},
   pool:{top:end.top,height:end.height,hit:{x:W/2,y:end.top+impact*end.height,r:.072*end.height/depth}},kick:pointer.kick,quality:pace.quality,hold:contact.hold,skip:contact.skip},t,dt)
  ocean(t,end,drop)
  contact.step({t,dt,H,end,impact,sunk:drop.sunk,age:drop.age,power:drop.power,want:drop.wanted,economy:economy(),quality:reduced?1:pace.quality})
  if(end.top<H&&!contact.live)waveScene.plain(t,impact,drop.spread)
  // Everything behind the opening is ready before the burst uncovers it.
  const opening=intro&&!intro.over
  const side=stage?.width||W*.6
  const path=clamp((H*1.28-(project?.bottom||0))/Math.max(H,g.top-(project?.bottom||0)+H*.44))
  const view=camera(opening?intro.settled:1,release,path,enter,leave,leaf.arrival,leaf.flight,coast,reduced)
  chapterView(view,t,opening?0:stack.grown,open,dt)
    frameForest(nature,view);frameForest(foliage,view)
  foliage.style.opacity=.85*ribbonLayer.style.opacity
  currents(view,t,smoothScroll,(1-leave)*(1-.25*open))
  nature.style.setProperty('--forest',1)
  // Beside the heading until descent.js takes it on.
  const exit=drop.own?drop:{x:stack.lane,y:H*.42,r:stack.laneR,follow:14}
  // Opening a project lowers the ring into the pool under the screenshot.
  const dive=window.projectDive
  const sink=ease(((dive?.progress||0)-.04)/.68)
  const gone=ease(((dive?.progress||0)-.47)/.25)
  // The water keeps to the device's side of the page. Both limits travel with
  // the device, so the ring is never cut while it changes sides.
  const home=stage?ringPlace(stage):{x:W*.5,y:H*.5}
  const shown=reduced?0:ease(smoothScroll/(H*.8))
  if(upright()||dive||!stage){lane[0]=-.1;lane[1]=1.1}
  else{
   const p=ease(((stage.left+stage.width/2)/W-.273)/.454)
   lane[0]=mix(-.1,.48,p*shown);lane[1]=mix(mix(.565,1.1,p),1.1,1-shown)
  }
  const zoomed=ringSize(side)*(1+.35*(view.zoom-1))
  // The device grows between the hero and the projects, so make room for it.
  home.y+=side*(upright()?.015:.06)*shown
  const sway={tilt:mix(.66+.05*sin(t*.23)+.2*(view.tilt-.81),.13,sink),lean:mix(.12+.05*sin(t*.17)+.16*view.pan,0,sink),yaw:.12*view.pan}
  const scale=mix(zoomed*(1-.04*shown),(dive?.width||side)*.47,sink)
  const water=stack.move({t:reduced?2:t,dt,W,H,release,intro:opening?intro:null,home,view:{scale,turn:orient(sway.tilt,sway.lean,sway.yaw)},exit})
  const {bead}=water,orbit=reduced?1:water.grown
  const surrounding={ribbons:ribbonLayer,camera:{pan:view.pan,pitch:view.pitch,zoomed:1.09+.23*(view.zoom-1)},economy:economy(),quality:reduced?1:pace.quality}
  ring.draw({
   W,H,time:reduced?2:t,grown:orbit,opacity:(reduced?1-ease(release/.7):1)*(1-gone),
   x:mix(home.x,dive?.center||home.x,sink),y:mix(home.y,dive?.line||home.y,sink),scale,...sway,
   anchor:water.anchor,cut:water.cut,ball:water.radius/(ring.perch?.scale||scale),perch:opening,curl:water.curl,burst:water.burst,room:shown*(1-sink),
   pin:orbit<1?{x:bead.x,y:bead.y,hold:orbit}:null,
   lane:[lane[0]*W,lane[1]*W],
   rest:orbit<1||dive?1e5:upright()&&shown>.5?H*.55:labelTop+(stage?theater.getBoundingClientRect().top:0),
   project:stand.live?stand.index:theater.classList.contains('color-1')?1:theater.classList.contains('color-2')?2:0,
   frame:$('.live-device')?.getBoundingClientRect(),solid:(1-sink)*stand.light,still:reduced,...surrounding
  })
  const clarity=1-ease((dive?.progress||0)/.44)
  // In front of the page near the projects and the leaf, behind it by the text.
  const front=water.falling?water.falling.front:drop.own?drop.front:stack.way>3.02||stack.way<1.9
  stack.draw({t:reduced?2:t,W,H,opacity:clarity,seated:ring.perch,front,leaves:blades.filter(b=>b.canvas&&b.rect.bottom>0&&b.rect.top<H),...surrounding,...(water.falling&&{ribbons:null})})
  if(!ring.water)stillStack(pool)
  pointer.update({t,ring:ring.scene,view,leaf:drop,...(contact.live&&contact.covered?{...contact.touch(end.top),pond:1e5}:{strips:drop.shown?stack.strips:[],pond:end.top+end.height*(impact-.06)}),opacity:clarity})
  // Browsers without WebGL 2 get a picture of the drop.
  if(ring.water||orbit>.14||reduced){
   if(canvas.style.visibility!=='hidden'){canvas.style.visibility='hidden';canvas.width=canvas.height=1}
   return
  }
  const soft=clarity*(1-ease(orbit/.14))*(!drop.own||drop.shown?1:0)
  canvas.style.visibility='visible';canvas.style.opacity=soft
  canvas.style.zIndex=front===true?1000:front||'auto'
  if(soft>.001)render(bead.x,bead.y,water.radius)
 }
 // The class is shared with the stylesheets and the compiled app, which can
 // also set it.
 function balance(){
  if(economy()&&!pace.economy)pace.economy=true
  else if(pace.economy&&!economy())document.documentElement.classList.add('economy')
  if(!pace.ready)return
  pace.economy=false
  document.documentElement.classList.remove('economy')
 }
 function tick(now){
  if(!reduced)requestAnimationFrame(tick)
  if(document.hidden||(!reduced&&window.projectDive?.progress===1))return
  balance()
  if(!reduced){
   if(!pace.frame(now))return
   dt=pace.dt
  }
  const t=reduced?0:now/1000
  smoothScroll=mix(smoothScroll,scrollY,reduced?1:decay(12,dt))
  if(!reduced&&visible(footer)&&!contact.covered&&footer.style.getPropertyValue('--bloom')!=='1')rain(showers,t,.44*ease(1-footer.getBoundingClientRect().top/innerHeight))
  else if(showers.canvas.width>1)showers.canvas.width=1
  route(t)
 }
 tick(performance.now())
 if(reduced){
  let pending=false
  function schedule(){
   if(pending)return
   pending=true
   requestAnimationFrame(now=>{pending=false;tick(now)})
  }
  addEventListener('scroll',schedule,{passive:true})
  addEventListener('resize',schedule)
  stack.onchange(schedule)
  contact.onchange(schedule)
  ring.loaded.then(schedule)
  document.addEventListener('visibilitychange',schedule)
 }
}
function ready(){
 if($('.skills')){start();land()}
 else if(performance.now()<30000)requestAnimationFrame(ready)
}
// The browser looks for the #section of the address before the app has drawn it.
function land(){
 const target=location.hash.length>1&&document.getElementById(location.hash.slice(1))
 if(!target||scrollY)return
 let moved=false
 for(const kind of ['wheel','touchstart','keydown','pointerdown'])addEventListener(kind,()=>{moved=true},{once:true,passive:true})
 const go=()=>{if(!moved)target.scrollIntoView({behavior:'instant'})}
 go()
 document.fonts.ready.then(go)
}
