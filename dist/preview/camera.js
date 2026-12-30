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
 const {pan,pitch,zoom}=view
 node.style.transform='translate3d('+(-4.3*pan)+'%,'+(pitch*3)+'%,0) scale('+(1.09+.23*(zoom-1))+') rotate('+(-2.5*pan)+'deg)'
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
