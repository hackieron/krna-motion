// Behaviour checks of the contact section. The form service is always mocked:
// a real submission would email the owner.
//
//   node tools/contact.js OUT_DIR TEST [phone]
//
// keys      keyboard only: order, validation, one success from a double send
// fails     400, 429, 500, odd answers, offline, timeout
// reverse   scroll back up in the middle of the opening, late once it is done
// resize    in the middle, and with an on-screen keyboard
// focus     typing before the form has formed
// variants  performance=lite, reduced motion, no WebGL 2
// plain     no JavaScript
// hash      #contact in the address, back to the top, and the menu button
// cost      time of a whole frame in each phase, on the software renderer
// Each takes 20 to 60 s and writes screenshots. It uses the clock of capture.js.
const {chromium}=require('playwright'),fs=require('fs')
const {fakePage,serve,launch,sizes}=require('./capture.js')
const [out,name,device='desktop']=process.argv.slice(2),log=(...a)=>console.log(name,device,...a)
async function open(device,{query='',hash='#home',opts={},route}={}){
 const server=await serve(),browser=await chromium.launch(launch)
 const page=await browser.newPage({...sizes[device]||sizes.desktop,deviceScaleFactor:1,...opts})
 page.on('pageerror',e=>console.log('ERR',e.message.slice(0,1500)));page.on('console',m=>{if(/error|warning/.test(m.type())&&!/GPU stall|GL Driver/.test(m.text()))console.log(m.text().slice(0,1500))})
 // Nothing may ever reach the real service.
 await page.route(/web3forms/,r=>route?route(r):r.abort())
 await page.addInitScript(()=>{window.realNow=performance.now.bind(performance);window.lateFrames=4});await page.addInitScript(fakePage)
 await page.goto('http://127.0.0.1:'+server.address().port+'/'+query+hash,{waitUntil:'networkidle'})
 const advance=s=>page.evaluate(s=>advance(s),s)
 await page.waitForFunction(()=>document.querySelector('.flow-stage')||(advance(.05),false),null,{timeout:20000,polling:200})
 const top=async v=>{await page.evaluate(v=>scrollTo({top:scrollY+document.querySelector('footer').getBoundingClientRect().top-innerHeight*v,behavior:'instant'}),v)}
 return {page,advance,top,close:async()=>{await browser.close();server.close()}}
}
const jump=async o=>{await o.advance(.5);await o.page.evaluate(()=>document.querySelector('a[href="#contact"]').click());await o.top(0);await o.advance(.2);await o.page.waitForTimeout(600);await o.advance(2.2)}
const small={viewport:device==='phone'?undefined:{width:1000,height:640}};if(!small.viewport)delete small.viewport
const state=o=>o.page.evaluate(()=>({cls:document.querySelector('footer').className,note:document.querySelector('.note').textContent.replace(/\S+@\S+/g,'X'),sent:!document.querySelector('.sent').hidden,label:document.querySelector('.send span').textContent,msg:document.querySelector('#contact-message').value,busy:document.querySelector('.letter').getAttribute('aria-busy'),focus:document.activeElement.id||document.activeElement.className||document.activeElement.tagName,wrong:[...document.querySelectorAll('.wrong')].map(n=>n.textContent)}))
const fill=async o=>{await o.page.fill('#contact-name','Test Person');await o.page.fill('#contact-email','test@example.com');await o.page.fill('#contact-message','Only a test.\nSecond line')}
const shot=(o,n)=>o.page.screenshot({path:out+'/'+name+'-'+device+'-'+n+'.png'})
const tests={
 async keys(){
  const seen=[];const o=await open(device,{opts:small,route:async r=>{seen.push(r.request());await r.fulfill({status:200,contentType:'application/json',body:'{"success":true,"message":"ok"}',headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'}})}})
  await jump(o)
  const order=[];await o.page.evaluate(()=>document.querySelector('footer h2 a').focus())
  for(let i=0;i<12;i++){order.push(await o.page.evaluate(()=>{const e=document.activeElement;return (e.name||e.className||e.textContent).trim().slice(0,18)}));await o.page.keyboard.press('Tab')}
  log('tab order',order.join(' | '))
  await o.page.focus('.send');await o.page.keyboard.press('Enter');await o.advance(.4);log('empty',JSON.stringify(await state(o)));await shot(o,'empty')
  await o.page.keyboard.type('Test Person');await o.page.keyboard.press('Tab');await o.page.keyboard.type('nope');await o.page.keyboard.press('Tab');await o.advance(.3);log('bad mail',JSON.stringify((await state(o)).wrong))
  await o.page.focus('#contact-email');await o.page.keyboard.press('Control+A');await o.page.keyboard.type('test@example.com');await o.page.keyboard.press('Tab');await o.page.keyboard.type('Hello there');await o.advance(.5);await shot(o,'typing');log('typed',JSON.stringify(await state(o)))
  await o.page.keyboard.press('Tab');log('requests before',seen.length)
  await o.page.keyboard.press('Enter');await o.page.keyboard.press('Enter');await o.page.waitForTimeout(150)
  const shots=[];for(const s of [.18,.3,.3,.3,1])  {await o.advance(s);await o.page.waitForTimeout(40);await shot(o,'send'+shots.length);shots.push(1)}
  const posts=seen.filter(r=>r.method()==='POST');log('posts',posts.length,'keys',Object.keys(posts[0].postDataJSON()).join(),'accept',posts[0].headers().accept,'type',posts[0].headers()['content-type']);log('after',JSON.stringify(await state(o)))
  await o.page.keyboard.press('Tab');log('next',(await state(o)).focus);await o.page.keyboard.press('Enter');await o.advance(1.8);await shot(o,'again');log('again',JSON.stringify(await state(o)));await o.close()
 },
 async fails(){
  let mode=400,count=0;const o=await open(device,{opts:small,route:async r=>{if(r.request().method()==='POST')count++;const h={'access-control-allow-origin':'*','access-control-allow-headers':'*'};if(mode==='offline')return r.abort('internetdisconnected');if(mode==='slow')return;if(mode==='lie')return r.fulfill({status:200,contentType:'application/json',headers:h,body:'{"success":false}'});if(mode==='html')return r.fulfill({status:200,contentType:'text/html',headers:h,body:'<p>hi'});await r.fulfill({status:mode,contentType:'application/json',headers:h,body:'{"success":false,"message":"no"}'})}})
  await jump(o);await fill(o)
  for(const m of [400,429,500,'lie','html','offline']){mode=m;const c=count;await o.page.click('.send',{force:true});await o.page.waitForTimeout(120);await o.advance(.3);const s=await state(o);log(m,'posts',count-c,s.note.slice(0,150),'| kept',s.msg.length,'label',s.label,'busy',s.busy,'sent',s.sent)}
  await o.advance(1);await shot(o,'failed')
  // The timeout runs on a real timer: shorten it, everything else stays.
  await o.page.evaluate(()=>{const real=window.setTimeout;window.setTimeout=(f,ms,...a)=>real(f,ms===15000?900:ms,...a)})
  mode='slow';const c=count;await o.page.click('.send',{force:true});await o.page.evaluate(()=>{const b=document.querySelector('.send');b.click();b.click()});await o.page.waitForTimeout(200);log('sending',JSON.stringify(await state(o)));await o.page.waitForTimeout(1000);const s=await state(o);log('timeout posts',count-c,s.note.slice(0,150),'kept',s.msg.length);await o.page.context().setOffline(true);await o.page.click('.send',{force:true});await o.page.waitForTimeout(100);log('offline flag',(await state(o)).note.slice(0,80));await o.close()
 }
}
const near=async o=>{await o.advance(.6);await o.top(1.4);await o.advance(.3);await o.page.waitForTimeout(600);await o.advance(1.2);await o.top(.4);await o.advance(.9);await o.top(0);for(let i=0;i<200;i++){if(await o.page.evaluate(()=>document.querySelector('footer.opening')!==null))break;await o.advance(1/30)}}
Object.assign(tests,{
 // Scroll back up at different moments, then down again.
 async reverse(){const o=await open(device,{opts:small});await near(o);await o.advance(1.0);await shot(o,'a');await o.top(.6);let n=0;for(const s of [.12,.15,.2,.3,.5]){await o.advance(s);await shot(o,'b'+n++)}
  await o.top(0);for(const s of [.9,.8,.8,1.4]){await o.advance(s);await shot(o,'c'+(n++-5))}log('back',JSON.stringify(await state(o)));await o.close()},
 async late(){const o=await open(device,{opts:small});await near(o);await o.advance(3.6);await shot(o,'a');await o.top(.66);let n=0;for(const s of [.12,.12,.12,.12,.15,.2,.4]){await o.advance(s);await shot(o,'b'+n++)}await o.close()},
 async resize(){const o=await open(device,{opts:small});await near(o);await o.advance(.9);await o.page.setViewportSize({width:820,height:900});await o.top(0);await o.advance(.25);await shot(o,'a');await o.advance(1);await o.page.setViewportSize({width:1100,height:620});await o.top(0);await o.advance(.4);await shot(o,'b');await o.page.setViewportSize({width:390,height:780});await o.page.waitForTimeout(100);await o.top(0);await o.advance(.6);await shot(o,'c');
  // An on-screen keyboard that shrinks the window must not restart anything.
  await o.page.evaluate(()=>document.querySelector('#contact-message').focus());await o.advance(.3);await o.page.setViewportSize({width:390,height:430});await o.page.waitForTimeout(80);await o.page.evaluate(()=>document.activeElement.scrollIntoView({block:'center',behavior:'instant'}));await o.advance(.6);await o.page.keyboard.type('still typing');await o.advance(.4);await shot(o,'d');log('keyboard',JSON.stringify(await state(o)));await o.close()},
 async focus(){const o=await open(device,{opts:small});await near(o);await o.advance(.5);await o.page.evaluate(()=>document.querySelector('#contact-name').focus());await o.advance(.1);await o.page.keyboard.type('Early');await shot(o,'a');await o.advance(.5);await shot(o,'b');await o.advance(.8);await shot(o,'c');log('early',JSON.stringify(await state(o)));await o.close()},
 async variants(){
  for(const [k,cfg] of Object.entries({lite:{query:'?performance=lite'},reduced:{opts:{reducedMotion:'reduce'}},nogl:{}})){
   const server=await serve(),b=await chromium.launch(launch),page=await b.newPage({...(device==='phone'?{...sizes.phone,deviceScaleFactor:1}:{viewport:{width:1100,height:700}}),...cfg.opts});let posts=0
   page.on('pageerror',e=>log(k,'ERR',e.message));await page.route(/web3forms/,r=>{posts++;r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'},body:'{"success":true}'})})
   await page.addInitScript(fakePage);if(k==='nogl')await page.addInitScript(()=>{const g=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...a){return /webgl/.test(t)?null:g.call(this,t,...a)}})
   await page.goto('http://127.0.0.1:'+server.address().port+'/'+(cfg.query||'')+'#home',{waitUntil:'networkidle'});const o={page,advance:s=>page.evaluate(s=>advance(s),s),top:async v=>page.evaluate(v=>scrollTo({top:scrollY+document.querySelector('footer').getBoundingClientRect().top-innerHeight*v,behavior:'instant'}),v)}
   await page.waitForFunction(()=>document.querySelector('.flow-stage')||(advance(.05),false),null,{timeout:20000,polling:200})
   await o.advance(.5);await o.top(0);await o.advance(1);await page.waitForTimeout(500);await o.top(0);await o.advance(3);await shot(o,k);log(k,(await state(o)).cls)
   await page.evaluate(()=>document.querySelector('#contact-name').focus());await o.advance(.1);if(k==='reduced')await shot(o,k+'-focus')
   await fill(o);await o.advance(1);await page.evaluate(()=>document.querySelector('.send').click());await page.waitForTimeout(150);await o.advance(.6);await shot(o,k+'-sent');const s=await state(o);log(k,'sent',s.sent,'posts',posts,'focus',s.focus)
   if(k==='reduced'){await page.evaluate(()=>document.querySelector('.sent button').click());await o.advance(.3);await shot(o,k+'-again')}
   await b.close();server.close()
  }},
 async plain(){const server=await serve(),b=await chromium.launch(launch),c=await b.newContext({javaScriptEnabled:false}),page=await c.newPage();let seen
  await page.route(/web3forms/,r=>{seen=r.request();r.fulfill({status:200,contentType:'text/html',body:'<h1>mock</h1>'})});await page.goto('http://127.0.0.1:'+server.address().port+'/');await shot({page},'form')
  await page.click('.send');await page.waitForTimeout(100);log('empty stops natively',!seen)
  await page.fill('#contact-name','Test');await page.fill('#contact-email','t@example.com');await page.fill('#contact-message','Hello');await page.click('.send');await page.waitForTimeout(200);log(seen.method(),seen.headers()['content-type'],[...new URLSearchParams(seen.postData()).keys()].join());await b.close();server.close()}
})
Object.assign(tests,{
 async hash(){const o=await open(device,{opts:small,hash:'#contact'});await o.advance(.3);await shot(o,'a');log('scroll',await o.page.evaluate(()=>[scrollY,document.querySelector('footer').getBoundingClientRect().top]),JSON.stringify(await state(o)));await o.page.waitForTimeout(500);await o.advance(.4);await shot(o,'b');await o.advance(1.6);await shot(o,'c');
  await o.page.evaluate(()=>document.querySelector('footer .tail a').click());await o.advance(.2);await o.page.evaluate(()=>scrollTo({top:0,behavior:'instant'}));await o.advance(1);await shot(o,'top');await o.page.evaluate(()=>document.querySelector('header a.talk').click());await o.top(0);await o.advance(1.8);await shot(o,'again');log('again',JSON.stringify(await state(o)));await o.close()},
 async cost(){ // median draw time of whole frames in each phase, software renderer
  const o=await open(device,{opts:device==='phone'?{}:{viewport:{width:1440,height:900}}});
  const m=(label)=>o.page.evaluate(async label=>{const c=document.querySelectorAll('canvas'),px=new Uint8Array(4),t=[];const real=Date;const p=window.realNow;for(let i=0;i<5;i++){const a=p();await advance(1/60*2);for(const n of c){const g=n.getContext('webgl2');if(g&&n.isConnected&&!g.isContextLost())g.readPixels(0,0,1,1,6408,5121,px)}t.push(p()-a)}t.sort((a,b)=>a-b);return label+' '+t[2].toFixed(0)},label)
  await o.advance(1);await o.page.evaluate(()=>scrollTo({top:0,behavior:'instant'}));await o.advance(2.5);log(await m('hero'))
  await o.top(1.4);await o.advance(.3);await o.page.waitForTimeout(600);await o.advance(1.2);await o.top(.4);await o.advance(.9);log(await m('pond still'))
  await o.top(0);for(let i=0;i<200;i++){if(await o.page.evaluate(()=>document.querySelector('footer.opening')!==null))break;await o.advance(1/30)}
  await o.advance(.2);log(await m('crown'));await o.advance(.2);log(await m('column'));await o.advance(.2);log(await m('ripple over all'));await o.advance(.5);log(await m('splat, camera'));await o.advance(2.5);log(await m('form at rest'));await o.close()}
})
if(!tests[name])throw Error('Tests: '+Object.keys(tests).join(' '))
fs.mkdirSync(out,{recursive:true})
tests[name]().catch(e=>{console.error(e);process.exit(1)})
