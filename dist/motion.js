// Shared motion: one clock, one gravity, a few springs, and frame pacing.
// Import it everywhere with the same ?v= or each copy gets its own clock.

// Decay toward a target. The result is the same at any refresh rate.
export const decay=(rate,dt)=>1-Math.exp(-rate*dt)

// Free fall in viewport heights per second squared. For pixels multiply by
// innerHeight, for a scene multiply by its own height.
export const GRAVITY=2.4
export const fallen=(time,speed=0)=>speed*time+.5*GRAVITY*time*time
export const fallTime=(distance,speed=0)=>(Math.sqrt(speed*speed+2*GRAVITY*Math.max(0,distance))-speed)/GRAVITY

// rate is in radians per second, damping 1 settles without overshoot.
export const springs={
 water:{rate:9,damping:.42},
 droplet:{rate:24,damping:.3},
 settle:{rate:12,damping:1}
}
// Exact solution of a damped spring, so long and short frames agree.
export function spring({rate,damping},value=0){
 return {value,velocity:0,step(target,dt){
  const x=this.value-target,v=this.velocity
  const fade=Math.exp(-damping*rate*dt)
  if(damping>=1){
   const b=v+rate*x
   this.value=target+(x+b*dt)*fade
   this.velocity=(v-rate*b*dt)*fade
  }else{
   const w=rate*Math.sqrt(1-damping*damping),b=(v+damping*rate*x)/w
   const c=Math.cos(w*dt),s=Math.sin(w*dt)
   this.value=target+(x*c+b*s)*fade
   this.velocity=(v*c-(damping*rate*b+w*x)*s)*fade
  }
  return this.value
 }}
}

// Limit slower layers to about one draw per period, picking the nearest
// frame instead of always waiting for the next one. Times are in seconds.
export function every(period){
 let last=-Infinity,seen=-Infinity
 return (time,force)=>{
  const step=Math.min(period,time-seen)
  seen=time
  if(!force&&time-last<period-step*.5)return false
  last=time
  return true
 }
}

// Draws on every nth display refresh, so frames are evenly spaced, and
// adjusts quality from late frames: slower than about 49 fps, or 26 in economy.
// Those limits sit between refresh multiples from 50 to 165 Hz.
export function makePace(){
 const window=1500,floor=.55,economyFloor=.7
 let period=1000/60,seen=-Infinity,deltas=[],slower=0
 let drawn=-Infinity,opened=0,count=0,late=0,sum=0
 // Quality that last proved too heavy is retried only after a longer wait.
 let level=1,economy=false,warm=false,calm=0,trials=0
 let blocked=2,hold=8,raised=false
 // Refresh period from the fast end of recent callbacks. Slow frames do not
 // raise it: they are load, unless they fit no multiple of the known period.
 function sample(now){
  const delta=now-seen
  if(delta<=0)return
  seen=now
  if(delta>100)return
  deltas.push(delta)
  if(deltas.length<40)return
  deltas.sort((a,b)=>a-b)
  const fast=deltas.filter(d=>d<=deltas[4]*1.35)
  const found=fast.reduce((a,b)=>a+b)/fast.length
  deltas=[]
  const ratio=found/period
  if(ratio<.94){period=found;slower=0}
  else if(ratio>1.06&&found<17.5&&Math.abs(ratio-Math.round(ratio))>.1){
   if(++slower>2){period=found;slower=0}
  }else{
   slower=0
   if(ratio<1.06)period+=(found-period)*.2
  }
 }
 // Spacing in ms that keeps at least this many frames per second.
 const spacing=fps=>period*Math.max(1,Math.floor(1000/period/fps+.08))
 function restart(now){opened=now;count=late=sum=0}
 function assess(now){
  const mean=sum/count,share=late/count
  restart(now)
  // The first window covers shader and image loading.
  if(!warm){warm=true;return}
  if(share>.2){
   calm=0
   if(raised)hold=Math.min(40,hold*2)
   raised=false;blocked=level
   const least=economy?economyFloor:floor
   if(!economy&&(mean>60||level<=least&&mean>24))enter()
   else level=Math.max(least,level-(mean>30&&!economy?.24:.12))
  }else if(share<.06){
   calm++
   const next=Math.min(1,level+.06)
   if(level<1&&calm>=(next>=blocked?hold:2)){
    if(next>=blocked)raised=true
    level=next;calm=0
   }else if(raised&&calm>3){raised=false;blocked=2;hold=8}
  }else calm=0
 }
 function enter(){
  economy=true;level=1;calm=0;trials++
  blocked=2;hold=8;raised=false
 }
 return {
  time:0,dt:1/60,
  sample,spacing,
  get period(){return period},
  // Resolution multiplier for the water passes.
  get quality(){return economy?.52*level:level},
  get economy(){return economy},
  // Economy may be switched on from outside, for few cores or a slow start.
  // Leaving is a trial, tried less often each time it fails.
  set economy(on){
   if(on===economy)return
   if(on)enter()
   else{economy=false;level=.76;calm=0}
  },
  get ready(){return economy&&level===1&&trials<5&&calm>=6*2**(trials-1)},
  // True when this refresh should draw.
  frame(now){
   sample(now)
   const elapsed=now-drawn
   const target=spacing(economy?30:60)
   if(elapsed<target-period*.5)return false
   drawn=now
   this.time=now/1000
   this.dt=Math.min(.16,elapsed*.001)
   // A gap this long is a hidden tab or an open project, not a slow frame.
   if(elapsed>1000){restart(now);return true}
   count++;sum+=elapsed
   if(elapsed>(economy?38.5:20.5))late++
   if(now-opened>=window&&count>4)assess(now)
   return true
  }
 }
}
export const pace=makePace()
