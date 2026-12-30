// The pond supplies the impact point and clock. Cache soft brushes and move them along a traveling wave.
export function inkFlow(footer, reduced) {
  const canvas = document.createElement('canvas')
  canvas.className = 'ink'
  canvas.setAttribute('aria-hidden','true')
  footer.prepend(canvas)
  const ctx = canvas.getContext('2d')
  const mirror = document.createElement('canvas')
  const snapshot = mirror.getContext('2d')
  const brushes = []
  const trail = []
  let width, height, lastSpread, lastFrame = -Infinity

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
    const scale = Math.min(1,720/Math.max(width,height))
    canvas.width = Math.round(width*scale)
    canvas.height = Math.round(height*scale)
    mirror.width = canvas.width
    mirror.height = canvas.height
    lastFrame = -Infinity
  }

  function flow(time) {
    const w=canvas.width, h=canvas.height, s=Math.min(w,h)
    ctx.globalCompositeOperation='source-over'
    ctx.fillStyle='#070d25'
    ctx.fillRect(0,0,w,h)
    ctx.globalCompositeOperation='lighter'
    for(let i=0;i<110;i++){
      const t=i/109
      // A full spectrum every 24 seconds, with color traveling down the strand.
      const hue = Math.round(170+155*t+(reduced?0:time*15))%360
      if(!brushes[hue]){
        const brush=document.createElement('canvas')
        brush.width=brush.height=96
        dab(brush.getContext('2d'),48,48,48,hue,1)
        brushes[hue]=brush
      }
      // Different wave speeds let the fine strand curl through the broad current.
      const phase=5*t+1+.32*Math.sin(time*.52-6*t)
      const x=w*(.5+.39*Math.sin(phase)+.045*Math.sin(11*t-time*.83))
      const y=h*(.05+.9*t+.024*Math.sin(8*t-time*.65))
      const r=s*(.10+.15*Math.cos(9*t-time*.58)**2)
      const core=x+s*.085*Math.sin(22*t-1.25*time)
      const radius=s*(.055+.012*Math.cos(16*t-time))
      ctx.globalAlpha=.108
      ctx.drawImage(brushes[hue],x-r,y-r,2*r,2*r)
      ctx.globalAlpha=.17
      ctx.drawImage(brushes[hue],core-radius,y-radius,2*radius,2*radius)
    }
    ctx.globalAlpha=1
  }

  // Mirror the current just above the shoreline. Wave displacement grows
  // toward the foreground, where the same ripple spans more screen pixels.
  function reflect(time) {
    const w=canvas.width, h=canvas.height
    const line=Math.floor(h*(width<800?.79:.73))
    const depth=h-line
    snapshot.drawImage(canvas,0,0)
    ctx.save()
    ctx.globalCompositeOperation='source-over'
    ctx.fillStyle='#06132a'
    ctx.fillRect(0,line,w,depth)
    for(let i=0;i<depth;i++){
      const z=i/depth
      const swell=Math.sin(32*z-2*time)+.55*Math.sin(73*z+time)
      const chop=Math.sin(1.74*i+3*time+2*swell)
      const dx=w*(.003+.031*z)*(swell+chop)
      const source=line-1-Math.min(line-1,Math.max(0,Math.round(i*(1.05-.25*z)+z*16*chop)))
      ctx.globalAlpha=(.69-.48*z)*(.87+.13*chop)
      ctx.drawImage(mirror,0,source,w,1,dx-w*.09,line+i,w*1.18,1)
    }
    ctx.globalAlpha=1
    const gleam=ctx.createLinearGradient(0,line,0,h)
    gleam.addColorStop(0,'#a7efff44')
    gleam.addColorStop(.1,'#84dcff10')
    gleam.addColorStop(1,'#02081b99')
    ctx.fillStyle=gleam
    ctx.fillRect(0,line,w,depth)
    ctx.fillStyle='#d2ffff50'
    ctx.fillRect(0,line,w,1)
    for(const [x,y,offset] of [[.24,.30,0],[.73,.57,1.7],[.51,.16,3.1]]){
      for(let n=0;n<3;n++){
        const phase=((time+offset+4-n*.42)%4)/4
        const r=Math.min(w*.18,105)*Math.sqrt(phase)
        ctx.globalAlpha=.6*(1-phase)**2
        ctx.strokeStyle='#c2faff'
        ctx.beginPath()
        ctx.ellipse(x*w,line+y*depth,r,r*.14,0,0,Math.PI*2)
        ctx.stroke()
      }
    }
    ctx.restore()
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
    if(!spread || document.hidden)return
    if(lastFrame!==-Infinity && (reduced || time-lastFrame<.032))return
    lastFrame=time
    flow(reduced?0:time)
    while(trail.length && time-trail[0].time>=1)trail.shift()
    for(const p of trail){
      const age=Math.max(0,time-p.time)
      dab(ctx,p.x*canvas.width,(p.y-age*.08)*canvas.height,
        (.14+.13*age)*Math.min(canvas.width,canvas.height),180+p.x*145,.29*(1-age))
    }
    reflect(reduced?0:time)
  }
}
