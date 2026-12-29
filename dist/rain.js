import {liquid} from './liquid.js?v=5'
const $=s=>document.querySelector(s)
const clamp=x=>Math.min(1,Math.max(0,x))
const ease=x=>clamp(x)**2*(3-2*clamp(x))
const {sin,cos,PI}=Math, tau=PI*2
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
const texture=reduced?'still.webp':'rain.webp'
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
   const x=innerWidth*(.5+side*(.055+(i*7%13)*.043)*scale)+sin(i+t)*7
   const y=focus+innerHeight*((i*13%23)/23-.54+(layer-1)*t*.36)*scale
   const size=(12+chase*21)*layer*scale
   bead.style.transform='translate3d('+x+'px,'+y+'px,0) translate(-50%,-50%) scale('+size/128+','+size/128*(1.3-.28*chase)+')'
   bead.style.opacity=(1-depth)*Math.min(1,layer)
   bead.style.filter='saturate(.4) brightness(1.4) blur('+(Math.abs(1-layer)*7+depth*15)+'px)'
  })
  box.style.backgroundPosition='50% '+(chase*80)+'%'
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

// Use the same centerline on devices without WebGL2.
function software(canvas){
 const c=canvas.getContext('2d')
 return ({x,y,time:t,orbit,phase,scale,fall,split,radius,parts})=>{
  const [w,h]=clear(c)
  if(!drop.naturalWidth)return
  if(split){
   function bead(x,y,r){
    if(r<1)return
    const diameter=r*2.38
    c.drawImage(drop,x-diameter/2,y-diameter/2,diameter,diameter)
   }
   bead(x,y,radius)
   for(let i=0;i<parts.length;i+=3)bead(parts[i],parts[i+1],parts[i+2])
   return
  }
  c.save()
  c.beginPath()
  function disc(a,b,r){
   c.moveTo(a+r,b);c.arc(a,b,r,0,tau)
  }
  if(orbit||fall){
   const path=a=>.303+orbit*(.025*sin(3*a-1.71*t)+.015*sin(5*a-2.3*t))
   for(let i=-110;i<=110;i++){
    const a=phase+PI*orbit*i/110,v=.59*fall*i/110
    const dx=orbit?path(a)*cos(a)-path(phase)*cos(phase):fall*(.023*sin(v*9-2*t)+.009*sin(v*21-3*t))
    const dy=orbit?.81*(path(a)*sin(a)-path(phase)*sin(phase))-.16*dx:v
    disc(x+scale*dx,y+scale*dy,radius*(1-orbit-fall)+scale*(orbit+fall)*(.036+.009*sin(a*3+v*12-t*2)))
   }
  }else{
   disc(x,y,radius)
   for(let i=0;i<parts.length;i+=3)disc(parts[i],parts[i+1],parts[i+2])
  }
  c.clip()
  c.filter='saturate(.28) brightness(1.3)'
  c.drawImage(drop,w*(-.48+.04*sin(t)),h*(-.48+.05*cos(t)),w*1.96,h*1.96)
  c.filter='none'
  c.restore()
 }
}
function start(){
 const root=$('#root'),nature=add(document.body,'div','nature')
 document.body.prepend(nature)
 const showers=surface($('footer'),'showers')
 const travel=$('.travel')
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
 $('.signet').src='still.webp'
 const pool=add($('.lower'),'section','pool')
 $('#experience').before(pool)
 pool.innerHTML='<h2>Tech stack</h2><div class="poolGrid"></div>'
 const grid=$('.poolGrid')
 const icons='react typescript javascript react expo reactquery maplibre php laravel mysql postgresql redis git docker code postman claude'.split(' ')
 const items=Array.from(document.querySelectorAll('.skills p span'),(s,i)=>{
  const node=add(grid,'div','skill'+i)
  node.className='pearl'
  node.innerHTML='<i><img alt="" src="icons/'+icons[i]+'.svg"></i><span></span>'
  node.lastChild.textContent=s.textContent
  return node
 })

 const jobs=[...document.querySelectorAll('.job')]
 const sea=surface($('footer'),'impact')

 let hit=null,descent=null
 // One screen-space anchor drives the lens, the split origin and the sea impact.
 // Section bounds are sampled each frame so accordion and viewport changes
 // cannot strand the water at a stale document coordinate.
 const mix=(a,b,p)=>a+(b-a)*p
 function route(t){
  const W=innerWidth,H=innerHeight
  const g=grid.getBoundingClientRect(),end=$('footer').getBoundingClientRect()
  const stage=travel?.getBoundingClientRect()
  const project=$('.film')?.getBoundingClientRect()
  const enter=ease((H*.84-g.top)/(.47*H))
  const leave=ease((H*.7-g.bottom)/(.42*H))
  const open=reduced?1:enter*(1-leave)
  const release=project?ease((H*1.28-project.bottom)/(.84*H)):1
  const approach=ease((H*1.5-g.top)/(.66*H))
  const fall=ease((H*.28-g.bottom)/(.65*H))
  const coast=ease((H*1.22-end.top)/(.96*H))
  if(end.top<=H*.24&&descent===null)descent=t
  if(end.top>H*.33){descent=null;hit=null}
  const landing=descent===null?0:clamp((t-descent)/.82)**2
  const clock=opening?Math.min(7.4,t-openedAt):7.4
  const reveal=ease((clock-5.08)/1.52)
  const orbit=travel?(1-release)*ease((clock-5.62)/1.78):0
  const stream=fall*(1-coast)*(1-open)
  const side=stage?.width||W*.6
  const phase=t*.72+scrollY/H*1.3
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
  y=mix(y,H*(.45+.19*sin(t*1.4)),fall)
  x+=stream*W*.019*sin(9*y/H-t*1.8)
  x=mix(x,W*.58,coast)+W*.12*sin(coast*PI)
  y=mix(y,H*.24,coast)
  y=mix(y,end.top+.82*end.height,landing)
  let size=mix(Math.min(W*.16,100),Math.max(42,side*.123),orbit)
  size=mix(size,Math.min(W*.38,196),approach*(1-fall))
  if(W<760)size=mix(size,40,nearText)
  size=mix(size,54,coast)
  if(clock<6.6){
   const zoom=ease((clock-2.28)/2.05),back=ease((clock-4.33)/.9)
   x=mix(W*.5,x,reveal)
   y=mix(H*(.08+.42*ease(clock/2.38)),y,reveal)
   size=mix(mix(12+21*ease((clock-.5)/1.8),Math.min(W*1.72,H*2.16),zoom),Math.min(W*.65,H*.72),back)*(1-reveal)+size*reveal
  }
  // Follow the actual viewport edge when the mobile browser toolbar moves.
  if(!opening){
   x=Math.min(W-size*.4,Math.max(size*.4,x))
   y=Math.min(H-size*.4,Math.max(size*.4,y))
  }
  if(landing>=.999&&hit===null)hit=t
  if(landing<.97)hit=null
  if(hit!==null)size*=1-ease((t-hit)*7)
  const angle=phase
  const radial=.303+orbit*(.025*sin(3*angle-1.71*t)+.015*sin(5*angle-2.3*t))
  const span=side*1.46
  const centerX=ox+span*radial*cos(angle)
  const centerY=oy+span*radial*(.81*sin(angle)-.16*cos(angle))
  // Keep the anchor on the arc's midpoint; shift the entire path as
  // the arc rolls back into the travelling drop.
  x=mix(x,centerX,orbit)
  y=mix(y,centerY,orbit)
  const parts=new Float32Array(items.length*3)
  if(visible(pool)||open>0)split(t,open,x-g.left,y-g.top,g,parts)
  const morph=Math.max(orbit,stream,open)
  const asLens=morph===0
  canvas.style.visibility=asLens&&(size<=1||reduced)?'hidden':'visible'
  canvas.style.zIndex=asLens?(opening?9991:1):'auto'
  if(asLens){
   if(!canvas.classList.contains('lens')){
    canvas.classList.add('lens')
    // Clear the old GPU surface before exposing the animated Blender layer.
    canvas.width=1
    canvas.height=1
   }
   canvas.style.backgroundSize=size+'px '+size+'px'
   canvas.style.backgroundPosition=(x-size/2)+'px '+(y-size/2)+'px'
  }else{
   canvas.classList.remove('lens')
  }
  const opacity=1-.60*release*(1-enter)
  canvas.style.opacity=opacity
  if(!asLens)render({
   x,y,time:t,orbit,phase,fall:stream,split:open,parts,
   scale:orbit?span:stream?H:Math.min(W,850),
   radius:size*.42*(1-ease(open))
  })
 }
 function split(t,open,cx,cy,g,parts){
  items.forEach((n,i)=>{
   const x=n.offsetLeft+n.offsetWidth/2,y=n.offsetTop+n.firstChild.offsetHeight/2
   const f=ease(open*1.25-(i%5)*.06)
   const dx=(cx-x)*(1-f),dy=(cy-y)*(1-f)+4*sin(t*1.4+i)*f
   n.style.transform='translate('+dx+'px,'+dy+'px) scale('+(.15+.85*f)+')'
   n.style.opacity=ease((f-.52)*2.1)
   parts.set([g.left+x+dx,g.top+y+dy,n.firstChild.offsetWidth*.425*Math.sqrt(f)],i*3)
  })
 }
 function ocean(t){
  const [w,h]=clear(sea)
  const age=hit===null?-1:t-hit
  function ring(x,y,r,p){
   sea.strokeStyle='rgba(223,253,255,'+.8*(1-p)+')'
   sea.beginPath();sea.ellipse(x,y,r,r*.18,0,0,tau);sea.stroke()
   if(p<.24){
    for(let j=0;j<8;j++){
     const a=j*tau/8
     sea.fillStyle='#eaffffac';sea.beginPath()
     sea.arc(x+r*cos(a),y+r*.18*sin(a)-r*(.5+sin(j)**2)*sin(p*13),Math.min(2,r*.1),0,tau);sea.fill()
    }
   }
  }
  for(let i=0;i<95;i++){
   const p=(t*(.62+i%5*.2)+i*.314)%1
   ring(w*((i*.618)%1),h*(.46+.54*((i*.753)%1)),p*(12+i%37),p)
  }

  // Splash crown and ballistic spray share the contact point with the falling mesh.
  if(age>=0&&age<1.18){
   const u=age/1.18
   const cx=w*.58,cy=h*.82,unit=Math.min(w*.21,128)
   const lift=Math.max(0,sin(Math.min(1,u*1.8)*PI))
   const radius=unit*(.15+.62*Math.sqrt(u))
   sea.save()
   sea.translate(cx,cy)
   sea.globalAlpha=1-ease(u)
   const shine=sea.createLinearGradient(0,-lift*unit*.58,0,4)
   shine.addColorStop(0,'#ffffffea')
   shine.addColorStop(.23,'#dcedef96')
   shine.addColorStop(.64,'#091c2660')
   shine.addColorStop(1,'#c4d9de30')
   for(let side=-1;side<=1;side+=2){
    sea.beginPath()
    for(let j=0;j<=120;j++){
     const a=PI*j/120
     const crest=.35+.16*cos(11*a+side)+.07*sin(19*a+age*9)
     sea.lineTo(radius*cos(a),side*radius*.21*sin(a)-unit*lift*crest)
    }
    sea.quadraticCurveTo(0,side*radius*.56,radius,0)
    sea.fillStyle=shine;sea.fill()
   }
   if(drop.naturalWidth)for(let j=1;j<44;j++){
    const a=j*2.4
    const speed=1.8+sin(j*12)*1.1
    const height=unit*(speed*u-3.25*u*u)
    if(height<=0)continue
    const r=unit*(.009+.029*(sin(j*4)+1))
    const d=unit*(.18+u*(1.3+sin(j)*.6))
    sea.drawImage(drop,d*cos(a)-r,d*.22*sin(a)-height-r,2*r,2*r)
   }
   sea.restore()
  }
  for(let j=0;j<4;j++){
   const p=(age-j*.14)/2
   if(p>0&&p<1)ring(w*.58,h*.82,p*w*.27,p)
  }
 }
 let prev=-100
 function tick(now){
  if(!reduced)requestAnimationFrame(tick)
  if(now-prev<32)return
  prev=now
  const t=reduced?0:now/1000
  if(!reduced&&visible($('footer')))rain(showers,t,.44*ease(1-$('footer').getBoundingClientRect().top/innerHeight))
  else if(showers.canvas.width>1)showers.canvas.width=1
  route(t)
  if(visible($('#experience'))){

   jobs.forEach((job,i)=>{
    const y=job.offsetTop+job.offsetHeight*.5+$('#experience').getBoundingClientRect().top
    const a=reduced?0:(y/innerHeight-.5)*6.28
    const depth=cos(a)
    job.style.transform='translate3d('+sin(a)*(innerWidth<760?4:15)+'%,'+(sin(t+i)*4+Math.sin(a*.5)*44)+'px,'+((depth-1)*115)+'px) rotateY('+(-sin(a)*14)+'deg)'
    job.style.zIndex=depth>0?2:0
   })
  }
  if(visible($('footer'))&&!reduced)ocean(t)
  else if(!visible($('footer')))hit=null
 }
 tick(performance.now())
 if(reduced){addEventListener('scroll',()=>tick(performance.now()));addEventListener('resize',()=>tick(performance.now()))}
}
function ready(){
 if($('.skills'))start()
 else if(performance.now()<30000)requestAnimationFrame(ready)
}
