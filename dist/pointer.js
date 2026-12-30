import {makeSlosh} from './slosh.js?v=1'
import {decay,pace} from './motion.js?v=1'
import {controls} from './buttons.js?v=3'
import {ringAt} from './hero.js?v=4'
// Hit test the simulated surface rather than the rectangular canvas.
function surface(s,x,y){
 const {leaf,strips,ring}=s
 let best=30,target
 function check(cx,cy,r){
  const d=Math.hypot(x-cx,y-cy),gap=d-r
  if(r<1||gap>=best)return
  best=gap
  const k=Math.min(1,(r*.73)/Math.max(.01,d))
  target={x:cx+(x-cx)*k,y:cy+(y-cy)*k,gap}
 }
 if(leaf.active)for(const pt of leaf.strip)check(...pt)
 else if(ring){
  for(let i=0;i<150;i++){
   const [cx,cy,r]=ringAt(i/150*Math.PI*2,ring)
   check(ring.x+cx,ring.y+cy,r)
  }
 }else if(s.opacity>.2)for(const pt of strips)check(...pt)
 if(s.sheet&&x>s.sheet.left&&x<s.sheet.right&&y>s.sheet.top&&y<s.sheet.bottom)return {x,y,gap:-6}
 if(y>s.pond&&s.pond<innerHeight)return {x,y,gap:-6}
 return target
}
// The normal cursor stays over these.
const plain='input,textarea,[contenteditable],dialog,video,.viewer,.dive'
// How much to hold back for reading: fully over paragraphs, partly over links.
function quiet(node){
 const text=node?.closest?.('p,li,dd,blockquote,figcaption,.flow-panel')
 if(text&&(text.matches('.flow-panel')||text.textContent.trim().length>40))return 1
 return node?.closest?.('a,button,label')?.matches(':not(.focus-project)')?.5:0
}
// The simple drop, for browsers without WebGL 2 or while its context is lost.
function simple(canvas){
 const c=canvas.getContext('2d')
 if(!c)return
 canvas.width=canvas.height=288
 c.scale(2,2)
 return ({x,y,dx,dy,join,view})=>{
  canvas.style.transform='translate3d('+(x-72)+'px,'+(y-72)+'px,0)'
  const tint=view?.tint||0
  canvas.style.filter=tint<.01?'grayscale(1)':'none'
  const rgb=(color,grey)=>color.map(v=>Math.round(grey*(1-tint)+v*255*tint)).join(',')
  const light=rgb(view?.shallow||[1,1,1],232)
  const dark=rgb(view?.deep||[1,1,1],74)
  c.clearRect(0,0,144,144)
  c.save();c.translate(72,72)
  if(join>.02){
   c.save()
   c.rotate(Math.atan2(dy,dx))
   const d=Math.min(53,Math.hypot(dx,dy)),w=6*join
   c.beginPath()
   c.moveTo(0,-w)
   c.bezierCurveTo(d*.4,0,d*.67,0,d,-w*1.25)
   c.lineTo(d,w*1.25)
   c.bezierCurveTo(d*.67,0,d*.4,0,0,w)
   c.closePath()
   c.fillStyle='rgba('+light+','+join*.65+')'
   c.fill()
   c.restore()
   c.beginPath();c.arc(dx,dy,10+join*5,0,Math.PI*2)
   c.strokeStyle='rgba('+light+','+(.65*Math.sin(join*Math.PI))+')'
   c.stroke()
  }
  c.translate(dx*join,dy*join)
  c.scale(1-.72*join,1-.72*join)
  const g=c.createRadialGradient(-3,-4,0,0,0,9)
  ;['#fff','rgba('+light+',.88)','rgba('+dark+','+(.17+.5*tint)+')','rgba('+dark+',.8)','rgba('+light+',.95)'].forEach((v,i)=>g.addColorStop([0,.18,.54,.81,1][i],v))
  c.shadowColor='#001a31';c.shadowBlur=6
  c.beginPath();c.arc(0,0,9,0,Math.PI*2)
  c.fillStyle=g;c.fill()
  c.strokeStyle='rgba('+light+',.94)';c.lineWidth=.85;c.stroke()
  c.restore()
 }
}
export function pointerWater(reduced){
 let control,impact,scene,x=0,y=0,frame=0,last=0,moved=0,here=false
 // join: 0 free, 1 inside other water. calm: 1 over text. They follow goals.
 let join=0,goal=0,gap=30,dx=0,dy=0,calm=0,hush=0,idle=1,tint=0
 // Look again at what is under a still pointer until this time.
 let look=0,looked=0
 const noop={kick:()=>0,update:()=>{}}
 if(reduced)return noop
 const root=document.documentElement
 const fine=matchMedia('(any-pointer:fine)')
 function layer(id){
  const canvas=document.createElement('canvas')
  canvas.id=id;canvas.className='water-pointer'
  canvas.setAttribute('aria-hidden','true')
  document.body.append(canvas)
  return canvas
 }
 // Both are made at the first mouse move, so touch devices never pay.
 let slosh,drop,sloshLayer,dropLayer
 function make(){
  sloshLayer=layer('water-pointer')
  slosh=makeSlosh(sloshLayer)
  if(!slosh){sloshLayer.remove();fallback();return}
  // A resting drop has to notice that its picture is gone, or back.
  for(const kind of ['lost','restored'])sloshLayer.addEventListener('webglcontext'+kind,wake)
 }
 function fallback(){
  if(drop!==undefined)return
  dropLayer=layer('water-drop')
  drop=simple(dropLayer)||null
 }
 function hide(){
  if(!here&&!frame)return
  here=false
  root.classList.remove('water-mouse')
  cancelAnimationFrame(frame);frame=0
 }
 const colour=()=>document.getElementById('opening')?Math.min(1,(scene?.view.tint||0)*3):1
 function begin(){
  // A fresh arrival: nothing carries over from where the pointer left.
  join=0;gap=30;calm=hush;idle=1;last=0;tint=colour()
  slosh?.reset()
  here=true
 }
 function wake(){if(here&&!frame)frame=requestAnimationFrame(paint)}
 function settleOn(node){
  if(node?.closest?.(plain)){hide();return false}
  control=node?.closest?.(controls)
  hush=quiet(node)
  return true
 }
 function reach(){
  const q=control?.isConnected?{x,y,gap:-8}:scene&&surface(scene,x,y)
  goal=q?Math.max(0,Math.min(1,(24-q.gap)/24)):0
  return q
 }
 function paint(now){
  frame=0
  if(!here)return
  pace.sample(now)
  // Every refresh up to 165 Hz, since this stands in for the real cursor.
  if(last&&now-last<pace.spacing(pace.economy?60:90)-pace.period*.5){wake();return}
  const elapsed=last?(now-last)*.001:1/60
  last=now
  const dt=Math.min(.06,elapsed)
  const q=reach()
  join+=(goal-join)*decay(21,dt)
  // Quick to calm down, slow to start again, so gaps between lines stay calm.
  calm+=(hush-calm)*decay(hush>calm?14:2.5,dt)
  // Colourless like the rain during the opening, coloured ever after.
  tint+=(colour()-tint)*decay(5,dt)
  if(q){const k=join<.05?1:decay(30,dt);dx+=(q.x-x-dx)*k;dy+=(q.y-y-dy)*k;gap+=(q.gap-gap)*k}
  // At rest the slow wobble dies down, then drawing stops.
  idle=now-moved<1400?idle+(1-idle)*decay(6,dt):idle*Math.exp(-2.2*dt)
  const live=slosh?.ready(),state={x,y,dx,dy,join,view:scene?.view}
  if(!live&&slosh?.lost)fallback()
  const lively=live||drop
  if(live){
   const l=Math.hypot(dx,dy)||1,far=Math.max(0,gap)+3
   const busy=slosh.step({x,y,dt:elapsed,idle,calm,join:control?1:join,shrink:control?.66:.46,tint,
    // A bulge on the other water that a neck grows from, gone once inside.
    reach:join>.02&&join<.98&&!control?{x:x+dx/l*far,y:y+dy/l*far,r:9*Math.min(1,join*3)*Math.sqrt(1-join),pinch:.8*(1-join)}:null,
    sharp:Math.max(.75,Math.min(1.5,devicePixelRatio||1)*Math.min(1,Math.ceil(pace.quality*5)/5)),most:pace.economy?12:24})
   if(!busy&&idle<.02&&Math.abs(goal-join)<.004&&(goal<=0||goal>=1)&&Math.abs(hush-calm)<.004)return rest()
  }else if(drop)drop(state)
  if(lively){
   sloshLayer.hidden=!live
   if(dropLayer)dropLayer.hidden=!!live
   root.classList.add('water-mouse')
  }else root.classList.remove('water-mouse')
  // Without a drop to draw, the normal cursor stays.
  if(drop===null&&(!slosh||slosh.lost))return
  if(!live&&drop&&!join&&!goal&&now-moved>200)return rest()
  wake()
 }
 function rest(){last=0}
 addEventListener('pointermove',e=>{
  if(e.pointerType!=='mouse'||!fine.matches)return hide()
  if(!settleOn(e.target))return
  if(!slosh&&drop===undefined)make()
  x=e.clientX;y=e.clientY
  moved=performance.now()
  if(!here)begin()
  wake()
 },{passive:true})
 addEventListener('pointerout',e=>{if(!e.relatedTarget)hide()})
 addEventListener('blur',hide)
 document.addEventListener('visibilitychange',()=>{if(document.hidden)hide()})
 // Scrolling and clicks change what is under a still pointer.
 for(const kind of ['scroll','click'])addEventListener(kind,()=>{look=performance.now()+1500},{passive:true,capture:true})
 addEventListener('pointerdown',e=>{
  if(e.button!==0)return
  const x=e.clientX,y=e.clientY
  impact={x,y,time:performance.now()*.001}
  for(let i=0;i<2;i++){
   const wave=document.createElement('i')
   wave.className='click-wave'
   const view=scene?.view
   const tone=view?.tint>.05?view.shallow.map(x=>Math.round(x*255)).join(','):'230,240,238'
   wave.style.borderColor='rgba('+tone+',.76)'
   wave.style.boxShadow='0 0 7px rgba('+tone+',.3),inset 0 0 9px rgba('+tone+',.26)'
   wave.style.left=x+'px';wave.style.top=y+'px'
   wave.style.animationDelay=i*100+'ms'
   document.body.append(wave)
   setTimeout(()=>wave.remove(),1100)
  }
  for(const el of document.querySelectorAll('nav a,main h2,.role-copy>*,.flow-stage li i,.flow-tools li,.stack-line,footer a,button')){
   const r=el.getBoundingClientRect()
   if(r.bottom<0||r.top>innerHeight||!r.width)continue
   const a=r.left+r.width/2-x,b=r.top+r.height/2-y,d=Math.hypot(a,b)
   if(d>480)continue
   const force=(1-d/480)*9/Math.max(1,d)
   el.animate([{translate:'0 0'},{translate:a*force+'px '+b*force+'px',offset:.25},{translate:-a*force*.34+'px '+(-b*force*.34)+'px',offset:.61},{translate:'0 0'}],{delay:d*.52,duration:535,easing:'ease-out'})
  }
 },{passive:true})
 return {update:s=>{
  scene=s
  if(!here)return
  const now=performance.now()
  if(now-looked<120)return
  looked=now
  if(now<look&&!settleOn(document.elementFromPoint(x,y)))return
  // The water moves by itself, so a resting drop may have to join it.
  if(!frame){
   reach()
   if(Math.abs(goal-join)>.01||hush!==calm&&Math.abs(hush-calm)>.01)wake()
  }
 },kick:(r,t)=>{
  if(!impact)return 0
  const dt=t-impact.time-Math.hypot(r.left+r.width*.5-impact.x,r.top+r.height*.5-impact.y)/1900
  return dt>0&&dt<1.4?Math.sin(dt*19)*Math.exp(-dt*3.4):0
 }}
}
