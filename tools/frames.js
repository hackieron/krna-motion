// Contact sheet of a movement, frame by frame, on the fake clock of capture.js.
//
//   node tools/frames.js OUT.png --from '#about@.2' --to '.flow-stage@.2'
//     [--device phone] [--settle 2] [--every .1] [--count 16] [--columns 4]
//     [--click SELECTOR] [--glide .6] [--width 480] [--query performance=lite]
//     [--site DIR]
//   node tools/frames.js OUT.png --intro 0 [--skip 1.5] [--every .25] ...
//
// from, to: an element and where its top sits, in viewport heights. "top" is
// the top of the page. glide spreads the scroll over so many seconds instead
// of jumping. click presses something instead of, or after, scrolling.
// intro starts at so many seconds into the opening, skip scrolls at a time.
const {chromium}=require('playwright'),fs=require('fs')
const args=process.argv.slice(2),flag=(name,value)=>{const i=args.indexOf('--'+name);return i<0?value:args.splice(i,2)[1]}
const o={from:flag('from','top'),to:flag('to'),device:flag('device','desktop'),settle:+flag('settle',2),every:+flag('every',.1),count:+flag('count',16),columns:+flag('columns',4),click:flag('click'),glide:+flag('glide',0),width:+flag('width',480),query:flag('query'),intro:flag('intro'),skip:flag('skip'),site:flag('site')}
const out=args[0]
process.argv.length=2
if(o.site)process.argv.push('--site',o.site)
const {fakePage,serve,launch,sizes}=require('./capture.js')
;(async()=>{
 const server=await serve(),browser=await chromium.launch(launch)
 const page=await browser.newPage({...sizes[o.device],deviceScaleFactor:1})
 page.on('pageerror',e=>console.log(e.message))
 page.on('console',m=>{if(/error|warning/.test(m.type())&&!/GPU stall|GL Driver/.test(m.text()))console.log(m.text())})
 await page.addInitScript(fakePage)
 await page.goto('http://127.0.0.1:'+server.address().port+'/'+(o.query?'?'+o.query:'')+(o.intro===undefined?'#home':''),{waitUntil:'networkidle'})
 const advance=s=>page.evaluate(s=>advance(s),s)
 await page.waitForFunction(()=>document.querySelector('.flow-stage')||(advance(.05),false),null,{timeout:20000,polling:200})
 const find=spot=>page.evaluate(spot=>{
  const [query,top=0]=spot.split('@')
  return query==='top'?0:scrollY+document.querySelector(query).getBoundingClientRect().top-innerHeight*top
 },spot)
 const go=y=>page.evaluate(y=>scrollTo({top:y,behavior:'instant'}),y)
 const shots=[],shoot=async()=>shots.push('data:image/jpeg;base64,'+(await page.screenshot({type:'jpeg',quality:90})).toString('base64'))
 if(o.intro!==undefined){
  // Let the pictures arrive, then count from where the opening says it is.
  await page.waitForTimeout(600)
  const began=await page.evaluate(()=>window.openedAt||1)
  const to=s=>page.evaluate(s=>advanceTo(s),began+s)
  let skipped=o.skip===undefined
  for(let i=0;i<o.count;i++){
   const s=+o.intro+i*o.every
   if(!skipped&&s>+o.skip){skipped=true;await go(90)}
   await to(s);await shoot()
  }
 }else{
 await advance(1);let a=await find(o.from);await go(a);await advance(.3);await page.waitForTimeout(400);await page.waitForLoadState('networkidle')
 a=await find(o.from);await go(a);await advance(o.settle)
 const b=o.to?await find(o.to):a
 for(let i=0;i<o.count;i++){
  if(i>0){
   if(o.glide)await go(a+(b-a)*Math.min(1,i*o.every/o.glide));else if(i===1)await go(b)
   if(i===1&&o.click)await page.evaluate(q=>document.querySelector(q).click(),o.click)
   await advance(o.every)
  }
  await shoot()
 }
 }
 const sheet=await browser.newPage({viewport:{width:o.width*o.columns,height:100}})
 await sheet.setContent('<body style="margin:0;display:grid;grid-template-columns:repeat('+o.columns+','+o.width+'px);background:#000">'+shots.map((s,i)=>'<div style="position:relative"><img style="width:100%;display:block" src="'+s+'"><b style="position:absolute;left:6px;top:4px;color:#ff0;font:14px sans-serif">'+(i*o.every).toFixed(2)+'</b></div>').join(''))
 await sheet.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())))
 fs.writeFileSync(out,await sheet.screenshot({fullPage:true}))
 await browser.close();server.close()
})().catch(e=>{console.error(e);process.exit(1)})
