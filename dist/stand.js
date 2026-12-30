import {decay,pace} from './motion.js?v=1'
// How the 3D device stands, and how one project hands over to the next. The
// compiled app calls early() and step() from its own render loop, and rain.js
// reads the result so that the water refracts the same device.
//
// A change of project is a short turn: the old device turns aside and fades,
// the new one turns in from the other side. It runs on the clock, so it always
// finishes, and a second change on the way continues from where it is.
const {min,max,abs,acos,cbrt,cos,PI}=Math
const LEAVE=190,ENTER=560,ANGLE=.85
const small=()=>pace.economy||min(innerWidth,innerHeight)<600
let phase=1,way=1,held=0,busy=false,asked=-1e9,early=0,side=1
export const stand={
 index:-1,light:1,
 // False before the first drawing, off screen, and when its context is lost.
 get live(){return performance.now()-asked<500&&this.index>=0},
 // True when it is too early to draw the device again. Rates that divide the
 // display's own, 30 frames per second or a little more, and every frame of
 // the water while a device turns on a large screen.
 early(elapsed){asked=performance.now();return elapsed<pace.spacing(busy&&!small()?60:30)-pace.period*.5},
 // shown: the project on screen (-1 none yet), wanted: the chosen one, dt in
 // ms, pose: the turn that scrolling gives.
 step(shown,wanted,dt,pose,canvas){
  // Between two projects the text fades with the scroll before the project
  // changes, so the device starts to turn away with it. The app's pose holds
  // how far the page is from this project.
  const chapter=+canvas.closest('[data-chapter]')?.dataset.chapter||0,off=chapter?(pose-1)/.62:0
  const near=off>0&&chapter<3||off<0&&chapter>1?min(1,max(0,(abs(off)-.2)/.3)):0,lead=phase===1&&shown===wanted?.62*near*near*(3-2*near):0
  if(lead)side=off>0?1:-1
  // phase: -1 to 0 the old device leaves, 0 to 1 the new one arrives.
  if(shown<0){shown=wanted;phase=1;held=pose}
  // The loop rests while nothing moves, so its first step has no length.
  if(!busy)dt=0
  if(shown!==wanted){
   if(phase>=0){
    // Interrupted while arriving, it leaves again from where it stands.
    if(phase<1){way=-way;phase=-acos(2*(1-phase)**3-1)/PI}
    // It goes on from the turn it had already begun.
    else{way=(wanted-shown+3)%3===1?1:-1;phase=-acos(min(1,2*early-1))/PI}
   }
   phase=min(0,phase+dt/LEAVE)
   if(phase===0)shown=wanted
  }else if(phase<1){
   if(phase<0){way=-way;phase=1-cbrt((1+cos(PI*phase))/2)}
   phase=min(1,phase+dt/ENTER)
  }
  const leaving=phase<=0&&shown!==wanted
  // Scrolling turns the device too, and jumps where the projects meet.
  held=leaving?held:phase===0?pose:held+(pose-held)*decay(14,dt/1000)
  early=leaving||phase<1?0:abs(lead-early)<.002?lead:early+(lead-early)*decay(26,dt/1000)
  const p=abs(phase),out=leaving?(1+cos(PI*p))/2:max((1-p)**3,early)
  const angle=(leaving?1:-1)*(early?-side:way)*ANGLE*out
  this.light=leaving||early?1-max(0,out*2.2-1.2)**1.5:min(1,.12+p*9)
  busy=phase<1||abs(pose-held)>.002||early!==lead
  this.index=shown
  const frame=canvas.parentNode
  if(frame)frame.style.opacity=this.light
  return {index:shown,clock:busy?0:1200,pose:held,turn:angle,open:shown?1-.10*out:1-.05*out}
 }
}
