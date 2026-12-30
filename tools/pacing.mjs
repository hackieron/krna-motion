// Run the real pacing code from dist/motion.js against simulated displays.
//   node tools/pacing.mjs        exits 1 if a check fails
// A frame costs `fixed` ms plus `water` ms scaled by resolution squared, and
// the next callback comes at the first display refresh after it is finished.
import {makePace,spring,springs,fallen,fallTime,every} from '../dist/motion.js'
let failed=0
const check=(ok,text)=>{if(!ok){failed++;console.log('  FAIL',text)}}
let seed=7
const random=()=>(seed=seed*16807%2147483647)/2147483647

function oldPace(){
 let prev=-100,average=17,quality=1,adjusted=0,economy=false
 return {
  get quality(){return economy?Math.min(.52,quality):quality},
  get economy(){return economy},set economy(v){economy=v},ready:false,
  frame(now){
   const elapsed=now-prev
   if(elapsed<(economy?31:14))return false
   prev=now
   if(elapsed<600){
    average+=.045*(elapsed-average)
    if(now-adjusted>1500){
     if(average>32)economy=true
     if(average>22)quality=Math.max(.55,quality-.12)
     else if(average<18)quality=Math.min(1,quality+.06)
     adjusted=now
    }
   }
   return true
  }
 }
}
// load(seconds) gives {fixed,water}. Returns one row per drawn frame.
function run(pace,hz,seconds,load,{economy=false,jitter=.4}={}){
 const refresh=1000/(typeof hz==='number'?hz:hz(0))
 if(economy)pace.economy=true
 const rows=[]
 let time=refresh
 while(time<seconds*1000){
  const step=1000/(typeof hz==='number'?hz:hz(time/1000))
  if(pace.ready)pace.economy=false
  const now=time+(random()-.5)*2*jitter
  let cost=.4
  if(pace.frame(now)){
   const {fixed,water}=load(time/1000)
   cost=fixed+water*pace.quality**2
   rows.push({at:time/1000,quality:pace.quality,economy:pace.economy})
  }
  time+=step*Math.max(1,Math.ceil((cost-.01)/step))
 }
 return rows
}
function stats(rows,from,to){
 const r=rows.filter(x=>x.at>=from&&x.at<to),gaps=r.slice(1).map((x,i)=>(x.at-r[i].at)*1000)
 const mean=gaps.reduce((a,b)=>a+b,0)/gaps.length
 const even=gaps.filter(g=>Math.abs(g-mean)<1.5).length/gaps.length
 return {fps:1000/mean,even,quality:r.at(-1).quality,economy:r.at(-1).economy}
}
const show=s=>s.fps.toFixed(1).padStart(6)+' fps '+(s.even*100).toFixed(0).padStart(4)+'% even  quality '+s.quality.toFixed(2)+(s.economy?' economy':'')
const light=()=>({fixed:2,water:3})

console.log('Fast device, 30 s')
for(const hz of [60,75,90,120,144,165]){
 const before=stats(run(oldPace(),hz,30,light),20,30),after=stats(run(makePace(),hz,30,light),20,30)
 console.log(String(hz).padStart(4),'Hz  old',show(before),' | new',show(after))
 check(after.fps>=59&&after.even>.98&&after.quality===1&&!after.economy,hz+' Hz normal')
}
console.log('Economy cadence, before the first attempt to leave')
for(const hz of [60,75,90,120,144,165]){
 const before=stats(run(oldPace(),hz,8,light,{economy:true}),3,8),after=stats(run(makePace(),hz,8,light,{economy:true}),3,8)
 console.log(String(hz).padStart(4),'Hz  old',show(before),' | new',show(after))
 check(after.fps>=29&&after.fps<40&&after.even>.98&&after.economy,hz+' Hz economy')
}
console.log('Economy on a device that is fast enough: it leaves and recovers')
for(const hz of [60,75,90,120,144,165]){
 const s=stats(run(makePace(),hz,60,light,{economy:true}),50,60)
 console.log(String(hz).padStart(4),'Hz ',show(s))
 check(!s.economy&&s.quality===1&&s.fps>=59,hz+' Hz leaves economy')
}
console.log('Heavy load from 5 s to 20 s, then light again')
for(const hz of [60,75,90,120,144,165]){
 const rows=run(makePace(),hz,70,t=>t>5&&t<20?{fixed:3,water:1000/Math.min(hz,90)*1.5}:light())
 const during=stats(rows,14,20),after=stats(rows,60,70)
 console.log(String(hz).padStart(4),'Hz  during',show(during),' | after',show(after))
 check(during.quality<1&&during.fps>50,hz+' Hz drops under load')
 check(after.quality===1&&!after.economy&&after.fps>=59,hz+' Hz recovers')
}
console.log('Too slow at any quality, 5 minutes')
for(const hz of [60,90,120]){
 const rows=run(makePace(),hz,300,()=>({fixed:24,water:20}))
 const s=stats(rows,280,300),flips=rows.filter((r,i)=>i&&r.economy!==rows[i-1].economy).length
 console.log(String(hz).padStart(4),'Hz ',show(s),' economy changes',flips)
 check(s.economy&&s.fps>=29&&s.even>.95&&flips<=9,hz+' Hz settles in economy')
}
console.log('Load that sits between two quality steps, 5 minutes')
for(const hz of [60,90,120]){
 const rows=run(makePace(),hz,300,()=>({fixed:3,water:1000/Math.min(hz,90)*1.2}))
 const s=stats(rows,240,300),changes=rows.filter((r,i)=>i&&r.at>150&&r.quality!==rows[i-1].quality).length
 console.log(String(hz).padStart(4),'Hz ',show(s),' quality changes in the last 150 s',changes)
 check(s.even>.9&&!s.economy&&changes<=12,hz+' Hz holds steady')
}
console.log('Display changes rate at 10 s')
for(const [a,b] of [[120,60],[60,120],[144,60],[90,60],[60,165],[60,50]]){
 const s=stats(run(makePace(),t=>t<10?a:b,40,light),25,40)
 console.log((a+' to '+b).padStart(10),show(s))
 check(s.quality===1&&!s.economy&&s.even>.95,a+' to '+b)
}
{
 const rows=run(makePace(),60,40,t=>t>12&&t<12.4?{fixed:380,water:0}:light())
 check(rows.every(r=>r.quality===1&&!r.economy),'one long hitch must not lower quality')
}
console.log('Motion helpers')
for(const [name,preset] of Object.entries(springs)){
 const ends=[30,60,165].map(hz=>{const s=spring(preset,0);for(let i=0;i<Math.round(hz*.4);i++)s.step(1,1/hz);return s.value})
 check(Math.max(...ends)-Math.min(...ends)<1e-9,name+' spring depends on frame rate')
 const s=spring(preset,0);for(let i=0;i<600;i++)s.step(1,1/60);check(Math.abs(s.value-1)<1e-3,name+' settles')
}
check(Math.abs(fallen(fallTime(.7,.2),.2)-.7)<1e-9,'fall time')
for(const step of [1/60,1/75,1/90,1/60,1/72,1/82.5]){
 const due=every(.031);let n=0
 for(let i=0;i<10/step;i++)if(due(i*step))n++
 console.log('  layer limited to 31 ms, called at',(1/step).toFixed(1).padStart(5),'fps, draws',(n/10).toFixed(1),'fps')
 check(n/10>27&&n/10<39,'layer rate')
}
console.log(failed?failed+' checks failed':'All checks passed')
process.exitCode=failed?1:0
