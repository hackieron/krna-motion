import {every} from './motion.js?v=1'
// Layer translucent filaments at different focal depths. The same scroll
// coordinate drives the broad bend and the faster currents inside it.
export function ribbons(nature,reduced,target){
 const layer=target||document.createElement('canvas')
 if(!target)layer.id='ribbons'
 layer.setAttribute('aria-hidden','true')
 if(!target)nature.after(layer)
 const c=layer.getContext('2d')
 if(!c)return ()=>{}
 // A tiny copy of the ribbons, stretched over the page, lights the forest.
 let light,cast
 if(!target){
  light=document.createElement('canvas')
  light.id='ribbon-light';light.setAttribute('aria-hidden','true')
  light.width=64;light.height=40
  nature.after(light)
  cast=light.getContext('2d')
 }
 // Reuse a small glow surface. Blur each group once, keeping fine lines sharp.
 const glow=document.createElement('canvas')
 const soft=document.createElement('canvas')
 const blur=soft.getContext('2d')
 const brush=glow.getContext('2d')
 let lastWidth,lastHeight
 let drawn=false,priorY=-1
 const due=every(.031)
 return (view,t,y,amount)=>{
  layer.style.opacity=amount
  if(light)light.style.opacity=amount*.62
  if(reduced&&drawn&&layer.clientWidth===lastWidth&&layer.clientHeight===lastHeight)return
  if(!amount||!due(t,target||reduced||Math.abs(priorY-y)>=1))return
  drawn=true;priorY=y
  const vw=target?target.clientWidth:innerWidth, vh=target?target.clientHeight:innerHeight
  lastWidth=vw;lastHeight=vh
  const economy=document.documentElement.classList.contains('economy')
  const ratio=Math.min(1.4,(economy?800:1300)/vw,(economy?660:980)/vh)
  const w=Math.round(vw*ratio),h=Math.round(vh*ratio)
  if(layer.width!==w||layer.height!==h){layer.width=w;layer.height=h}
  const scroll=reduced?0:y/vh
  const phase=scroll*.9+t*.135
  const width=Math.min(w,h*1.38)
  // Only a thin night blue between the ribbons, so the forest stays visible.
  c.globalCompositeOperation='source-over'
  if(!target)c.clearRect(0,0,w,h)
  c.fillStyle=target?'rgba(2,10,24,.72)':'rgba(2,14,38,.40)'
  c.fillRect(0,0,w,h)
  c.globalCompositeOperation='lighter'
  // Streamlines turn in and out of the plane as the camera tracks down.
  const center=.55+.17*Math.cos(scroll*1.2)+view.pan*.045
  let pen=c
  function curve(offset){
   pen.beginPath()
   for(let i=0;i<=60;i++){
    const v=i/50-.1
    const a=v*5.2+phase
    const wave=Math.sin(a+.22*Math.cos(phase*.7))
    const x=center*w+width*(.217*wave+.09*Math.sin(a*1.67+t*.22)+offset*(.088+.067*Math.sin(a*1.36+t*.34))+.022*Math.sin(a*2+offset*3-t*.32))
    pen.lineTo(x,v*h)
   }
  }
  function band(offset,thickness,alpha,rgb){
   const gradient=pen.createLinearGradient(0,0,0,h)
   for(let i=0;i<=8;i++){
    const pulse=.5+.5*Math.cos(i*1.35+offset*2+t*.53+scroll*1.3)
    gradient.addColorStop(i/8,'rgba('+rgb+','+alpha*(.17+.83*pulse)+')')
   }
   pen.lineWidth=thickness
   pen.strokeStyle=gradient
   curve(offset);pen.stroke()
  }
  const scale=Math.min(1,(economy?180:300)/Math.max(w,h))
  const gw=Math.ceil(w*scale),gh=Math.ceil(h*scale)
  if(glow.width!==gw||glow.height!==gh){
   soft.width=glow.width=gw
   soft.height=glow.height=gh
  }
  brush.setTransform(gw/w,0,0,gh/h,0,0)
  brush.globalCompositeOperation='lighter'
  pen=brush
  function composite(radius){
   blur.clearRect(0,0,gw,gh)
   blur.filter='blur('+Math.max(1,Math.round(radius*scale))+'px)'
   blur.drawImage(glow,0,0)
   c.drawImage(soft,0,0,w,h)
   brush.clearRect(0,0,w,h)
  }
  for(let i=0;i<3;i++){
   band(i-1,width*.19,.22,i===2?'116,231,124':'21,152,219')
  }
  composite(width*.044)
  if(cast){
   // Take the light from the broad bands only: smooth, and already blurred.
   cast.globalCompositeOperation='copy';cast.drawImage(soft,0,0,64,40)
   // Lean it to blue, because green leaves already push the glow to green.
   cast.globalCompositeOperation='source-atop'
   cast.fillStyle='rgba(20,110,235,.62)';cast.fillRect(0,0,64,40)
  }
  for(let i=0;i<11;i++)band(Math.sin(i*5.63),width*(.019+.011*Math.cos(i)),.155,i%3?'30,190,255':'161,248,126')
  composite(width*.009)
  pen=c
  c.filter='none'
  for(let i=0;i<(economy?14:25);i++){
   const off=Math.sin(i*2.13+.04*t)
   band(off,Math.max(.8,width*.002*(1+.62*Math.cos(i))),i%4?.12:.26,i%3?'77,205,255':'174,245,128')
  }
  return true
 }
}
