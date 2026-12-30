// Contact sheet of the water cursor under real mouse input, frame by frame.
//
//   node tools/cursor.js OUT.png [--path swing] [--at top] [--every 3]
//     [--columns 5] [--width 384] [--crop 480] [--hz 60] [--query ...] [--scale 1]
//
// The browser receives real mouse moves, one per frame of the fake clock of
// capture.js. at is an element and where its top sits, in viewport heights.
// crop is the size of the window around the pointer, 0 shows the whole page.
const {chromium}=require('playwright'),fs=require('fs')
const args=process.argv.slice(2),flag=(name,value)=>{const i=args.indexOf('--'+name);return i<0?value:args.splice(i,2)[1]}
const o={path:flag('path','swing'),at:flag('at','top'),every:+flag('every',3),columns:+flag('columns',5),width:+flag('width',384),crop:+flag('crop',480),hz:+flag('hz',60),query:flag('query'),scale:+flag('scale',1)}
const out=args[0]
process.argv.length=2
const {fakePage,serve,launch}=require('./capture.js')
// Waypoints: seconds, x, y. Between them the pointer eases like a hand does.
const paths={
 swing:[[0,520,560],[.7,330,250],[.9,330,250],[1.45,1010,190],[1.9,1010,190],[2.4,420,470],[3.4,420,470]],
 slow:[[0,300,600],[2,560,560],[3,560,560]],
 sharp:[[0,300,300],[.2,700,330],[.4,320,420],[.6,720,480],[.8,300,560],[2,300,560]],
 text:[[0,1000,200],[.4,900,400],[1.4,1150,470],[2.2,1150,470]],
 flick:[[0,300,560],[.15,300,560],[.35,620,600],[1,620,600]],
 water:[[0,560,560],[1,760,560],[1.6,760,560],[2.4,620,640],[2.8,620,640]],
}
const ease=x=>x*x*x*(x*(6*x-15)+10)
function position(way,t){
 for(let i=1;i<way.length;i++)if(t<way[i][0]){
  const [a,b]=[way[i-1],way[i]],k=ease((t-a[0])/(b[0]-a[0]))
  return [a[1]+(b[1]-a[1])*k,a[2]+(b[2]-a[2])*k].map(Math.round)
 }
 return way.at(-1).slice(1)
}
async function open(browser,{hz=60,query,scale=1,viewport={width:1440,height:900},before}={}){
 const page=await browser.newPage({viewport,deviceScaleFactor:scale})
 page.on('pageerror',e=>console.log(e.message))
 page.on('console',m=>{if(/error|warning/.test(m.type())&&!/GPU stall|GL Driver/.test(m.text()))console.log(m.text())})
 // One step at a time, and no heavy water passes while quick is set.
 const source='('+fakePage+')()'
 await page.addInitScript(source.replace('1000/60','1000/'+hz).replace('seconds*60','seconds*'+hz).replace('Math.max(2,','Math.max(1,').replace('i<count-2;step()','(window.quick||i<count-2);step()'))
 if(before)await page.addInitScript(before)
 const server=await serve()
 await page.goto('http://127.0.0.1:'+server.address().port+'/'+(query?'?'+query:'')+'#home',{waitUntil:'networkidle'})
 const advance=s=>page.evaluate(s=>advance(s),s)
 await page.waitForFunction(()=>document.querySelector('.flow-stage')||(advance(.05),false),null,{timeout:20000,polling:200})
 await advance(1.5)
 return {page,advance,close:()=>server.close(),go:async spot=>{
  for(let i=0;i<2;i++){
   await page.evaluate(spot=>{
    const [query,top=0]=spot.split('@')
    scrollTo({top:query==='top'?0:scrollY+document.querySelector(query).getBoundingClientRect().top-innerHeight*top,behavior:'instant'})
   },spot)
   await advance(1.5);await page.waitForTimeout(300)
  }
 }}
}
module.exports={open,position,paths,launch}
if(require.main===module)(async()=>{
 const browser=await chromium.launch(launch),{page,advance,close,go}=await open(browser,o)
 await go(o.at)
 // Frames that are not shown need no page behind the cursor.
 await page.addStyleTag({content:'html.quick body>*:not(.water-pointer){opacity:0!important}'})
 const way=paths[o.path],shots=[],end=way.at(-1)[0]
 for(let i=0;i<=end*o.hz;i++){
  const [x,y]=position(way,i/o.hz),shown=i%o.every===0
  await page.evaluate(q=>{window.quick=q;document.documentElement.classList.toggle('quick',q)},!shown)
  await page.mouse.move(x,y)
  await advance(1/o.hz)
  if(!shown)continue
  const c=o.crop,clip=c?{x:Math.max(0,Math.min(1440-c,x-c/2)),y:Math.max(0,Math.min(900-c*.75,y-c*.375)),width:c,height:c*.75}:undefined
  shots.push([(i/o.hz).toFixed(2),'data:image/png;base64,'+(await page.screenshot({clip})).toString('base64')])
 }
 const sheet=await browser.newPage({viewport:{width:o.width*o.columns,height:100}})
 await sheet.setContent('<body style="margin:0;display:grid;grid-template-columns:repeat('+o.columns+','+o.width+'px);background:#000">'+shots.map(([t,s])=>'<div style="position:relative"><img style="width:100%;display:block" src="'+s+'"><b style="position:absolute;left:6px;top:4px;color:#ff0;font:14px sans-serif">'+t+'</b></div>').join(''))
 await sheet.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())))
 fs.writeFileSync(out,await sheet.screenshot({fullPage:true}))
 await browser.close();close()
})().catch(e=>{console.error(e);process.exit(1)})
