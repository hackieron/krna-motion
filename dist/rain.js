import {contactWave} from './ink.js?v=8'
import {ribbons} from './ribbons.js?v=5'
import {heroWater,orient,stillWater} from './hero.js?v=3'
import {choosing,makeStack,stackMarkup,stillStack} from './stack.js?v=2'
import {wetButtons} from './buttons.js?v=3'
import {camera,frameForest,projectView} from './camera.js?v=3'
import {pointerWater} from './pointer.js?v=6'
import {makeLeaf} from './canopy.js?v=7'
import {makeDescent} from './descent.js?v=1'
import {makePond,pondDepth,pondLine} from './pond.js?v=6'
import {liquid} from './liquid.js?v=14'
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
const texture=reduced||economy()?'still.webp?v=2':'rain.webp?v=2'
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
function rain(ctx,t,strength){
 const [w,h]=clear(ctx)
 const count=Math.min(economy()?160:550,w*.48)
 for(let i=1;i<=count;i++){
  const speed=.4+(i%13)/14
  const y=((i*.618+t*speed)%1)*(h+80)-40
  const x=((i*113.51-y*.18)%(w+100)+w+100)%(w+100)-50
  const length=3+speed**3*11
  ctx.strokeStyle='rgba(215,247,255,'+strength*speed*.3+')'
  ctx.lineWidth=i%7?.65:1.3
  ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-length*.18,y+length);ctx.stroke()
 }
}
let opening=false,openedAt=0
function intro(){
 opening=true
 openedAt=performance.now()/1000
 const box=add(document.body,'div','opening')
 box.innerHTML='<button>Skip intro ↗</button>'
 const shower=surface(box,'downpour')
 const peers=Array.from({length:23},(_,i)=>{
  const bead=add(box,'img','peer'+i)
  bead.alt=''
  bead.src=texture
  bead.className='peer'
  return bead
 })
 const start=openedAt*1000
 const end=event=>{
  if(event?.type==="scroll"&&scrollY<4)return
  opening=false
  box.remove()
  removeEventListener('scroll',end)
  removeEventListener('keydown',end)
 }
 addEventListener('scroll',end)
 addEventListener('keydown',end)
 box.querySelector('button').onclick=end
 function draw(now){
  if(!box.isConnected)return
  const t=(now-start)/1000
  if(t>7.4)return end()
  const p=ease((t-1.65)/1.96)
  const chase=ease((t-.5)/1.8)
  const depth=ease((t-1.8)/1.62)
  const scale=1+depth*4.2
  const focus=innerHeight*(.08+.42*ease(t/2.38))
  peers.forEach((bead,i)=>{
   if(economy()&&i>7){bead.hidden=true;return}
   const layer=.28+((i*17)%23)/17
   const side=i%2?1:-1
   const x=innerWidth*(.5+.12*sin(chase*tau)*(layer-1)+side*(.055+(i*7%13)*.043)*scale)+sin(i+t)*7
   const y=focus+innerHeight*((i*13%23)/23-.54+(layer-1)*t*.36)*scale
   const size=(12+chase*21)*layer*scale
   bead.style.transform='translate3d('+x+'px,'+y+'px,0) translate(-50%,-50%) scale('+size/128+','+size/128*(1.3-.28*chase)+')'
   bead.style.opacity=(1-depth)*Math.min(1,layer)
   bead.style.filter='saturate(.4) brightness(1.4) blur('+(Math.abs(1-layer)*7+depth*15)+'px)'
  })
  box.style.backgroundPosition=(50+31*sin(tau*ease((t-.74)/4.96)))+'% '+(chase*80)+'%'
  box.style.backgroundSize='auto '+(172+depth*150)+'%'
  if(innerWidth>innerHeight*3)box.style.backgroundSize='cover'


  box.style.setProperty('--blur',12*p+'px')
  rain(shower,t*.88,1-.85*p)
  requestAnimationFrame(draw)
 }
 requestAnimationFrame(draw)
}
const drop=new Image()
drop.alt=''
drop.src=texture
if(!reduced&&!location.hash&&!scrollY)intro()
ready()
try{if(!lite)wetButtons(reduced)}catch(error){console.warn(error)}

