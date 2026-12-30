// A full revolution around the falling bead, followed by shorter arcs
// between compositions. Scroll drives the same path in either direction.
const {sin,cos,PI}=Math
const clamp=x=>Math.max(0,Math.min(1,x))
const ease=x=>clamp(x)**2*(3-2*clamp(x))
const pulse=x=>sin(PI*clamp(x))**2
export function camera(t,release,path,enter,leave,arrival,flight,coast,age,reduced){
 if(reduced)return {yaw:0,pitch:0,zoom:1,bank:-.16,tilt:.81,macro:0,pan:0,pond:1}
 const turn=ease((t-.74)/4.96), macro=pulse(turn)
 const a=pulse((t-5.25)/2.15),b=pulse(release),c=pulse(path),d=pulse(enter),e=pulse(leave),f=pulse(arrival),g=pulse(flight),h=pulse(coast)
 const yaw=turn*2*PI+.82*a-1.2*b+.94*c-.54*d+.75*e-.74*f+1.65*g-.8*h
 const pitch=.71*sin(turn*2*PI)-.49*a+.75*b-.34*c+1.13*d-.71*e+.51*f-.61*g+.88*h
 const zoom=1+.26*a+.33*b+.29*c+.52*d+.39*e+.42*f+.86*g+.47*h
 const pond=1+.18*ease((age+.82)/.82)*(1-ease(age/1.38))
 return {yaw,pitch,zoom,macro,pond,pan:sin(yaw),bank:-.16+.27*sin(yaw),tilt:.81-.37*a+.17*b}
}
export function frameForest(node,view){
 const {pan,pitch,zoom,closeup}=view
 node.style.transform='translate3d('+(-(4.3+5*closeup)*pan)+'%,'+(pitch*(3+5*closeup))+'%,0) scale('+(1.09+.23*(zoom-1)+.64*closeup)+') rotate('+(-(2.5+9*closeup)*pan)+'deg)'
}

// The projects use the order in the existing theater carousel.
const palettes=[
 [[.49,.98,.76],[.012,.38,.24]],
 [[1.,.81,.52],[.94,.26,.045]],
 [[.84,.74,1.],[.39,.16,.73]],
 [[.31,.84,.98],[.016,.31,.64]]
]
export function projectView(stage,reduced){
 let prior,transition=-10,colors
 return (view,time,orbit,open,dt)=>{
  const index=stage?.classList.contains('color-1')?1:stage?.classList.contains('color-2')?2:0
  const key=index+':'+stage?.dataset.chapter
  if(prior&&prior!==key)transition=time
  prior=key
  const target=palettes[open>0?3:index]
  if(!colors||reduced||!orbit)colors=target.map(c=>c.slice())
  const blend=1-Math.exp(-5*dt)
  for(let i=0;i<2;i++)for(let j=0;j<3;j++)colors[i][j]+=(target[i][j]-colors[i][j])*blend
  ;[view.shallow,view.deep]=colors
  view.tint=Math.max(orbit,open)
  if(reduced)return
  const cut=pulse((time-transition)/1.54)*orbit
  const dir=index===1?-1:1
  view.yaw+=dir*1.25*cut
  view.pitch+=cut*(index===2 ? .89:-.62)
  view.pan=sin(view.yaw)
  view.bank+=dir*.29*cut
  view.tilt+=(index===2 ? .18:-.37)*cut
  view.zoom+=cut*.26
 }
}

// The scroll position selects a crossing. A short, independent camera
// move can finish even if the user stops on that exact scroll position.
export function crossings(root,stage,reduced){
 let last,previousY=scrollY,start=-10,heading=1,kind=0,previousChapter,manual=false
 let prevTime,scrollSign=1,touch
 const buttons='.reel button:not(.playback)'
 stage?.addEventListener('click',event=>{if(event.target.closest(buttons))manual=true})
 stage?.addEventListener('touchstart',event=>{
  if(event.target.closest('.focus-project'))touch=event.touches[0]
 },{passive:true})
 stage?.addEventListener('touchend',event=>{
  if(!touch)return
  const dx=event.changedTouches[0].clientX-touch.clientX
  if(Math.abs(dx)>40&&Math.abs(dx)>Math.abs(event.changedTouches[0].clientY-touch.clientY))manual=true
  touch=null
 },{passive:true})
 stage?.addEventListener('keydown',event=>{if(event.key.startsWith('Arrow'))manual=true})
 const idle={focus:0,drive:0,hide:0,x:.5,y:.5,zoom:0,turn:0,rise:0,bank:0}
 let applied=false
 function reset(){
  if(applied){
   root.style.removeProperty('opacity')
   root.style.removeProperty('pointer-events')
   applied=false
  }
  return idle
 }
 return (t,blocked,release,approach,leave,flight,coast)=>{
  if(reduced)return idle
  const chapter=Number(stage?.dataset.chapter||0)
  const gates=[release,approach,leave,flight,coast]
  const points=[.31,.52,.38,.16,.06]
  const moving=scrollY-previousY
  if(moving)scrollSign=Math.sign(moving)
  const first=!last
  let trigger=-1
  if(first)last=gates.map((v,i)=>v>=points[i])
  gates.forEach((v,i)=>{
   const pad=i===4 ? .04:.105
   if(v>points[i]+pad&&!last[i]||v<points[i]-pad&&last[i]){
    last[i]=!last[i]
    trigger=i+1
   }
  })
  const switched=previousChapter!==undefined&&chapter!==previousChapter
  previousChapter=chapter
  if(blocked||first||t-prevTime>1.5){
   start=-10
  }else if((switched||trigger!==-1||manual)&&t-start>1.48){
   heading=scrollSign
   kind=trigger<0?0:trigger
   start=t
  }
  manual=false
  if(moving)previousY=scrollY
  prevTime=t
  if(t-start>1.46)return reset()
  const elapsed=t-start
  const p=clamp(elapsed/(kind===0?1.12:1.42))
  if(p>=1)return reset()
  const focus=ease(p/.34)*ease((1-p)/.36)
  const hide=ease(p/.29)*ease((1-p)/.31)
  const drive=pulse(p)
  const dir=heading*(kind%2?-1:1)
  const sweep=dir*(p-.5)*PI
  const high=kind===2||kind===5
  const travel=kind===4 ? .115:.17
  const lift=kind===4 ? .22:high?-.10:.10
  root.style.opacity=1-hide
  root.style.pointerEvents=hide>.68?'none':''
  applied=true
  return {
   active:true,focus,hide,drive,
   x:.5+dir*travel*sin((p-.5)*PI*1.65),y:.5+lift*sin(2*PI*(p-.5))+.08*heading*(p-.5),
   zoom:(kind===0 ? .62:kind===5 ? .87:.78)*drive,
   turn:sweep*1.64*focus,rise:(high?1.13:-.72)*sin(PI*p)*focus,
   bank:dir*(high?-1:1)*.24*sin(2*PI*p)*focus
  }
 }
}
