import {makeWater} from './water.js?v=4'
import {flow} from './flow.js?v=3'
import {GRAVITY,every} from './motion.js?v=1'
// The water ring around the device. One render makes two layers: the far side
// sits under the page content, the near side between the device and the text.
const {sin,cos,PI,abs,max,min}=Math,tau=PI*2
const mix=(a,b,p)=>a+(b-a)*p
const smooth=(a,b,x)=>{x=max(0,min(1,(x-a)/(b-a)));return x*x*(3-2*x)}
const turned=a=>(a%tau+tau)%tau
// Same numbers as ringSpine in water.js, for hit tests and the hand-over drop.
export function ringAt(a,s){
 const t=s.time,g=s.grown
 const q=2*(a+t*.25)+1.05,crest=.5+.5*sin(q+.62*sin(q))
 let W=.017+.186*crest**1.3*(.86+.14*sin(a+.25*t+2.2))
 const from=turned(a-s.cut)-turned(s.anchor-s.cut),reach=max(.001,s.span[from<0?0:1]),away=abs(from)/reach
 const arc=Math.sqrt(max(0,1-away*away)),tip=(1-away)*reach-.13
 W=(mix(s.ball,W,g)+.055*(1-smooth(.9,1,g))*smooth(.05,.45,g)*Math.exp(-tip*tip*70))*mix(arc,1,smooth(.9,1,g))
 const curl=s.curl||0,front=(s.room||0)*smooth(-.15,.75,sin(a))
 W*=1-.42*front-min(.45,curl*1.1)*away
 const R=.72+g*(.035*sin(2*a+.5*t)+.030*sin(3*a-.6*t+1.7)+.35*(W-.07))+.30*curl*away
 const round=1-smooth(0,.3,g),ca=cos(s.anchor),sa=sin(s.anchor),m=s.turn
 const x=mix(R*cos(a),(ca-sa*from)*.72,round),y=g*(.05*sin(2*a+1-.45*t)+.03*sin(3*a+.8*t))-.13*front+curl*away*away*(1+.35*sin(a*5+t*3)),z=mix(R*sin(a),(sa+ca*from)*.72,round)
 const X=m[0]*x+m[3]*y+m[6]*z,Y=m[1]*x+m[4]*y+m[7]*z,Z=m[2]*x+m[5]*y+m[8]*z
 const w=(5-Z)/5
 return [X/w*s.scale,-Y/w*s.scale,W/w*s.scale,w,X,Y]
}
// Tilt back, then lean. Columns first, as WebGL wants it.
export function orient(tilt,lean,yaw){
 const ct=cos(tilt),st=sin(tilt),cl=cos(lean),sl=sin(lean),cy=cos(yaw),sy=sin(yaw)
 // lean(roll) * tilt(pitch) * yaw
 const pitch=[[1,0,0],[0,ct,-st],[0,st,ct]],roll=[[cl,-sl,0],[sl,cl,0],[0,0,1]],spin=[[cy,0,sy],[0,1,0],[-sy,0,cy]]
 const times=(A,B)=>A.map(r=>B[0].map((_,j)=>r.reduce((n,v,k)=>n+v*B[k][j],0)))
 const m=times(roll,times(pitch,spin))
 return new Float32Array([0,1,2].flatMap(j=>[0,1,2].map(i=>m[i][j])))
}
const tiers={
 desktop:{mesh:[576,64],bubbles:2200,spray:1500,density:1.5},
 phone:{mesh:[416,52],bubbles:800,spray:560,density:1.7},
 economy:{mesh:[384,48],bubbles:600,spray:420,density:1.5}
}
// What flow.js needs to draw the same drop as a ring that has gathered.
function seat(s){
 const [,,,w,X,Y]=ringAt(s.anchor,s),h=[cos(s.anchor),0,sin(s.anchor)],m=s.turn
 const spin=([x,y,z])=>[m[0]*x+m[3]*y+m[6]*z,m[1]*x+m[4]*y+m[7]*z,m[2]*x+m[5]*y+m[8]*z]
 return {scale:s.scale/w,level:Y,eye:[X,Y],body:new Float32Array([...spin([-h[2],0,h[0]]),...spin(h),...spin([0,1,0])])}
}
export function heroWater(back,stage){
 const front=back.cloneNode()
 front.id='near-water'
 let water,lost=false
 try{water=makeWater(back,{extra:{flow}})}catch(error){console.warn(error)}
 back.addEventListener('webglcontextlost',()=>{lost=true;still()})
 const plate=document.createElement('canvas'),pen=plate.getContext('2d')
 const forest=new Image(),devices=[0,1,2].map(i=>{const m=new Image();m.src='product-'+i+'.webp';return m})
 forest.src='woodland.webp'
 stage.append(front)
 const copy=front.getContext('2d')
 // The leaf under the travelling drop, for it to refract.
 const pane=document.createElement('canvas'),sketch=pane.getContext('2d')
 function under({sheets,x,y,size},W,H,economy){
  const n=economy||W<760?192:320,k=n/size,left=x-size/2,top=y-size/2
  if(pane.width!==n)pane.width=pane.height=n
  sketch.setTransform(1,0,0,1,0,0)
  sketch.clearRect(0,0,n,n)
  sketch.drawImage(plate,left/W*plate.width,top/H*plate.height,size/W*plate.width,size/H*plate.height,0,0,n,n)
  for(const {canvas,rect,mirrored} of sheets){
   sketch.setTransform(mirrored?-k:k,0,0,k,((mirrored?rect.left+rect.width:rect.left)-left)*k,(rect.top-top)*k)
   sketch.drawImage(canvas,0,0,rect.width,rect.height)
  }
  water.picture('device',pane);device=-1
  return [left,top,size,size]
 }
 let surroundings=false,device=-1,shown=0,swap=0
 const due=every(.06)
 // Without WebGL 2 the water is two pictures of itself.
 let pictures
 function still(){
  back.hidden=front.hidden=true
  pictures=stillWater(back,stage)
 }
 if(!water)still()
 // A small copy of the page behind the water, for it to refract.
 function compose(ribbons,W,H,view){
  const w=W>H?448:224,h=Math.round(w*H/W)
  if(plate.width!==w||plate.height!==h){plate.width=w;plate.height=h}
  pen.globalCompositeOperation='source-over'
  const k=max(w/forest.width,h/forest.height)*view.zoomed,x=w*.5-w*.043*view.pan,y=h*.5+h*.03*view.pitch
  pen.globalAlpha=1
  pen.drawImage(forest,x-forest.width*k/2,y-forest.height*k/2,forest.width*k,forest.height*k)
  pen.fillStyle='rgba(2,14,20,.40)';pen.fillRect(0,0,w,h)
  if(ribbons?.width>1){
   pen.globalCompositeOperation='screen'
   pen.globalAlpha=+ribbons.style.opacity||0
   pen.drawImage(ribbons,0,0,w,h)
  }
  water.picture('plate',plate)
 }
 const upright=new Float32Array([1,0,0,0,1,0,0,0,1])
 let scene=null
 const css=(layer,name,value)=>{if(layer.style[name]!==value)layer.style[name]=value}
 // Common to the ring and the flow: is there something to refract yet?
 function ready(s,first){
  if(lost||pictures||!forest.naturalWidth)return false
  if(!surroundings){water.picture('env',forest);surroundings=true}
  if(due(s.time,s.still||first))compose(s.ribbons,s.W,s.H,s.camera)
  return true
 }
 let flowing=false,perch=null
 return {
  // The seat of the last ring, or of the one that is about to open.
  get perch(){return perch},
  get water(){return lost||pictures?null:water},
  hideFlow(){
   if(!flowing)return
   flowing=false
   if(!shown)back.style.visibility='hidden'
  },
  // The drop and its streams, on the far canvas alone. page: the box is in
  // page coordinates and scrolls with the text.
  flow(s){
   if(!ready(s,!flowing)){this.hideFlow();return}
   const {left,top,width,height,W,H}=s
   const frame=s.leaf?under(s.leaf,W,H,s.economy):null
   const paint=water.prepare({
    width,height,time:s.time,turn:upright,x:s.x,y:s.y,scale:s.scale,
    density:min(max(1.25,devicePixelRatio),s.density,2100/width)*s.quality,
    screen:[W,H],corner:s.page?[left-scrollX,top-scrollY]:[left,top],frame:frame||[0,0,1,1],device:frame?1:0,pane:[-1,1],rest:s.rest,uniforms:s.uniforms
   },s.detail,'flow')
   paint()
   css(back,'position',s.page?'absolute':'fixed')
   css(back,'width',width+'px');css(back,'height',height+'px')
   css(back,'transform','translate3d('+left+'px,'+top+'px,0)')
   css(back,'opacity',s.opacity+'');css(back,'zIndex',s.front?(s.front===true?1000:s.front)+'':'')
   css(back,'visibility','visible');flowing=true
  },
  // Settles once the pictures it refracts are there, for pages that draw once.
  loaded:Promise.allSettled([forest,...devices].map(image=>image.decode())),
  get scene(){return scene},
  // x, y: ring center on the page. scale: pixels per unit. grown: 0 a bead at
  // the anchor angle, 1 the whole ring.
  draw(s){
   const {W,H,time,grown,opacity}=s
   const on=opacity>.002&&grown>.001
   if(s.perch)perch=seat({time,grown:0,turn:orient(s.tilt,s.lean,s.yaw),anchor:s.anchor,cut:s.cut,span:[1,1],ball:s.ball,scale:s.scale})
   if(!on){
    if(shown){front.style.visibility='hidden';if(!flowing)back.style.visibility='hidden';shown=0}
    pictures?.hide();scene=null
    return
   }
   const turn=orient(s.tilt,s.lean,s.yaw)
   const ends=[turned(s.anchor-s.cut),turned(s.cut-s.anchor)].map(e=>e*1.02*grown+s.ball/.72)
   scene={time,grown,turn,anchor:s.anchor,cut:s.cut,span:ends,ball:s.ball,scale:s.scale,x:s.x,y:s.y,curl:s.curl||0,room:s.room||0}
   if(s.pin){
    // Keep the bead under the travelling drop while the ring opens.
    const [ax,ay]=ringAt(s.anchor,scene)
    scene.x=mix(s.pin.x-ax,s.x,s.pin.hold);scene.y=mix(s.pin.y-ay,s.y,s.pin.hold)
   }
   scene.seat=perch=seat(scene)
   if(pictures){pictures.show(scene,opacity);return}
   if(!ready(s,!shown))return
   const tier=tiers[s.economy?'economy':min(W,H)<600?'phone':'desktop']
   const width=Math.ceil(s.scale*2.62),height=Math.ceil(s.scale*2.36)
   const left=Math.round(scene.x-width/2),top=Math.round(scene.y-height/2)
   // The nearest picture of the device stands in for its live 3D canvas.
   if(s.project!==device&&devices[s.project].complete&&devices[s.project].naturalWidth){
    water.picture('device',devices[s.project]);device=s.project;swap=time
   }
   const f=s.frame
   const paint=water.prepare({
    width,height,time,turn,x:scene.x-left,y:height-(scene.y-top),scale:s.scale,
    rest:s.rest,lane:s.lane,
    density:min(max(1.25,devicePixelRatio),tier.density,2100/width)*s.quality,
    screen:[W,H],corner:[left,top],frame:f?[f.left,f.top,f.width,f.height]:[0,0,1,1],
    device:f?smooth(0,.5,time-swap+(s.still?1:0))*s.solid:0,flood:smooth(.5,1,grown),
    gate:.26*(s.room||0),uniforms:{span:scene.span,anchor:s.anchor,cut:s.cut,ball:s.ball,grown,curl:scene.curl,room:scene.room,rough:max(grown,min(1,(s.curl||0)*3)),burst:s.burst??9,pullDown:GRAVITY*H/s.scale}
   },tier)
   flowing=false;css(back,'position','fixed');css(back,'zIndex','')
   if(!shown){back.style.visibility=front.style.visibility='visible';shown=1}
   paint(true)
   const w=back.width,h=back.height
   if(front.width!==w||front.height!==h){front.width=w;front.height=h}
   else copy.clearRect(0,0,w,h)
   copy.drawImage(back,0,0)
   paint(false)
   const move='translate3d('+left+'px,'+top+'px,0)'
   for(const layer of [back,front]){
    if(layer.style.width!==width+'px'){layer.style.width=width+'px';layer.style.height=height+'px'}
    layer.style.transform=move;layer.style.opacity=opacity
   }
  }
 }
}
// Pictures of the ring, for the lite page and for browsers without WebGL 2.
export function stillWater(back,stage){
 const layers=['far','near'].map(name=>{
  const m=new Image()
  m.src='ring-'+name+'.webp';m.alt='';m.className='still-water'
  m.setAttribute('aria-hidden','true')
  if(name==='far')back.before(m);else stage.append(m)
  return m
 })
 return {
  hide(){for(const m of layers)m.style.visibility='hidden'},
  show({x,y,scale,grown=1,time=0},opacity=1){
   for(const m of layers){
    m.style.visibility='visible';m.style.opacity=opacity*grown
    m.style.width=scale*2.62+'px'
    m.style.transform='translate3d('+x+'px,'+(y+scale*.012*sin(time))+'px,0) translate(-50%,-50%) scale('+(.6+.4*grown)+')'
   }
  }
 }
}
