import {ribbons} from './ribbons.js?v=6'
import {every} from './motion.js?v=1'

export function contactWave(footer,reduced){
 const scene=document.createElement('div')
 scene.className='wave-scene'
 scene.setAttribute('aria-hidden','true')
 footer.prepend(scene)
 const canvas=document.createElement('canvas')
 scene.append(canvas)
 const render=ribbons(null,reduced,canvas)
 let previousSpread
 let width,height
 const due=every(.032)
 const trail=[]
 function touch(e){
   const b=footer.getBoundingClientRect()
   trail[0]={x:(e.clientX-b.left)/b.width,y:(e.clientY-b.top)/b.height,time:performance.now()/1000}
 }
 if(!reduced){
   footer.addEventListener('pointermove',touch)
   footer.addEventListener('pointerdown',touch)
 }
  const plane=document.createElement('canvas')
  plane.className='floor'
  plane.setAttribute('aria-hidden','true')
  canvas.after(plane)
  const grid=plane.getContext('2d')
  let shade
  function floor(time){
    const w=width,h=height,top=h*(w<800?.64:.54),depth=h-top
    const scale=document.documentElement.classList.contains("economy")?1:Math.min(2,devicePixelRatio)
    if(plane.width!==Math.round(w*scale)||plane.height!==Math.round(h*scale)){
      plane.width=Math.round(w*scale)
      plane.height=Math.round(h*scale)
      grid.scale(scale,scale)
      shade=grid.createLinearGradient(0,top,0,h)
      shade.addColorStop(0,'#050a2200')
      shade.addColorStop(.38,'#050a22af')
      shade.addColorStop(1,'#02051aee')
    }
    grid.clearRect(0,0,w,h)
    grid.fillStyle=shade
    grid.fillRect(0,top,w,depth)
    const step=Math.min(63,w*.105)
    const point=trail.at(-1)
    for(let row=0;row<30;row++){
      const z=1/(1+row*.138),gap=z*step
      const y=top+depth*z
      const n=Math.ceil(w*.5/gap)
      const opacity=Math.min(1,(z-.19)*4)*Math.min(1,(1.05-z)*3)
      if(opacity<=0)continue
      const glow=grid.createLinearGradient(0,0,w,0)
      for(let j=0;j<=8;j++){
        const x=j/8
        const light=.5+.5*Math.cos(x*6.28+row*.24-time*1.1)
        glow.addColorStop(x,'hsla('+(204-46*x)+',100%,'+(68+light*22)+'%,'+opacity*(.48+.5*light)+')')
      }
      grid.fillStyle=glow
      grid.beginPath()
      for(let i=-n;i<=n;i++){
        const x=w/2+i*gap
        const pulse=point?Math.max(0,1-Math.hypot(x-w*point.x,y-h*point.y)/100)*(1-(time-point.time)):0
        const lift=z*(17*Math.sin(i*.39-time+row*.33)*Math.cos(row*.37+time*.55))
        const r=(.45+2.15*z)*(1+pulse)
        const py=y+lift-12*pulse
        grid.moveTo(x+r,py)
        grid.ellipse(x,py,r,r*(.48+.4*z),0,0,Math.PI*2)
      }
      grid.fill()
    }
  }
  // A picture of the ribbons for contact.js, or null while the last one will do.
  function paint(time){
    width=footer.clientWidth
    height=footer.clientHeight
    // With reduced motion they are drawn once, perhaps before anyone asked here.
    if(reduced){render({pan:0},time,0,1);return canvas}
    return due(time)&&render({pan:0},time,0,1)?canvas:null
  }
  return {paint,plain:(time,impact,spread)=>{ // impact: share of the height where the drop fell
    if(previousSpread!==spread){
      footer.style.setProperty('--bloom',spread)
      scene.style.maskImage=spread===1?'none':
        // It opens from the ripples, flat like them at first.
        `radial-gradient(ellipse ${spread*145}% ${spread**1.5*215}% at 50% ${impact*100}%,black 48%,transparent 100%)`
      previousSpread=spread
    }
    if(!spread||document.hidden)return
    if(reduced&&width===footer.clientWidth&&height===footer.clientHeight)return
    if(!due(time,reduced))return
    width=footer.clientWidth
    height=footer.clientHeight
    if(trail.length&&time-trail[0].time>1)trail.length=0
    render({pan:0},reduced?0:time,0,1)
    floor(reduced?0:time)
  }}
}
