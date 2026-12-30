// Layer translucent filaments at different focal depths. The same scroll
// coordinate drives the broad bend and the faster currents inside it.
export function ribbons(nature,reduced,target){
 const layer=target||document.createElement('canvas')
 if(!target)layer.id='ribbons'
 layer.setAttribute('aria-hidden','true')
 if(!target)nature.after(layer)
 const c=layer.getContext('2d')
 if(!c)return ()=>{}
 let previous=-1,priorY=-1
 return (view,t,y,amount)=>{
  layer.style.opacity=amount
  if(!amount||(!reduced&&t-previous<.031&&Math.abs(priorY-y)<1))return
  previous=t;priorY=y
  const vw=target?target.clientWidth:innerWidth, vh=target?target.clientHeight:innerHeight
  const ratio=Math.min(1.4,1450/vw,1080/vh)
  const w=Math.round(vw*ratio),h=Math.round(vh*ratio)
  if(layer.width!==w||layer.height!==h){layer.width=w;layer.height=h}
  const scroll=reduced?0:y/vh
  const phase=scroll*.9+t*.135
  const width=Math.min(w,h*1.38)
  c.globalCompositeOperation='source-over'
  c.fillStyle='rgba(2,10,24,.72)'
  c.fillRect(0,0,w,h)
  c.globalCompositeOperation='lighter'
  // Streamlines turn in and out of the plane as the camera tracks down.
  const center=.55+.17*Math.cos(scroll*1.2)+view.pan*.045
  function curve(offset){
   c.beginPath()
   for(let i=0;i<=60;i++){
    const v=i/50-.1
    const a=v*5.2+phase
    const wave=Math.sin(a+.22*Math.cos(phase*.7))
    const x=center*w+width*(.217*wave+.09*Math.sin(a*1.67+t*.22)+offset*(.088+.067*Math.sin(a*1.36+t*.34))+.022*Math.sin(a*2+offset*3-t*.32))
    c.lineTo(x,v*h)
   }
  }
  function band(offset,thickness,alpha,rgb){
   const gradient=c.createLinearGradient(0,0,0,h)
   for(let i=0;i<=8;i++){
    const pulse=.5+.5*Math.cos(i*1.35+offset*2+t*.53+scroll*1.3)
    gradient.addColorStop(i/8,'rgba('+rgb+','+alpha*(.17+.83*pulse)+')')
   }
   c.lineWidth=thickness
   c.strokeStyle=gradient
   curve(offset);c.stroke()
  }
  for(let i=0;i<3;i++){
   const off=i-1
   c.filter='blur('+Math.round(width*.044)+'px)'
   band(off,width*.19,.22,i===2?'116,231,124':'21,152,219')
  }
  c.filter='blur('+Math.max(2,Math.round(width*.009))+'px)'
  for(let i=0;i<11;i++)band(Math.sin(i*5.63),width*(.019+.011*Math.cos(i)),.155,i%3?'30,190,255':'161,248,126')
  c.filter='none'
  for(let i=0;i<25;i++){
   const off=Math.sin(i*2.13+.04*t)
   band(off,Math.max(.8,width*.002*(1+.62*Math.cos(i))),i%4?.12:.26,i%3?'77,205,255':'174,245,128')
  }
 }
}
