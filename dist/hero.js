import {makeWater} from './water.js?v=1'
import {every} from './motion.js?v=1'
// The water ring around the device. One render makes two layers: the far side
// sits under the page content, the near side between the device and the text.
const {sin,cos,PI,abs,max,min}=Math,tau=PI*2
const mix=(a,b,p)=>a+(b-a)*p
const smooth=(a,b,x)=>{x=max(0,min(1,(x-a)/(b-a)));return x*x*(3-2*x)}
const between=(a,b)=>abs(((a-b+PI*3)%tau+tau)%tau-PI)
// Same numbers as ringSpine in water.js, for hit tests and the hand-over drop.
export function ringAt(a,s){
 const t=s.time,g=s.grown
 const q=2*(a+t*.25)+1.05,crest=.5+.5*sin(q+.62*sin(q))
 let W=.017+.186*crest**1.3*(.86+.14*sin(a+.25*t+2.2))
 const arc=Math.sqrt(max(0,1-(between(a,s.anchor)/max(.001,s.span))**2))
 W=mix(s.ball,W,g)*mix(arc,1,smooth(.72,1,g))
 const R=.72+g*(.035*sin(2*a+.5*t)+.030*sin(3*a-.6*t+1.7)+.35*(W-.07))
 const x=R*cos(a),y=g*(.05*sin(2*a+1-.45*t)+.03*sin(3*a+.8*t)),z=R*sin(a),m=s.turn
 const X=m[0]*x+m[3]*y+m[6]*z,Y=m[1]*x+m[4]*y+m[7]*z,Z=m[2]*x+m[5]*y+m[8]*z
 const w=(5-Z)/5
 return [X/w*s.scale,-Y/w*s.scale,W/w*s.scale]
}
// Tilt back, then lean. Columns first, as WebGL wants it.
function orient(tilt,lean,yaw){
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
export function heroWater(back,stage){
 const front=back.cloneNode()
 front.id='near-water'
 let water,lost=false
 try{water=makeWater(back)}catch(error){console.warn(error)}
 back.addEventListener('webglcontextlost',()=>{lost=true;still()})
 const plate=document.createElement('canvas'),pen=plate.getContext('2d')
 const forest=new Image(),devices=[0,1,2].map(i=>{const m=new Image();m.src='product-'+i+'.webp';return m})
 forest.src='woodland.webp'
 stage.append(front)
 const copy=front.getContext('2d')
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
 let scene=null
 return {
  // Settles once the pictures it refracts are there, for pages that draw once.
  loaded:Promise.allSettled([forest,...devices].map(image=>image.decode())),
  get scene(){return scene},
  // x, y: ring center on the page. scale: pixels per unit. grown: 0 a bead at
  // the anchor angle, 1 the whole ring.
  draw(s){
   const {W,H,time,grown,opacity}=s
   const on=opacity>.002&&grown>.001
   if(!on){
    if(shown){back.style.visibility=front.style.visibility='hidden';shown=0}
    pictures?.hide();scene=null
    return
   }
   const turn=orient(s.tilt,s.lean,s.yaw)
   scene={time,grown,turn,anchor:s.anchor,span:PI*1.02*grown+s.ball/.72,ball:s.ball,scale:s.scale,x:s.x,y:s.y}
   if(s.pin){
    // Keep the bead under the travelling drop while the ring opens.
    const [ax,ay]=ringAt(s.anchor,scene)
    scene.x=mix(s.pin.x-ax,s.x,s.pin.hold);scene.y=mix(s.pin.y-ay,s.y,s.pin.hold)
   }
   if(pictures){pictures.show(scene,opacity);return}
   if(lost||!forest.naturalWidth)return
   if(!surroundings){water.picture('env',forest);surroundings=true}
   const tier=tiers[s.economy?'economy':min(W,H)<600?'phone':'desktop']
   const width=Math.ceil(s.scale*2.62),height=Math.ceil(s.scale*2.36)
   const left=Math.round(scene.x-width/2),top=Math.round(scene.y-height/2)
   // The nearest picture of the device stands in for its live 3D canvas.
   if(s.project!==device&&devices[s.project].complete&&devices[s.project].naturalWidth){
    water.picture('device',devices[s.project]);device=s.project;swap=time
   }
   if(due(time,s.still||!shown))compose(s.ribbons,W,H,s.camera)
   const f=s.frame
   const paint=water.prepare({
    width,height,time,turn,x:scene.x-left,y:height-(scene.y-top),scale:s.scale,
    rest:s.rest,lane:s.lane,
    density:min(max(1.25,devicePixelRatio),tier.density,2100/width)*s.quality,
    screen:[W,H],corner:[left,top],frame:f?[f.left,f.top,f.width,f.height]:[0,0,1,1],
    device:f?smooth(0,.5,time-swap+(s.still?1:0))*s.solid:0,flood:smooth(.5,1,grown),
    uniforms:{span:scene.span,anchor:s.anchor,ball:s.ball,grown}
   },tier)
   if(!shown){back.style.visibility=front.style.visibility='visible';shown=1}
   paint(true)
   const w=back.width,h=back.height
   if(front.width!==w||front.height!==h){front.width=w;front.height=h}
   else copy.clearRect(0,0,w,h)
   copy.drawImage(back,0,0)
   paint(false)
   const css='translate3d('+left+'px,'+top+'px,0)'
   for(const layer of [back,front]){
    if(layer.style.width!==width+'px'){layer.style.width=width+'px';layer.style.height=height+'px'}
    layer.style.transform=css;layer.style.opacity=opacity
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
