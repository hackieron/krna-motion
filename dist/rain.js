import {ribbons} from './ribbons.js'
import {wetButtons} from './buttons.js'
import {camera,frameForest,projectView,crossings} from './camera.js?v=2'
import {pointerWater} from './pointer.js'
import {makeLeaf} from './canopy.js?v=3'
import {liquid} from './liquid.js?v=12'
const $=s=>document.querySelector(s)
const clamp=x=>Math.min(1,Math.max(0,x))
const ease=x=>clamp(x)**2*(3-2*clamp(x))
const {sin,cos,PI}=Math, tau=PI*2
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
const texture=reduced?'still.webp?v=2':'rain.webp?v=2'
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
 for(let i=1;i<=Math.min(550,w*.48);i++){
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
try{wetButtons(reduced)}catch(error){console.warn(error)}

// Use the same centerline on devices without WebGL2.
function software(canvas){
 const c=canvas.getContext('2d')
 // Bound the offscreen work to the travelling drop instead of filtering
 // a viewport-sized reflection on each animation frame.
 const stamp=document.createElement('canvas')
 stamp.width=stamp.height=256
 const brush=stamp.getContext('2d')
 let painted=false
 return ({x,y,time:t,orbit,phase,scale,fall,split,radius,parts,motion,wrap,axes,view})=>{
  const [w,h]=clear(c)
  if(!drop.naturalWidth)return
  if(!orbit&&!split&&!wrap){
   const width=radius*2.38
   c.drawImage(drop,x-width/2,y-width/2,width,width)
   return
  }
  if(!painted){
   brush.filter='saturate(.3) brightness(1.3)'
   brush.drawImage(drop,0,0,256,256)
   painted=true
  }
  if(split){
   function bead(x,y,r){
    if(r<1)return
    const diameter=r*2.38
    c.drawImage(stamp,x-diameter/2,y-diameter/2,diameter,diameter)
   }
   bead(x,y,radius)
   for(let i=0;i<parts.length;i+=3)bead(parts[i],parts[i+1],parts[i+2])
   tint()
   return
  }
  c.save()
  c.beginPath()
  function disc(a,b,r){
   c.moveTo(a+r,b);c.arc(a,b,r,0,tau)
  }
  if(wrap>0){
   for(let i=-168;i<=168;i++){
    const a=PI*i/168*wrap, wave=a-PI*t
    const offset=axes[3]*wrap*(.44*sin(3*wave)+.18*sin(5*wave+t))
    const dx=(axes[0]+offset)*sin(a)
    const dy=(axes[1]+offset)*cos(a)-axes[1]+axes[2]*dx
    const width=axes[3]*(1+.29*cos(wave)+.2*sin(4*wave))
    disc(x+dx,y+dy,radius+(width-radius)*Math.sqrt(wrap))
   }
  }else if(fall&&!orbit){
   for(let i=0;i<=20;i++){
    const u=i/20,d=radius*fall*2.4*u
    const theta=motion+.46*sin(t*2)*u
    disc(x-d*cos(theta),y-d*sin(theta),radius*(1-.82*u*fall))
   }
  }else if(orbit){
   const path=a=>.303+orbit*(.025*sin(3*a-1.71*t)+.015*sin(5*a-2.3*t))
   for(let i=-110;i<=110;i++){
    const a=phase+PI*orbit*i/110,v=.59*fall*i/110
    const dx=orbit?path(a)*cos(a)-path(phase)*cos(phase):fall*(.023*sin(v*9-2*t)+.009*sin(v*21-3*t))
    const dy=orbit?view.tilt*(path(a)*sin(a)-path(phase)*sin(phase))+view.bank*dx:v
    disc(x+scale*dx,y+scale*dy,radius*(1-orbit-fall)+scale*(orbit+fall)*(.036+.009*sin(a*3+v*12-t*2)))
   }
  }else{
   disc(x,y,radius)
   for(let i=0;i<parts.length;i+=3)disc(parts[i],parts[i+1],parts[i+2])
  }
  c.clip()
  if(!orbit&&!wrap){
   c.translate(x,y)
   c.rotate(motion)
   c.drawImage(stamp,-radius*(1.55+3.5*fall),-radius*(1.7+fall),radius*(3.1+4.2*fall),radius*(3.4+2*fall))
  }else c.drawImage(stamp,w*(-.48+.04*sin(t)),h*(-.48+.05*cos(t)),w*1.96,h*1.96)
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
 const showers=surface($('footer'),'showers')
 const travel=$('.travel')
 const chapterView=projectView($('.theater'),reduced)
 const crossing=crossings(root,$('.theater'),reduced)
 let canvas=add(document.body,'canvas','water-body')
 canvas.setAttribute('aria-hidden','true')
 root.before(canvas)
 let render
 try{render=liquid(canvas)}catch(error){
  console.warn(error)
  const replacement=canvas.cloneNode()
  canvas.replaceWith(replacement)
  canvas=replacement
 }
 if(!render)render=software(canvas)
 $('.signet').src='still.webp?v=2'
 const pool=add($('.lower'),'section','pool')
 $('#experience').before(pool)
 pool.innerHTML='<h2>Tech stack</h2><div class="poolGrid"></div>'
 const grid=$('.poolGrid')
 const icons='react typescript javascript react expo reactquery maplibre php laravel mysql postgresql redis git docker code postman claude'.split(' ')
 const names=Array.from(document.querySelectorAll('.skills p span'),s=>s.textContent)
 const items=[]
 const groups=[
  ['Database',[9,10,11]],
  ['API',[7,8,5,15,13]],
  ['Interface',[0,1,2,3,4,6]]
 ]
 function technology(parent,i,group){
  const node=add(parent,'div','skill'+i)
  node.className='pearl'
  node.innerHTML='<i><img alt="" src="icons/'+icons[i]+'.svg"></i><span></span>'
  node.lastChild.textContent=names[i]
  items.push({node,group})
 }
 groups.forEach(([label,indices],group)=>{
  const section=add(grid,'section','stack'+group)
  add(section,'h3','stacklabel'+group).textContent=label
  indices.forEach(i=>technology(section,i,group))
 })
 // These tools are used across all three layers.
 const shared=add(grid,'div','shared-tools')
 shared.setAttribute('aria-label','Tools used across all three groups')
 ;[12,14,16].forEach((i,group)=>technology(shared,i,group))
 const parts=new Float32Array(items.length*3)
 let metrics=[]
 function measure(){
  metrics=items.map(({node,group})=>{
   const icon=node.firstChild
   return {node,group,x:node.offsetLeft+icon.offsetLeft+icon.offsetWidth/2,
    y:node.offsetTop+icon.offsetTop+icon.offsetHeight/2,r:icon.offsetWidth*.417}
  })
 }
 measure()
 const resize=new ResizeObserver(measure)
 resize.observe(grid)
 document.fonts.ready.then(measure)
 const leaves=[...document.querySelectorAll('#experience .leaf')]
 const models=leaves.map(makeLeaf)
 const pointer=pointerWater(reduced)
 const footer=$('footer')
 const sea=add(footer,'canvas','impact')
 sea.setAttribute('aria-hidden','true')
 let simulate=null,descent=null,prevOcean=0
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
   const y=h*(.395+.942/pondDepth(w/h))
   if(age>0&&age<2.6){
    for(let i=0;i<4;i++){
     const p=(age-i*.14)/2
     if(p>0&&p<1)crest(w/2,y,p*Math.min(w*.4,340),p)
    }
    if(drop.naturalWidth)for(let i=0;i<36;i++){
     const v=age*(1+sin(i)*.32)-age*1.8*age
     if(v<=0)continue
     const r=2+i%7
     ripples.drawImage(drop,w/2+cos(i)*age*160-r,y-v*240-r,2*r,2*r)
    }
   }
   return true
  }
 }
 const nearby=new IntersectionObserver(async entries=>{
  if(!entries.some(e=>e.isIntersecting)||reduced)return
  nearby.disconnect()
  try{simulate=(await import('./pond.js?v=3')).makePond(sea)}catch(error){console.warn(error)}
  if(!simulate)backup()
  sea.addEventListener('webglcontextlost',backup,{once:true})
 },{rootMargin:'150% 0px'})
 nearby.observe(footer)
 const pondDepth=aspect=>mix(3.05,2.66,ease((aspect-.52)/.58))
 function ocean(t,end,waiting){
  if(end.top>innerHeight*.35)descent=null
  if(end.top>innerHeight||reduced)return -5
  if(descent!==null&&t-prevOcean>.065)descent+=t-prevOcean-.065
  prevOcean=t
  const age=descent===null?-5:t-descent-.82
  if(simulate&&simulate(t,age)&&end.top<innerHeight*.17&&descent===null&&!waiting)descent=t
  return age
 }
 let smoothScroll=scrollY,dt=1/60,quality=1,average=17,lastAdjustment=0
 let lastX,lastY,velocityX=0,velocityY=0
 // One screen-space anchor drives the lens, the split origin and the sea impact.
 // Section bounds are sampled each frame so content and viewport changes
 // cannot strand the water at a stale document coordinate.
 const mix=(a,b,p)=>a+(b-a)*p
 // Map scrolling to two contact intervals separated by a free fall.
 function canopy(t,H,lag,coast){
  const rects=leaves.map(el=>el.getBoundingClientRect())
  const mobile=innerWidth<=820
  const positions=rects.map((r,i)=>{
   if(mobile)return (.58*H-r.top-lag)/(.56*H)
   const offset=.54*H-r.top-r.height*.5-lag
   return .32+offset/((i&&offset>0 ? .42 : .72)*H)
  })
  const [a,b]=positions
  const arrival=ease((a+.52)/.52)
  const flight=clamp((a-.84)/Math.max(.05,a-b-.84))
  const points=rects.map((r,i)=>{
   const slide=ease(positions[i]/.84)
   const u=.32+.68*slide
   const load=i?ease(flight)*(1-coast):arrival*(1-ease(flight))
   const amount=!reduced&&positions[i]>=0&&positions[i]<=.84&&coast===0?1:0
   const pt=models[i](t,r,u,load,amount,reduced?0:slide,pointer.kick(r,t))
   pt.y+=pt.radius*(-.33+.95*clamp((u-.89)/.11)**2)
   return pt
  })
  const [first,second]=points
  let x=mix(first.x,second.x,flight)
  let y=mix(first.y,second.y,flight*flight)
  if(mobile){
   // Keep the lens in the outer margin while the copy passes it.
   const outside=ease(flight/.16)*ease((1-flight)/.18)
   x=mix(x,innerWidth-18,outside)
   y=mix(y,H*(.49+.16*flight),outside)
   const exit=ease((b-.84)/.42)
   x=mix(x,18,exit)
   y=mix(y,H*.44,exit)
  }
  return {arrival,flight,x,y,active:first.active||second.active,radius:first.radius,strip:first.active?first.strip:second.strip}
 }
 function route(t){
  const W=innerWidth,H=innerHeight
  const lag=scrollY-smoothScroll
  const g=grid.getBoundingClientRect(),end=$('footer').getBoundingClientRect()
  const stage=travel?.getBoundingClientRect()
  const project=$('.film')?.getBoundingClientRect()
  const enter=ease((H*.92-g.top-lag)/(.66*H))
  const leave=ease((H*.45-g.bottom-lag)/(.50*H))
  const open=reduced?1:enter*(1-leave)
  const release=project?ease((H*1.28-project.bottom-lag)/(.84*H)):1
  const approach=ease((H*1.58-g.top-lag)/(.66*H))

  const coast=W<=820?ease((H*.96-end.top)/(.7*H)):ease((H*.34-end.top)/(.165*H))
  const leaf=canopy(t,H,lag,coast)
  const shot=crossing(t,opening||window.projectDive||document.hidden||document.querySelector('.menu[aria-expanded=true]'),release,approach,leave,leaf.flight,coast)
  const focus=shot.focus
  const age=ocean(t,end,shot.active)
  const ball=1-focus
  const handoff=sea.hidden?ease((age+.025)/.07):ease((age+.82)/.10)
  // Same perspective projection as the sea vertex shader.
  const flight=Math.max(-.82,Math.min(0,age))
  const depth=pondDepth(W/end.height)
  const seaY=.395+(.942+2.08*flight+.37*flight*flight)/depth
  const clock=opening?Math.min(7.4,t-openedAt):7.4
  const reveal=ease((clock-5.08)/1.52)
  const orbit=travel?(1-release)*ease((clock-5.62)/1.78):0

  const side=stage?.width||W*.6
  const phase=t*.72+smoothScroll/H*1.3
  const ox=stage?stage.left+side*.5:W*.5
  const oy=stage?stage.top+stage.height*.5:H*.5
  const path=clamp((H*1.28-(project?.bottom||0))/Math.max(H,g.top-(project?.bottom||0)+H*.44))
  let x=mix(ox+side*.44*cos(phase),W*(.28+.13*sin(path*tau+t*.44)),release)
  let y=mix(oy+side*(.36*sin(phase)-.09*cos(phase)),H*(.49-.19*sin(path*PI)+.025*sin(t*2)),release)
  x=mix(x,W*.5,approach)
  y=mix(y,H*.68,approach)
  const cy=mix(H*.68,H*.31,enter)* (1-leave)+H*.39*leave
  if(enter>0)y=cy
  const nearText=release*(1-enter)
  if(W<760)x=mix(x,W*.922,nearText)
  const view=camera(clock,release,path,enter,leave,leaf.arrival,leaf.flight,coast,age,reduced)
  chapterView(view,t,orbit,open,dt)
  view.yaw+=shot.turn
  view.pitch+=shot.rise
  view.pan=sin(view.yaw)
  view.macro=Math.max(view.macro,focus)
  view.tint*=1-.8*focus
  view.closeup=shot.drive
  view.bank+=shot.bank
  canvas.style.setProperty('--saturation',.5+.55*view.tint)
  frameForest(nature,view)
  currents(view,t,smoothScroll,(1-.96*shot.hide)*(1-leave)*(1-.58*open)*ease((clock-4.4)/1.18))
  if(!reduced && end.top<H){
   const pivot=.395+.942/depth
   for(const node of [sea,$('#pond-ripples')])if(node){
    node.style.transformOrigin='50% '+(pivot*100)+'%'
    node.style.transform='scale('+view.pond+')'
   }
  }
  const fall=leaf.arrival*(1-open)
  const track=fall*(1-coast)
  view.clearDrop=fall
  const wrap=0,axes=[0,0,0,0]
  x=mix(x,leaf.x,fall)
  y=mix(y,leaf.y,fall)
  x=mix(x,W*.5,W<=820?ease((coast-.4)/.6):coast)
  y=mix(y,end.top+seaY*end.height,coast)
  nature.style.setProperty('--forest',ease((H*1.65-g.top)/H))
  let size=mix(Math.min(W*.16,100),Math.max(42,side*.123),orbit)
  size=mix(size,Math.min(W*.38,196),approach*(1-fall))
  if(W<760)size=mix(size,40,nearText)
  size=mix(size,leaf.radius*2.28-(W<=820?10*sin(PI*leaf.flight):0),fall)
  size=mix(size,end.height*.138/depth,coast)
  size*=view.zoom
  if(clock<6.6){
   const zoom=ease((clock-2.28)/2.05),back=ease((clock-4.33)/.9)
   x=mix(W*(.5+.135*view.pan*view.macro),x,reveal)
   y=mix(H*(.08+.42*ease(clock/2.38)),y,reveal)
   size=mix(mix(12+21*ease((clock-.5)/1.8),Math.min(W*1.72,H*2.16),zoom),Math.min(W*.65,H*.72),back)*(1-reveal)+size*reveal
  }
  // Follow the actual viewport edge when the mobile browser toolbar moves.
  if(!opening&&!wrap&&track<.2){
   x=Math.min(W-size*.4,Math.max(size*.4,x))
   y=Math.min(H-size*.4,Math.max(size*.4,y))
  }
  // Open the existing loop at the top, then lower both ends into the pool.
  const dive=window.projectDive
  const sink=ease(((dive?.progress||0)-.04)/.68)
  const angle=mix(phase,PI*.5+tau*Math.round((phase-PI*.5)/tau),sink)
  const radial=.303+orbit*(.025*sin(3*angle-1.71*t)+.015*sin(5*angle-2.3*t))
  const span=mix(side*1.46*view.zoom,(dive?.width||side)*1.08,sink)*(1-focus*.67)
  view.tilt=mix(view.tilt,.13,sink)
  view.bank*=1-sink
  const loop=orbit*(1-.68*sink)*ball
  const centerX=mix(ox,dive?.center||ox,sink)+span*radial*cos(angle)
  const centerY=mix(oy,dive?.line||oy,sink)+span*radial*(view.tilt*sin(angle)+view.bank*cos(angle))
  // Keep the anchor on the arc's midpoint; shift the entire path as
  // the arc rolls back into the travelling drop.
  x=mix(x,centerX,orbit)
  y=mix(y,centerY,orbit)
  // Follow the same anchor into the close-up. All the geometry collapses
  // into one bead before it resolves into the next section.
  const splitAmount=open*ball
  const lensSize=Math.min(W,H)
  x=mix(x,W*shot.x,focus)
  y=mix(y,H*shot.y,focus)
  size=mix(size,lensSize*(.2+shot.zoom),focus)
  // A damped moving center and a shorter-lived velocity keep a tail
  // through direction changes, without tying frame speed to scroll events.
  const follow=1-Math.exp(-dt*(orbit>.98||open>.98?40:14+track*75))
  if(lastX===undefined||reduced){lastX=x;lastY=y}
  const nx=mix(lastX,x,follow),ny=mix(lastY,y,follow)
  const smooth=1-Math.exp(-dt*9)
  velocityX=mix(velocityX,(nx-lastX)/Math.max(dt,.001),smooth)
  velocityY=mix(velocityY,(ny-lastY)/Math.max(dt,.001),smooth)
  lastX=x=nx;lastY=y=ny
  const speed=Math.hypot(velocityX,velocityY)
  const bend=ball*(1-orbit)*(1-open)*ease((clock-5.45)/.8)*(1-coast)*(.26+.74*ease(speed/700))
  const motion=Math.atan2(velocityY,velocityX)
  if(visible(pool)||open>0)split(t,splitAmount,x-g.left,y-g.top,g,parts)
  const asLens=focus===0&&(leaf.active||Math.max(orbit,bend,open,fall)<.00001)&&view.macro<.001
  pointer.update({x,y,size,t,orbit:loop,phase:angle,span,view,open,parts,leaf,opacity:1-handoff,pond:end.top+end.height*.65})

  canvas.style.setProperty('--weight',track)
  canvas.style.setProperty('--stretch',1+track*.27*sin(PI*leaf.flight))
  canvas.style.visibility=asLens&&(size<=1||reduced)?'hidden':'visible'
  // During the split
  // the group labels sit in front of the refracting water.
  const above=focus>.12||(!wrap&&open<.61&&orbit<.64)
  canvas.style.zIndex=opening&&clock<5.62?9991:above?1000:'auto'
  if(asLens){
   if(!canvas.classList.contains('lens')){
    canvas.classList.add('lens')
    // Clear the old GPU surface before exposing the animated Blender layer.
    canvas.width=1
    canvas.height=1
   }
   const stretch=1+track*(.33*sin(PI*leaf.flight)-.12)
   canvas.style.backgroundSize=size+'px '+size*stretch+'px'
   canvas.style.backgroundPosition=(x-size/2)+'px '+(y-size*stretch/2)+'px'
  }else{
   canvas.classList.remove('lens')
  }
  const opacity=(1-.12*nearText)*(1-handoff*(1-focus))*(1-ease(((dive?.progress||0)-.47)/.25))
  canvas.style.opacity=leaf.active?opacity*shot.hide:opacity
  if(!asLens&&opacity>.001)render({
   x,y,time:t,orbit:loop,phase:angle,fall:bend*(1-.8*fall),split:splitAmount,parts,motion,quality,wrap,axes,view,
   scale:mix(Math.min(W,850),span,loop),
   radius:size*.42*(1-ease(splitAmount/.55))
  })

 }
 function split(t,open,cx,cy,g,parts){
  const divide=ease(open/.53)
  const spacing=Math.min(g.width*.26,235)
  const lift=Math.min(innerHeight*.095,85)
  for(let i=0;i<metrics.length;i++){
   const {node,group,x,y,r}=metrics[i]
   const f=ease((open-.45-.035*(i%3))/.48)
   const offset=group-1
   const hubX=cx+offset*spacing*divide
   const hubY=cy+lift*divide*(offset===0?-.55:.35)
   let px=mix(hubX,x,f)+offset*22*sin(PI*f)
   let py=mix(hubY,y,f)+3.5*sin(t*1.35+i)*f-24*sin(PI*f)
   const arc=reduced?0:sin(PI*open)**2
   const depth=1+arc*.21*offset
   px=cx+(px-cx)*depth
   py=cy+(py-cy)*(1-.41*arc)+arc*offset*48
   node.style.transform='translate3d('+(px-x)+'px,'+(py-y)+'px,0) scale('+((.25+.75*f)*depth)+')'
   node.style.opacity=ease((f-.42)/.52)
   parts[i*3]=g.left+px
   parts[i*3+1]=g.top+py
   parts[i*3+2]=depth*mix(Math.min(g.width*.093,55)*Math.sqrt(divide),r,Math.sqrt(f))
  }
 }
 let prev=-100
 function tick(now){
  if(!reduced)requestAnimationFrame(tick)
  const elapsed=now-prev
  if(elapsed<14&&!reduced)return
  prev=now
  const t=reduced?0:now/1000
  dt=Math.min(.16,elapsed*.001)
  smoothScroll=mix(smoothScroll,scrollY,reduced?1:1-Math.exp(-dt*12))
  if(elapsed<600&&!document.hidden){
   average+=.045*(elapsed-average)
   if(now-lastAdjustment>1500){
    if(average>22)quality=Math.max(.55,quality-.12)
    else if(average<18)quality=Math.min(1,quality+.06)
    lastAdjustment=now
   }
  }
  if(!reduced&&visible(footer))rain(showers,t,.44*ease(1-footer.getBoundingClientRect().top/innerHeight))
  else if(showers.canvas.width>1)showers.canvas.width=1
  route(t)
 }
 tick(performance.now())
 if(reduced){addEventListener('scroll',()=>tick(performance.now()));addEventListener('resize',()=>tick(performance.now()))}
}
function ready(){
 if($('.skills'))start()
 else if(performance.now()<30000)requestAnimationFrame(ready)
}
