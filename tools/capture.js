// Screenshot every section on desktop and phone portrait, repeatably.
//
//   node tools/capture.js OUT_DIR [--site DIR] [--only desktop|phone] [--query performance=lite] [--reduced]
//   node tools/capture.js --compare BEFORE_DIR AFTER_DIR
//
// It serves the site itself. Animation time is a fake 60 Hz clock, so two runs
// of the same code give the same images and --compare shows real differences.
// The expensive water passes are skipped except on the frame that is captured.
// Only in the test page: the software renderer name is hidden and 8 cores are
// reported, otherwise the pond and full quality would not load. rain.webp is
// replaced by its still frame because animated images ignore the fake clock.
// Nothing here measures speed. See tools/pacing.mjs for frame pacing.
const {chromium}=require('playwright')
const fs=require('fs'),http=require('http'),path=require('path')
const args=process.argv.slice(2)
const flag=name=>{const i=args.indexOf('--'+name);return i<0?undefined:args.splice(i,2)[1]}
const toggle=name=>{const i=args.indexOf('--'+name);return i>=0&&!!args.splice(i,1)}
const compare=toggle('compare'),reduced=toggle('reduced')
const site=path.resolve(flag('site')||path.join(__dirname,'../dist')),only=flag('only'),query=flag('query')
const launch={args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']}
const types={html:'text/html',js:'text/javascript',css:'text/css',svg:'image/svg+xml',webp:'image/webp',png:'image/png',jpg:'image/jpeg',woff2:'font/woff2',mp4:'video/mp4',glb:'model/gltf-binary'}

// [name, element, where its top sits in viewport heights, animation seconds]
const stops=[
 ['hero','top',0,1.2],
 ['project-1','.film',-.9,.8],
 ['project-2','.film',-1.8,.8],
 ['project-3','.film',-2.7,.8],
 ['about','#about',.15,.8],
 ['stack-lands','.flow-stage',.22,1.4],
 ['stack','.flow-stage',.16,2.6],
 ['leaf-1','#experience .leaf@0',.3,.8],
 ['leaf-2','#experience .leaf@1',.25,.8],
 ['drop-falls','footer',.12,.5],
 ['pond','footer',.12,.6],
 ['contact','footer',0,1.6],
]
const sizes={desktop:{viewport:{width:1440,height:900}},phone:{viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true}}

function fakePage(){
 const real=requestAnimationFrame.bind(window)
 let now=1000,queue=new Map(),serial=0,skip=false
 // Reduced motion draws once per event, so nothing may be skipped there.
 const animated=!matchMedia('(prefers-reduced-motion: reduce)').matches
 performance.now=()=>now
 const epoch=Date.now()
 Date.now=()=>epoch+now
 window.requestAnimationFrame=f=>{queue.set(++serial,f);return serial}
 window.cancelAnimationFrame=id=>{queue.delete(id)}
 // Loading time must not decide where the animation clock stands.
 window.advanceTo=time=>advance(Math.max(0,time-now/1000))
 const step=()=>{
  now+=1000/60
  const batch=queue;queue=new Map()
  for(const f of batch.values())try{f(now)}catch(error){reportError(error)}
 }
 // Several animation steps share one browser paint, which is the slow part.
 window.advance=async seconds=>{
  // Layers that draw every third frame need more than the last two.
  const count=Math.max(2,Math.round(seconds*60)),late=window.lateFrames||2
  for(let i=0;i<count;){
   await new Promise(real)
   do{skip=animated&&i<count-late;step();i++}while(i<count-late&&i%12)
  }
  // CSS animation runs on the browser clock, so pin it to the fake one.
  for(const a of document.getAnimations()){
   if(a.effect?.getComputedTiming().endTime===Infinity){a.pause();a.currentTime=now}
   else try{a.finish()}catch{}
  }
 }
 const P=WebGL2RenderingContext.prototype
 for(const name of ['drawArrays','drawElements','drawArraysInstanced']){
  const draw=P[name]
  P[name]=function(...a){if(!skip||!this.canvas.matches?.('#far-water,#water-body,#impact,.leaf canvas,#contact-water'))draw.apply(this,a)}
 }
 const pen=CanvasRenderingContext2D.prototype,stroke=pen.stroke
 pen.stroke=function(...a){if(!skip||!this.canvas.matches('#downpour,#showers'))stroke.apply(this,a)}
 for(const T of [P,WebGLRenderingContext.prototype]){
  const get=T.getExtension
  T.getExtension=function(name){return name==='WEBGL_debug_renderer_info'?null:get.call(this,name)}
 }
 Object.defineProperty(navigator,'hardwareConcurrency',{get:()=>8})
}
function serve(){
 return new Promise(done=>{
  const server=http.createServer((q,r)=>{
   const name=decodeURIComponent(q.url.split('?')[0]).replace(/\/$/,'/index.html')
   const file=path.join(site,name.endsWith('/rain.webp')?'/still.webp':name)
   if(!file.startsWith(site+path.sep)||!fs.existsSync(file)){r.writeHead(404).end();return}
   r.writeHead(200,{'content-type':types[file.split('.').pop()]||'application/octet-stream'})
   fs.createReadStream(file).pipe(r)
  }).listen(0,'127.0.0.1',()=>done(server))
 })
}
async function capture(base,device,out){
 const browser=await chromium.launch(launch)
 try{
 const problems=[]
 const page=await browser.newPage({...sizes[device],...(reduced?{reducedMotion:'reduce'}:{})})
 page.on('pageerror',e=>problems.push(e.message))
 page.on('console',m=>{if(/error|warning/.test(m.type())&&!/GPU stall|GL Driver Message/.test(m.text()))problems.push(m.type()+': '+m.text())})
 page.on('response',r=>{if(r.status()>399)problems.push(r.status()+' '+new URL(r.url()).pathname)})
 await page.addInitScript(fakePage)
 await page.goto(base+(query?'?'+query:''),{waitUntil:'networkidle'})
 const shot=name=>page.screenshot({path:path.join(out,device+'-'+name+'.png')})
 const advance=s=>page.evaluate(s=>advance(s),s)
 // Opening, then let it finish by itself.
 await advance(1.5);if(!reduced&&!query)await shot('00-intro')
 await page.waitForFunction(()=>document.querySelector('.flow-stage')||(advance(.05),false),null,{timeout:20000,polling:200})
 await page.evaluate(()=>advanceTo(7.2));if(!reduced&&!query)await shot('01-forming')
 await advance(1.6)
 await page.waitForTimeout(900);await page.waitForLoadState('networkidle')
 let index=2
 for(const [name,target,top,seconds] of stops){
  const y=await page.evaluate(([target,top])=>{
   if(target==='top'){scrollTo({top:0,behavior:'instant'});return 0}
   const [query,nth=0]=target.split('@')
   const el=document.querySelectorAll(query)[nth]
   if(!el)return null
   scrollTo({top:scrollY+el.getBoundingClientRect().top-innerHeight*top,behavior:'instant'})
   return scrollY
  },[target,top])
  if(y===null){problems.push('missing '+target);continue}
  await advance(.1)
  // Let observers and lazy modules answer in real time before advancing.
  await page.waitForTimeout(150)
  await page.waitForLoadState('networkidle')
  await advance(seconds)
  await shot(String(index++).padStart(2,'0')+'-'+name)
 }
 const state=await page.evaluate(()=>({html:document.documentElement.className,y:scrollY}))
 return {device,problems:[...new Set(problems)],state}
 }finally{await browser.close()}
}
async function difference(browser,a,b){
 const page=await browser.newPage()
 for(const name of fs.readdirSync(a).filter(f=>f.endsWith('.png'))){
  if(!fs.existsSync(path.join(b,name))){console.log(name,'missing');continue}
  const [one,two]=[a,b].map(d=>'data:image/png;base64,'+fs.readFileSync(path.join(d,name)).toString('base64'))
  const r=await page.evaluate(async sources=>{
   const [p,q]=await Promise.all(sources.map(async src=>{
    const i=new Image();i.src=src;await i.decode()
    const c=new OffscreenCanvas(i.width,i.height).getContext('2d');c.drawImage(i,0,0)
    return c.getImageData(0,0,i.width,i.height).data
   }))
   let sum=0,changed=0
   for(let i=0;i<p.length;i+=4){
    const d=Math.max(Math.abs(p[i]-q[i]),Math.abs(p[i+1]-q[i+1]),Math.abs(p[i+2]-q[i+2]))
    sum+=d;if(d>12)changed++
   }
   return {mean:sum/(p.length/4),changed:100*changed/(p.length/4)}
  },[one,two])
  console.log(name.padEnd(28),'mean',r.mean.toFixed(2),' changed',r.changed.toFixed(2)+'%')
 }
}
module.exports={fakePage,serve,launch,sizes}
if(require.main===module)(async()=>{
  if(compare){
   const browser=await chromium.launch()
   try{return await difference(browser,args[0],args[1])}finally{await browser.close()}
  }
  const out=args[0]
  if(!out)throw Error('Give an output directory outside the repository')
  fs.mkdirSync(out,{recursive:true})
  const server=await serve(),started=Date.now()
  const base='http://127.0.0.1:'+server.address().port+'/'
  const devices=Object.keys(sizes).filter(d=>!only||d===only)
  const results=await Promise.all(devices.map(d=>capture(base,d,out)))
  server.close()
  for(const r of results)console.log(r.device,JSON.stringify(r.state),r.problems.length?r.problems:'no console errors')
  console.log(((Date.now()-started)/1000).toFixed(0)+' s')
})().catch(e=>{console.error(e);process.exitCode=1})
