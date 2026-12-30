import {GRAVITY,pace} from './motion.js?v=1'
// The opening. A drop gathers at the top edge while it rains, falls with the
// same gravity as the rest of the site, and bursts where the ring will stand.
// Its splash curls round into the ring, and the burst opens the page.
//
// stack.js asks step() where the drop is and how far the splash has come, and
// draws both with the ring's own water. This module only draws the rain.
const {sin,sqrt,hypot,max,min}=Math
const clamp=x=>max(0,min(1,x)),ease=x=>clamp(x)**2*(3-2*clamp(x))
const GATHER=1.15,CURL=1.7,LONGEST=7.4
const economy=()=>document.documentElement.classList.contains('economy')
export function rain(ctx,t,strength){
 const el=ctx.canvas,w=el.clientWidth,h=el.clientHeight
 if(el.width!==w||el.height!==h){el.width=w;el.height=h}
 ctx.clearRect(0,0,w,h)
 const count=min(economy()?160:550,w*.48)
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
export function makeIntro(){
 const box=document.createElement('div'),sky=document.createElement('div'),shower=document.createElement('canvas'),skip=document.createElement('button')
 box.id='opening';sky.className='sky';shower.id='downpour';shower.setAttribute('aria-hidden','true')
 skip.textContent='Skip intro ↗'
 box.append(sky,shower,skip);document.body.append(box)
 const pen=shower.getContext('2d')
 const began=performance.now()/1000
 // since: when the drop started to gather, let go and burst. left: when the
 // visitor skipped, or when nothing came of it.
 let since=null,loose=null,hit=null,left=null,spot=null,last=null
 function leave(event){
  if(event?.type==='scroll'&&scrollY<4)return
  if(left===null)left=performance.now()/1000
  box.style.pointerEvents='none'
  forget()
 }
 const kinds=['scroll','keydown']
 function forget(){for(const k of kinds)removeEventListener(k,leave)}
 for(const k of kinds)addEventListener(k,leave,{passive:true})
 box.addEventListener('click',leave)
 // The hole in the sky that the burst makes, in pixels.
 function reveal(t){
  if(hit===null||!spot)return
  const far=hypot(max(spot.x,innerWidth-spot.x),max(spot.y,innerHeight-spot.y)),p=clamp((t-hit+.12)/.95)
  const r=min(1,p*7)*spot.r*2.6+far*1.75*p**1.6,soft=r*.42
  const mask='radial-gradient(circle at '+spot.x+'px '+spot.y+'px,transparent '+max(0,r-soft)+'px,#000 '+r+'px)'
  box.style.webkitMaskImage=box.style.maskImage=mask
  skip.style.opacity=1-p
  if(p===1)close()
 }
 function close(){
  box.remove()
  if(hit===null||left!==null)self.over=true
 }
 function draw(now){
  if(!box.isConnected)return
  const t=now/1000
  if(left===null&&hit===null&&t-began>LONGEST-1.8)leave()
  if(left!==null){
   const p=clamp((t-left)/.38)
   box.style.opacity=1-ease(p)
   if(p===1)return close()
  }
  sky.style.transform='scale('+(1.02+.05*ease((t-began)/4))+')'
  rain(pen,(t-began)*.88,1)
  reveal(t)
  requestAnimationFrame(draw)
 }
 requestAnimationFrame(draw)
 const self={
  over:false,
  // The view leans in until the burst, then settles back.
  get settled(){return hit===null?0:ease((performance.now()/1000-hit)/2)},
  // land: where the drop bursts, r its radius there. Returns null once the
  // springs of stack.js can take over.
  step(land,r,H,t){
   if(self.over||left!==null){self.over=true;return null}
   if(since===null)since=max(t,began+.35)
   spot={...land,r}
   const g=GRAVITY*H,rest=r*.30
   if(loose===null&&t-since>GATHER)loose=since+GATHER
   if(loose===null){
    // It swells out of the top edge, and sags just before it lets go.
    const p=clamp((t-since)/GATHER),size=r*(.25+.75*ease(p*1.15)),sag=ease((p-.62)/.38)
    const y=-size*1.25+(rest+size*1.25)*ease(p*1.1)+r*.55*sag*sag
    return last={grown:0,x:land.x,y,r:size,vx:0,vy:0,angle:Math.PI/2,stretch:.05+.22*sag,taper:.55+.35*sag,neck:.9*sag+.35*(1-sag),hit:0,shown:true,front:9991,pale:1,burst:9,curl:0}
   }
   const from=rest+r*.55,fall=sqrt(2*max(1,land.y-from)/g),age=t-loose
   if(age<fall){
    // The reveal starts a moment early, so that the page is there to catch it.
    if(fall-age<.12&&hit===null)hit=loose+fall
    const v=g*age
    return last={...last,y:from+.5*g*age*age,x:land.x,r,vy:v,stretch:min(.42,v/H*.3),taper:.55+.35*max(0,1-age*3),neck:.9*Math.exp(-age*9),pale:1-ease(age/fall*1.1-.1),burst:9}
   }
   if(hit===null)hit=loose+fall
   const b=t-hit,p=b/CURL
   if(p>=1){self.over=true;return null}
   // The energy of the impact goes into the arms, which slow down as they close.
   const grown=.02+.98*(1-(1-clamp(p))**2.3)
   // Their tips are thrown up, come down under gravity and settle with a dip.
   const curl=b<0?0:1.9*b*Math.exp(-b*2.6)*(1+.25*sin(b*7))*(1-p**4)
   return last={...last,grown,x:land.x,y:land.y,r,vx:0,vy:0,stretch:0,taper:0,neck:0,burst:b,curl,front:0}
  }
 }
 return self
}
