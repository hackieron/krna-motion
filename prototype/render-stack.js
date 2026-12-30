// Approved tech stack stills. Serve the repo root on port 8124 first:
//   node prototype/render-stack.js OUT_DIR
const {chromium}=require('playwright')
;(async()=>{
 const out=process.argv[2]||'.'
 const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']})
 await Promise.all(['focus','phone'].map(async m=>{
  const p=await b.newPage({viewport:m=='phone'?{width:780,height:1688}:{width:1600,height:900}})
  p.on('pageerror',e=>console.log(m,e.message))
  await p.goto('http://localhost:8124/prototype/tech-stack.html?m='+m)
  await p.waitForFunction(()=>document.title=='ok')
  const s=await p.screenshot({type:'jpeg',quality:95})
  await p.evaluate(u=>go(u),'data:image/jpeg;base64,'+s.toString('base64'))
  await p.screenshot({path:`${out}/stack-${m}.png`})
 }))
 await b.close()
})()
