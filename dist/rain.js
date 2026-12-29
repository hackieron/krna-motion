import {liquid} from './liquid.js'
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
let app
function loadApp(){
 app ??= import('./assets/index-water.js').then(ready)
}
function intro(){
 setTimeout(loadApp,3100)
 const box=add(document.body,'div','opening')
 box.innerHTML='<img alt="" src="rain.webp"><button>Skip intro ↗</button>'
 const shower=surface(box,'downpour')
 const start=performance.now()
 const end=event=>{
  if(event?.type==="scroll"&&scrollY<4)return
  loadApp()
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
  if(t>5)return end()
  const p=ease((t-1)/1.6)

  box.style.setProperty('--blur',12*p+'px')
  rain(shower,t*(1-.13*p),1-.7*p)
  requestAnimationFrame(draw)
 }
 requestAnimationFrame(draw)
}
if(!reduced&&!location.hash&&!scrollY)intro()
else loadApp()

function water(parent,vertical){
 try{
  const render=liquid(parent,vertical)
  if(render)return render
 }catch(error){console.warn(error)}
 const img=add(parent,'img',vertical?'fall':'current')
 img.alt=''
 img.src=texture
 img.style.objectFit='contain'
 if(!vertical)img.className='current'
 return ()=>{}
}
function start(){
 const root=$('#root'),nature=add(document.body,'div','nature')
 document.body.prepend(nature)
 const showers=surface(document.body,'showers')
 root.before(showers.canvas)
 const travel=$('.travel')
 const current=travel&&water(travel,false)
 $('.signet').src=texture
 const pool=add($('.lower'),'section','pool')
 $('#experience').before(pool)
 pool.innerHTML='<h2>Tech stack</h2><div class="poolGrid"></div>'
 const grid=$('.poolGrid'),bridge=surface(grid,'bridge')
 const icons='react typescript javascript react expo reactquery maplibre php laravel mysql postgresql redis git docker code postman claude'.split(' ')
 const items=Array.from(document.querySelectorAll('.skills p span'),(s,i)=>{
  const node=add(grid,'div','skill'+i)
  node.className='pearl'
  node.innerHTML='<i><img alt="" src="icons/'+icons[i]+'.svg"></i><span></span>'
  node.lastChild.textContent=s.textContent
  return node
 })
 const fall=water($('#experience'),true)
 const jobs=[...document.querySelectorAll('.job')]
 const sea=surface($('footer'),'impact')
 const drop=new Image();drop.src=texture
 let hit=null
 function split(t){
  const [w,h]=clear(bridge)
  const rect=grid.getBoundingClientRect()
  const p=reduced?1:ease((innerHeight*.95-rect.top)/(innerHeight*.48))
  const merge=reduced?0:ease((-rect.bottom+innerHeight*.5)/(.45*innerHeight))
  const open=p*(1-merge)
  const cy=h*(.25+p*.25+merge*.43)
  const cx=w/2
  items.forEach((n,i)=>{
   const x=n.offsetLeft+n.offsetWidth/2,y=n.offsetTop+n.firstChild.offsetHeight/2
   const f=ease(open*1.25-(i%5)*.06)
   const dx=(cx-x)*(1-f),dy=(cy-y)*(1-f)+4*sin(t*1.4+i)*f
   n.style.transform='translate('+dx+'px,'+dy+'px) scale('+(.15+.85*f)+')'
   n.style.opacity=clamp(f*4)
   n.lastChild.style.opacity=ease((f-.65)*3)
   n.firstChild.firstChild.style.opacity=ease((f-.43)*2)
   if(f>0&&f<.85){
    const length=Math.hypot(x-cx,y-cy)*f
    const neck=(1-f/.85)*Math.min(26,length*.35)
    bridge.save()
    bridge.translate(cx,cy)
    bridge.rotate(Math.atan2(y-cy,x-cx))
    bridge.beginPath()
    bridge.moveTo(0,-neck*2)
    bridge.bezierCurveTo(length*.24,0,length*.8,0,length,-neck)
    bridge.lineTo(length,neck)
    bridge.bezierCurveTo(length*.8,0,length*.24,0,0,neck*2)
    bridge.clip()
    if(drop.naturalWidth)bridge.drawImage(drop,-length*.25,-neck*3,length*1.5,neck*6)
    bridge.restore()
   }
  })
  const r=Math.min(w*.24,130)*(1-ease(open))
  if(r&&drop.naturalWidth)bridge.drawImage(drop,cx-r,cy-r,2*r,2*r)
 }
 function ocean(t){
  const [w,h]=clear(sea)
  if(hit===null&&sea.canvas.getBoundingClientRect().top<innerHeight*.38)hit=t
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
  if(age>=0&&age<.9&&drop.naturalWidth)sea.drawImage(drop,w*.7-34,(age/.9)**2*h*.74-34,68,68)
  for(let j=0;j<4;j++){
   const p=(age-.9-j*.14)/2
   if(p>0&&p<1)ring(w*.7,h*.74,p*w*.27,p)
  }
 }
 let prev=-100
 function tick(now){
  if(!reduced)requestAnimationFrame(tick)
  if(now-prev<32)return
  prev=now
  const t=reduced?0:now/1000
  if(!reduced)rain(showers,t,.44)
  if(current&&visible(travel))current(t)
  if(visible(pool))split(t)
  if(visible($('#experience'))){
   fall(t)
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
 tick(0)
 if(reduced){addEventListener('scroll',()=>tick(performance.now()));addEventListener('resize',()=>tick(performance.now()))}
}
function ready(){
 if($('.skills'))start()
 else requestAnimationFrame(ready)
}
