// Renders the still ring for lite pages and browsers without WebGL 2.
// Usage, from dist: node ../tools/ring.js . [seconds]  -> ring-near.webp, ring-far.webp
const {chromium}=require('playwright'),{spawn}=require('child_process')
;(async()=>{const s=spawn('python3',['-m','http.server','8133','-d','.'],{stdio:'ignore'});await new Promise(r=>setTimeout(r,700))
const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']})
const p=await b.newPage();await p.goto('http://localhost:8133/hero.css');p.on('console',m=>console.log(m.text()))
const T=+process.argv[3]||8.4
const r=await p.evaluate(async T=>{const {makeWater}=await import('/water.js?x');const c=document.createElement('canvas');const w=makeWater(c)
const f=new Image;f.src='/woodland.webp';await f.decode();const pl=document.createElement('canvas');pl.width=448;pl.height=252;const g=pl.getContext('2d');g.drawImage(f,0,0,448,252);g.fillStyle='rgba(2,30,50,.45)';g.fillRect(0,0,448,252);w.picture('env',f);w.picture('plate',pl)
const q=.66,l=.12,ct=Math.cos(q),st=Math.sin(q),cl=Math.cos(l),sl=Math.sin(l)
const turn=new Float32Array([cl,sl,0,-sl*ct,cl*ct,st,sl*st,-cl*st,ct]);const S=400
const paint=w.prepare({width:1048,height:944,time:T,turn,x:524,y:472,scale:S,density:1,screen:[1600,900],corner:[500,20],frame:[0,0,1,1],device:0,uniforms:{span:[9,9],anchor:0,cut:3.14,ball:.1,grown:1}},{mesh:[576,64],bubbles:2200,spray:1500})
paint(true);const a=c.toDataURL('image/webp',.82);paint(false);return [a,c.toDataURL('image/webp',.82)]},T)
;['near','far'].forEach((n,i)=>require('fs').writeFileSync(process.argv[2]+'/ring-'+n+'.webp',Buffer.from(r[i].split(',')[1],'base64')))
await b.close();s.kill()})()
