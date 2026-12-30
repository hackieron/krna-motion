// Usage: python3 -m http.server 8124 (from the repo root), then
// node prototype/render.js OUT_DIR 2 8      -> one still per time in seconds
const {chromium}=require('playwright')
const [,,out,...times]=process.argv
;(async()=>{
 const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']})
 const p=await b.newPage({viewport:{width:1600,height:900}})
 p.on('pageerror',e=>console.log(e.message))
 await p.goto('http://localhost:8124/prototype/hero.html?k=1&aa=4')
 await p.waitForFunction(()=>document.title==='ok',null,{timeout:15000})
 const shot=async()=>'data:image/jpeg;base64,'+(await p.screenshot({type:'jpeg',quality:95})).toString('base64')
 for(const s of times){
  const t=+s
  await p.evaluate(t=>{rib(t);document.body.className='hide nocard'},t)
  const behind=await shot()
  await p.evaluate(()=>{document.body.className='hide'})
  const front=await shot()
  await p.evaluate(([a,b,t])=>water(a,b,t),[behind,front,t])
  await p.evaluate(t=>{document.body.className='';vt=5000+t*1000;return new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(r))))},t)
  await p.screenshot({path:`${out}/hero_${s}.png`})
 }
 await b.close()
})()
