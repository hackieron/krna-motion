// node prototype/contact/render.js OUTDIR form pform jump:0 ... jump:5 crown:0 crown:1 crown:2 rip:0 ... rip:4
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path');
const root=path.resolve(__dirname,'../..'),types={'.html':'text/html','.json':'application/json','.webp':'image/webp','.woff2':'font/woff2'};
(async()=>{
  const [out,...jobs]=process.argv.slice(2);fs.mkdirSync(out,{recursive:true});
  const server=http.createServer((q,r)=>{const f=path.join(root,decodeURIComponent(q.url.split('?')[0]));fs.readFile(f,(e,d)=>{r.writeHead(e?404:200,{'content-type':types[path.extname(f)]||'application/octet-stream'});r.end(d)})}).listen(0,'127.0.0.1');
  await new Promise(r=>server.once('listening',r));
  const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
  for(const j of jobs){const[m,s='']=j.split(':'),ph=m[0]=='p',p=await b.newPage({viewport:{width:ph?780:1600,height:ph?1688:900}});
    p.on('pageerror',e=>console.log(j,e.message));
    await p.goto(`http://127.0.0.1:${server.address().port}/prototype/contact/demo.html?m=${m}&s=${s}&h=900`);
    await p.waitForFunction(()=>document.title=='ok',null,{timeout:50000});await p.waitForTimeout(100);
    await p.screenshot({path:path.join(out,m+s+'.png')});await p.close();console.log('ok',j)}
  await b.close();server.close();
})().catch(e=>{console.error(e);process.exit(1)});
