// The pond supplies the impact point and clock. Cache the ribbon between interactions.
export function inkFlow(footer, reduced) {
  const canvas = document.createElement('canvas')
  canvas.className = 'ink'
  canvas.setAttribute('aria-hidden','true')
  footer.prepend(canvas)
  const ctx = canvas.getContext('2d')
  const ribbon = document.createElement('canvas')
  const paint = ribbon.getContext('2d')
  const trail = []
  let width, height, lastSpread, active = false

  function dab(c,x,y,r,hue,alpha) {
    const g = c.createRadialGradient(x,y,0,x,y,r)
    g.addColorStop(0,`hsla(${hue},95%,58%,${alpha})`)
    g.addColorStop(1,`hsla(${hue},95%,58%,0)`)
    c.fillStyle = g
    c.fillRect(x-r,y-r,2*r,2*r)
  }

  function resize() {
    width = footer.clientWidth
    height = footer.clientHeight
    const scale = Math.min(1,1100/Math.max(width,height))
    const w = ribbon.width = canvas.width = Math.round(width*scale)
    const h = ribbon.height = canvas.height = Math.round(height*scale)
    const s = Math.min(w,h)
    paint.fillStyle = '#070d25'
    paint.fillRect(0,0,w,h)
    paint.globalCompositeOperation = 'lighter'
    for(let i=0;i<110;i++){
      const t=i/109, x=w*(.5+.42*Math.sin(5*t+1)), y=h*(.05+.9*t)
      dab(paint,x,y,s*(.10+.15*Math.cos(9*t)**2),170+155*t,.108)
      dab(paint,x+s*.085*Math.sin(22*t),y,s*.055,175+150*t,.17)
    }
    active = true
  }

  if(!reduced){
    function touch(e) {
      const box=footer.getBoundingClientRect(), time=performance.now()/1000
      if(trail.length && time-trail[trail.length-1].time<.028)return
      trail.push({x:(e.clientX-box.left)/box.width,y:(e.clientY-box.top)/box.height,time})
      if(trail.length>12)trail.shift()
    }
    footer.addEventListener('pointermove',touch)
    footer.addEventListener('pointerdown',touch)
  }

  return (time,impact,spread)=>{
    if(width!==footer.clientWidth || height!==footer.clientHeight)resize()
    if(lastSpread!==spread){
      footer.style.setProperty('--bloom',spread)
      canvas.style.maskImage=spread===1?'none':
        `radial-gradient(circle at 50% ${impact*100}%,black ${spread*100}%,transparent ${spread*125}%)`
      lastSpread=spread
    }
    if(!active && !trail.length)return
    ctx.globalCompositeOperation='source-over'
    ctx.drawImage(ribbon,0,0)
    ctx.globalCompositeOperation='lighter'
    while(trail.length && time-trail[0].time>=1)trail.shift()
    for(const p of trail){
      const age=Math.max(0,time-p.time)
      dab(ctx,p.x*canvas.width,(p.y-age*.08)*canvas.height,
        (.14+.13*age)*Math.min(canvas.width,canvas.height),180+p.x*145,.29*(1-age))
    }
    active=trail.length>0
  }
}
