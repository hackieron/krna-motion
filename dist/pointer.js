import {controls} from './buttons.js?v=3'
// Hit test the simulated surface rather than the rectangular canvas.
function surface(s,x,y){
 const {leaf,parts,open,orbit,phase,span,view,t}=s
 let best=30,target
 function check(cx,cy,r){
  const d=Math.hypot(x-cx,y-cy),gap=d-r
  if(r<1||gap>=best)return
  best=gap
  const k=Math.min(1,(r*.73)/Math.max(.01,d))
  target={x:cx+(x-cx)*k,y:cy+(y-cy)*k,gap}
 }
 if(leaf.active)for(const pt of leaf.strip)check(...pt)
 else if(open>.02){
  for(let i=0;i<parts.length;i+=3)check(parts[i],parts[i+1],parts[i+2])
  if(open<.55)check(s.x,s.y,s.size*.4*(1-open/.55))
 }else if(orbit>.001){
  function at(a){
   const r=span*(.303+orbit*(.025*Math.sin(3*a-1.71*t)+.015*Math.sin(5*a-2.3*t)))
   return [r*Math.cos(a),r*(view.tilt*Math.sin(a)+view.bank*Math.cos(a))]
  }
  const [ox,oy]=at(phase)
  for(let i=-90;i<=90;i++){
   const a=phase+Math.PI*orbit*i/90,[dx,dy]=at(a)
   const w=span*(.036+.013*Math.sin(3*a-2.6*t)+.007*Math.cos(5*a-t))
   check(s.x+dx-ox,s.y+dy-oy,s.size*.42+(w-s.size*.42)*Math.sqrt(orbit))
  }
 }else if(s.opacity>.2)check(s.x,s.y,s.size*.41)
 if(y>s.pond&&s.pond<innerHeight)return {x,y,gap:-6}
 return target
}
export function pointerWater(reduced){
 let control,impact,scene,x=0,y=0,join=0,last=0,frame=0,dx=0,dy=0
 const noop={kick:()=>0,update:()=>{}}
 if(reduced)return noop
 const root=document.documentElement
 const canvas=document.createElement('canvas')
 canvas.id='water-pointer'
 canvas.setAttribute('aria-hidden','true')
 const c=canvas.getContext('2d')
 if(!c)return noop
 canvas.width=canvas.height=288
 c.scale(2,2)
 document.body.append(canvas)
 const fine=matchMedia('(any-pointer:fine)')
 function hide(){
  root.classList.remove('water-mouse')
  canvas.hidden=true
  join=0
  cancelAnimationFrame(frame);frame=0
 }
 hide()
 function paint(now){
  const dt=Math.min(.06,(now-last)*.001)
  last=now
  const q=control?.isConnected?{x,y,gap:-8}:scene&&surface(scene,x,y)
  const goal=q?Math.max(0,Math.min(1,(24-q.gap)/24)):0
  join+=(goal-join)*(1-Math.exp(-dt*21))
  if(q){dx=q.x-x;dy=q.y-y}
  const view=scene?.view
  const tint=view?.tint||0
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
  frame=requestAnimationFrame(paint)
 }
 addEventListener('pointermove',e=>{
  if(e.pointerType!=='mouse'||!fine.matches||e.target.closest?.('input,textarea,[contenteditable],dialog,video,.viewer'))return hide()
  control=e.target.closest?.(controls)
  x=e.clientX;y=e.clientY
  canvas.style.transform='translate3d('+(x-72)+'px,'+(y-72)+'px,0)'
  canvas.hidden=false
  root.classList.add('water-mouse')
  if(!frame)frame=requestAnimationFrame(paint)
 },{passive:true})
 addEventListener('pointerout',e=>{if(!e.relatedTarget)hide()})
 addEventListener('blur',hide)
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
  for(const el of document.querySelectorAll('nav a,main h2,.role-copy>*,.pearl i,.stack-line,footer a,button')){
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
  canvas.style.filter=s.view.tint<.01?'grayscale(1)':'none'
 },kick:(r,t)=>{
  if(!impact)return 0
  const dt=t-impact.time-Math.hypot(r.left+r.width*.5-impact.x,r.top+r.height*.5-impact.y)/1900
  return dt>0&&dt<1.4?Math.sin(dt*19)*Math.exp(-dt*3.4):0
 }}
}