// Use the same centerline on devices without WebGL2.
function software(canvas){
 const c=canvas.getContext('2d')
 // Bound the offscreen work to the travelling drop instead of filtering
 // a viewport-sized reflection on each animation frame.
 const stamp=document.createElement('canvas')
 stamp.width=stamp.height=256
 const brush=stamp.getContext('2d')
 let painted=false
 return ({x,y,time:t,fall,radius,motion,view})=>{
  const w=innerWidth,h=innerHeight
  const ratio=economy()?Math.min(.75,850/Math.max(w,h)):1
  const cw=Math.round(w*ratio),ch=Math.round(h*ratio)
  if(canvas.width!==cw||canvas.height!==ch){canvas.width=cw;canvas.height=ch}
  c.setTransform(cw/w,0,0,ch/h,0,0)
  c.clearRect(0,0,w,h)
  if(!drop.naturalWidth)return
  if(!fall){
   const width=radius*2.38
   c.drawImage(drop,x-width/2,y-width/2,width,width)
   return
  }
  if(!painted){
   brush.filter='saturate(.3) brightness(1.3)'
   brush.drawImage(drop,0,0,256,256)
   painted=true
  }
  c.save()
  c.beginPath()
  function disc(a,b,r){
   c.moveTo(a+r,b);c.arc(a,b,r,0,tau)
  }
  {
   for(let i=0;i<=20;i++){
    const u=i/20,d=radius*fall*2.4*u
    const theta=motion+.46*sin(t*2)*u
    disc(x-d*cos(theta),y-d*sin(theta),radius*(1-.82*u*fall))
   }
  }
  c.clip()

  c.translate(x,y)
  c.rotate(motion)
  c.drawImage(stamp,-radius*(1.55+3.5*fall),-radius*(1.7+fall),radius*(3.1+4.2*fall),radius*(3.4+2*fall))
  c.restore()
  tint()
  function tint(){
   if(!view.tint)return
   const gradient=c.createLinearGradient(0,0,w*.25,h)
   const rgb=values=>'rgb('+values.map(v=>Math.round(v*255)).join(',')+')'
   gradient.addColorStop(0,rgb(view.shallow));gradient.addColorStop(1,rgb(view.deep))
   c.save();c.globalCompositeOperation='source-atop';c.globalAlpha=.34*view.tint
   c.fillStyle=gradient;c.fillRect(0,0,w,h);c.restore()
  }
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
 let canvas=add(document.body,'canvas','water-body')
 canvas.setAttribute('aria-hidden','true')
 root.before(canvas)
 const theater=$('.theater')
 const far=add(document.body,'canvas','far-water')
 far.setAttribute('aria-hidden','true')
 canvas.before(far)
 let render
 try{if(!lite)render=liquid(canvas)}catch(error){
  console.warn(error)
  const replacement=canvas.cloneNode()
  canvas.replaceWith(replacement)
  canvas=replacement
 }
 if(!lite&&!render)render=software(canvas)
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
   wave(0,.7,1)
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
  if(!entries.some(e=>e.isIntersecting)||reduced)return
  nearby.disconnect()
  try{simulate=makePond(sea)}catch(error){console.warn(error)}
  if(!simulate)backup()
  sea.addEventListener('webglcontextlost',backup,{once:true})
 },{rootMargin:'150% 0px'})
 nearby.observe(footer)
 // The pond is drawn while it can be seen, until the last scene covers it.
 function ocean(t,end,drop){
  if(end.top>innerHeight||reduced||!simulate||drop.spread===1)return
  simulate(t,drop.age,{power:drop.power,glow:drop.spread*2*(1-.5*drop.spread)})
 }
 let smoothScroll=scrollY,dt=1/60
 let lastX,lastY,velocityX=0,velocityY=0
 // One screen-space anchor drives the lens, the split origin and the sea impact.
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
   pool:{top:end.top,height:end.height,hit:{x:W/2,y:end.top+impact*end.height,r:.072*end.height/depth}},kick:pointer.kick,quality:pace.quality},t,dt)
  const age=drop.age
  ocean(t,end,drop)
  if(end.top<H)waveScene(t,impact,drop.spread)
  const clock=opening?Math.min(7.4,t-openedAt):7.4
  const reveal=ease((clock-5.08)/1.52)
  // The opening opens the ring by its own clock. After that stack.js decides.
  const script=opening&&clock<7.4?(1-release)*ease((clock-5.62)/1.78):null

  const side=stage?.width||W*.6
  const path=clamp((H*1.28-(project?.bottom||0))/Math.max(H,g.top-(project?.bottom||0)+H*.44))
  const view=camera(clock,release,path,enter,leave,leaf.arrival,leaf.flight,coast,age,reduced)
  chapterView(view,t,script??stack.grown,open,dt)
  canvas.style.setProperty('--saturation',.5+.55*view.tint)
  frameForest(nature,view);frameForest(foliage,view)
  foliage.style.opacity=.85*ribbonLayer.style.opacity
  currents(view,t,smoothScroll,(1-leave)*(1-.25*open)*ease((clock-4.4)/1.18))
  if(!reduced && end.top<H){
   const pivot=impact
   for(const node of [sea,$('#pond-ripples')])if(node){
    node.style.transformOrigin='50% '+(pivot*100)+'%'
    node.style.transform='scale('+view.pond+')'
   }
  }
  nature.style.setProperty('--forest',ease((clock-4.4)/1.18))
  // Beside the heading until descent.js takes it on.
  const exit=drop.own?drop:{x:stack.lane,y:H*.42,r:stack.laneR,follow:14}
  // The falling drop of the opening.
  let x=stage?stage.left+side*.3:W*.5,y=stage?stage.top+side*.75:H*.5,size=Math.max(42,side*.123)*view.zoom
  if(clock<6.6){
   const zoom=ease((clock-2.28)/2.05),back=ease((clock-4.33)/.9)
   x=mix(W*(.5+.135*view.pan*view.macro),x,reveal)
   y=mix(H*(.08+.42*ease(clock/2.38)),y,reveal)
   size=mix(mix(12+21*ease((clock-.5)/1.8),Math.min(W*1.72,H*2.16),zoom),Math.min(W*.65,H*.72),back)*(1-reveal)+size*reveal
  }
  // Opening a project lowers the ring into the pool under the screenshot.
  const dive=window.projectDive
  const sink=ease(((dive?.progress||0)-.04)/.68)
  const gone=ease(((dive?.progress||0)-.47)/.25)
  const chapter=upright()||dive?0:+theater.dataset.chapter
  const columns=[chapter===2?.48:-.1,chapter%2?.565:1.1]
  for(let i=0;i<2;i++)lane[i]=mix(lane[i],columns[i],reduced?1:decay(5,dt))
  const zoomed=ringSize(side)*(1+.35*(view.zoom-1))
  const home=stage?ringPlace(stage):{x,y}
  // The device grows between the hero and the projects, so make room for it.
  const shown=reduced?0:ease(smoothScroll/(H*.8))
  home.y+=side*(upright()?.015:.06)*shown
  const sway={tilt:mix(.66+.05*sin(t*.23)+.2*(view.tilt-.81),.13,sink),lean:mix(.12+.05*sin(t*.17)+.16*view.pan,0,sink),yaw:.12*view.pan}
  const scale=mix(zoomed*(1-.04*shown),(dive?.width||side)*.47,sink)
  const water=stack.move({t:reduced?2:t,dt,W,H,release,script,home,view:{scale,turn:orient(sway.tilt,sway.lean,sway.yaw)},exit})
  const {bead}=water,orbit=reduced?1:water.grown
  const surrounding={ribbons:ribbonLayer,camera:{pan:view.pan,pitch:view.pitch,zoomed:1.09+.23*(view.zoom-1)},economy:economy(),quality:reduced?1:pace.quality}
  ring.draw({
   W,H,time:reduced?2:t,grown:orbit,opacity:(reduced?1-ease(release/.7):script!==null?ease(orbit/.08):1)*(1-gone),
   x:mix(home.x,dive?.center||home.x,sink),y:mix(home.y,dive?.line||home.y,sink),scale,...sway,
   anchor:water.anchor,cut:water.cut,ball:script!==null?size*.42/zoomed:water.radius/(ring.scene?.seat.scale||scale),
   pin:orbit<1?script!==null?{x,y,hold:orbit}:{x:bead.x,y:bead.y,hold:orbit}:null,
   lane:[lane[0]*W,lane[1]*W],
   rest:orbit<1||dive?1e5:upright()&&shown>.5?H*.55:labelTop+(stage?theater.getBoundingClientRect().top:0),
   project:theater.classList.contains('color-1')?1:theater.classList.contains('color-2')?2:0,
   frame:$('.live-device')?.getBoundingClientRect(),solid:1-sink,still:reduced,...surrounding
  })
  const clarity=1-ease((dive?.progress||0)/.44)
  // In front of the page near the projects and the leaf, behind it by the text.
  const front=drop.own?drop.front:stack.way>3.02||stack.way<1.9
  stack.draw({t:reduced?2:t,W,H,opacity:clarity,seated:ring.scene?.seat,front,hidden:script!==null,leaves:blades.filter(b=>b.canvas&&b.rect.bottom>0&&b.rect.top<H),...surrounding})
  if(!ring.water)stillStack(pool)
  pointer.update({t,ring:ring.scene,view,leaf:drop,strips:drop.shown?stack.strips:[],opacity:clarity,pond:end.top+end.height*(impact-.06)})
  // The old drop is left for the opening, and for browsers without WebGL 2.
  const old=script!==null&&orbit<.14||opening&&clock<5.7
  if(!old&&(ring.water||orbit>.14||reduced)){
   if(canvas.style.visibility!=='hidden'){canvas.style.visibility='hidden';canvas.width=canvas.height=1}
   lastX=undefined
   return
  }
  if(!old){
   x=bead.x;y=bead.y;size=water.radius/.42
   const soft=clarity*(1-ease(orbit/.14))*(!drop.own||drop.shown?1:0)
   canvas.style.visibility='visible';canvas.style.opacity=soft
   canvas.style.zIndex=front?1000:'auto'
   canvas.classList.remove('lens')
   if(soft>.001)render({x,y,time:t,fall:0,motion:0,quality:pace.quality,view,radius:water.radius})
   return
  }
  // A damped moving center and a shorter-lived velocity keep a tail
  // through direction changes, without tying frame speed to scroll events.
  const follow=decay(14,dt)
  if(lastX===undefined){lastX=x;lastY=y}
  const nx=mix(lastX,x,follow),ny=mix(lastY,y,follow)
  const settle=decay(9,dt)
  velocityX=mix(velocityX,(nx-lastX)/Math.max(dt,.001),settle)
  velocityY=mix(velocityY,(ny-lastY)/Math.max(dt,.001),settle)
  lastX=x=nx;lastY=y=ny
  const bend=(1-ease(orbit*5))*ease((clock-5.45)/.8)*(.26+.74*ease(Math.hypot(velocityX,velocityY)/700))
  const asLens=bend<.00001&&view.macro<.001
  canvas.style.visibility='visible'
  canvas.style.zIndex=clock<5.62?9991:1000
  if(asLens){
   if(!canvas.classList.contains('lens')){
    canvas.classList.add('lens')
    // Clear the old GPU surface before exposing the animated Blender layer.
    canvas.width=1
    canvas.height=1
   }
   canvas.style.backgroundSize=size+'px '+size+'px'
   canvas.style.backgroundPosition=(x-size/2)+'px '+(y-size/2)+'px'
  }else canvas.classList.remove('lens')
  canvas.style.opacity=1-ease(orbit/.14)
  if(!asLens)render({x,y,time:t,fall:bend,motion:Math.atan2(velocityY,velocityX),quality:pace.quality,view,radius:size*.42})
 }
 // The class is shared with the stylesheets and the compiled app, which can
 // also set it. Fetch the full artwork before giving up the still version.
 let leaving=false
 function balance(){
  if(economy()&&!pace.economy)pace.economy=true
  else if(pace.economy&&!economy())document.documentElement.classList.add('economy')
  if(!pace.ready||leaving)return
  leaving=true
  const full=new Image()
  full.src='rain.webp?v=2'
  full.decode().then(()=>{
   if(pace.ready){
    pace.economy=false
    document.documentElement.classList.remove('economy')
   }
   leaving=false
  }).catch(()=>{})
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
  if(!reduced&&visible(footer)&&footer.style.getPropertyValue('--bloom')!=='1')rain(showers,t,.44*ease(1-footer.getBoundingClientRect().top/innerHeight))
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
  ring.loaded.then(schedule)
  document.addEventListener('visibilitychange',schedule)
 }
}
function ready(){
 if($('.skills'))start()
 else if(performance.now()<30000)requestAnimationFrame(ready)
}
