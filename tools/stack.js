// Pictures of the settled streams, for lite pages and browsers without WebGL 2.
//   node tools/stack.js   -> dist/flow-wide.webp, dist/flow-tall.webp
// Run it again when the layout or the look of the streams changes.
const {chromium}=require('playwright'),fs=require('fs'),path=require('path')
process.argv.length=2
const {fakePage,serve,launch}=require('./capture.js')
;(async()=>{
 const server=await serve(),browser=await chromium.launch(launch)
 await Promise.all([['wide',{width:1600,height:1000},1],['tall',{width:460,height:1040},1.5]].map(async([name,viewport,deviceScaleFactor])=>{
  const page=await browser.newPage({viewport,deviceScaleFactor})
  await page.addInitScript(fakePage)
  await page.goto('http://127.0.0.1:'+server.address().port+'/#home',{waitUntil:'networkidle'})
  await page.waitForFunction(()=>document.querySelector('.flow-stage')||(advance(.05),false),null,{timeout:20000,polling:200})
  const go=()=>page.evaluate(()=>{scrollTo({top:scrollY+document.querySelector('.flow-stage').getBoundingClientRect().top-60,behavior:'instant'})})
  await page.evaluate(()=>advance(1));await go();await page.evaluate(()=>advance(.4));await go();await page.evaluate(()=>advance(5))
  await page.addStyleTag({content:'html,body{background:none!important}body>*:not(#far-water){visibility:hidden!important}#root *{visibility:hidden!important}'})
  const clip=await page.evaluate(()=>{const r=document.querySelector('.flow-stage').getBoundingClientRect();return {x:r.left,y:r.top,width:r.width,height:r.height}})
  const png=await page.screenshot({clip,omitBackground:true})
  const webp=await page.evaluate(async source=>{
   const i=new Image();i.src=source;await i.decode()
   const c=document.createElement('canvas');c.width=i.width;c.height=i.height;c.getContext('2d').drawImage(i,0,0)
   return c.toDataURL('image/webp',.82)
  },'data:image/png;base64,'+png.toString('base64'))
  const file=path.join(__dirname,'../dist/flow-'+name+'.webp')
  fs.writeFileSync(file,Buffer.from(webp.split(',')[1],'base64'))
  console.log(file,fs.statSync(file).size)
 }))
 await browser.close();server.close()
})().catch(e=>{console.error(e);process.exit(1)})
