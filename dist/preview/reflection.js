// The origin is the intersection of the screenshot plane and the pool.
// Screen coordinates are measured in water-canvas heights, positive down.
const fragment=`#version 300 es
precision highp float;
uniform sampler2D shot;
uniform vec2 size,frame,anchor;
uniform vec3 light;
uniform float immersion;
uniform float time,age,power;
out vec4 color;
float sq(float x){return x*x;}
void main(){
 vec2 p=(vec2(gl_FragCoord.x,size.y-gl_FragCoord.y)-anchor)/size.y;
 vec2 image=frame/size.y;
 float depth=immersion/size.y;
 float touching=smoothstep(-.003,.013,depth);
 float halfWidth=image.x*.5;
 float edge=abs(p.x)-halfWidth;
 float px=1./size.y;

 // The perimeter is broad in the middle. Capillary rise is strongest
 // at the two corners, where the water wraps around to the back.
 float corner=exp(-abs(edge)*82.);
 float contactPower=power*exp(-age*3.9);
 float line=-.002-.011*corner+.0022*sin(p.x*40.+time*2.4)
           +.0015*sin(76.*p.x-time*1.6)
           -.013*contactPower*(.6+.4*cos(51.*p.x))*sin(19.*age);
 float y=p.y-line;
 float inside=1.-smoothstep(-px,px,edge);
 float cover=smoothstep(-px,px,y);
 // Project onto the plane. The initial wavefront follows the whole
 // bottom edge, then the ends round out as the disturbance travels.
 vec2 q=vec2(p.x,p.y*4.7)/max(.44,1.+p.y*.86);
 float x=abs(q.x);
 float d=length(vec2(max(x-halfWidth,0.),q.y));
 float r=mix(d,max(0.,length(q)-halfWidth*.78),smoothstep(.03,.9,d)*.64);
 float noise=.41*sin(11.*q.x+1.7*time+sin(q.y*39.-time))
            +.23*sin(q.y*69.-2.1*time+4.*q.x)+.13*cos(q.y*108.+time);
 float front=r-age*1.28;
 float packet=power*exp(-sq(front/.32)-age*.94);
 float phase=front*31.+noise*.56;
 float side=length(vec2(x-halfWidth,q.y));
 float nearWave=exp(-side*3.4);
 float small=sin(side*52.-time*4.+noise)*nearWave;
 float swell=cos(phase)*packet+.36*small;
 float slope=noise*.52+swell+.19*sin(22.*r-2.2*time+noise);
 float bands=pow(max(0.,cos(phase)),9.)*packet;
 float fleck=pow(max(0.,cos(side*52.-time*4.+noise)),7.)*nearWave;
 float sheen=pow(max(0.,cos(27.*r-2.2*time+noise*1.6)),12.)*exp(-1.5*r);
 float streak=.24+.76*sq(sin(4.8*q.x+.5*noise+.32*time));
 vec3 c=vec3(.012,.033,.059)+light*.049*(1.+slope);
 c+=light*streak*(.53*sheen+1.18*bands+.68*fleck);
 c+=mix(light,vec3(1.),.65)*(.31*fleck+.48*bands)*streak;
 c+=light*.52*exp(-abs(p.y)*21.)*sq(sin(12.*q.x+noise+time*.55));
 // The actual lower edge lies below the plane. Sample from the same
 // image on either side of the interface, reversing only the reflection.
 float v0=1.-depth/image.y;
 float warp=smoothstep(0.,.075,max(y,0.));
 float u=.5+(p.x+(.024*slope+.011*sin(97.*q.y+time))*warp)/image.x;
 float v=v0-(1.39*y+.038*slope*warp+line)/image.y;
 vec2 sampleUV=clamp(vec2(u,v),.001,.999);
 vec3 mirror=textureLod(shot,sampleUV,1.2+2.85*warp).rgb;
 float reflected=(1.-smoothstep(.47,.51,abs(u-.5)))*(1.-smoothstep(.0,.335,y));
 c+=mirror*reflected*clamp(.65+.34*slope,0.,.89)*cover;
 // Foreshortened bow wave breaks up the reflected image, not the dry glass.
 float lip=length(vec2(q.x/(halfWidth+.039),q.y/.159));
 float roll=lip+.035*noise+.035*sin(7.*q.x+time*2.3);
 float spec=.45+.55*sq(sin(13.*p.x+noise*2.+time*.63));
 float lobe=exp(-abs(roll-1.)*21.)+.54*exp(-abs(roll-1.24)*26.);
 c*=1.-.46*exp(-abs(roll-.90)*15.)*touching;
 c+=mix(light,vec3(1.),.51)*spec*lobe*(.88+contactPower)*touching;
 c+=mix(light,vec3(1.),.35)*exp(-side*12.)*(.32+.28*sin(side*143.+time*3.))*touching;
 float underwater=1.-smoothstep(.001,max(.004,depth*.74),y);
 float submergedU=.5+(p.x+.004*sin(102.*p.x+time*3.)+.009*slope)/image.x;
 vec3 submerged=texture(shot,clamp(vec2(submergedU,v0+(line+1.35*y)/image.y),.001,.999)).rgb;
 c=mix(c,submerged*.72+light*.1,underwater*inside*.79*touching);
 // Dark occlusion, bright meniscus and a narrow return of light below it.
 float wrap=(1.-smoothstep(.0,.023,edge))*touching;
 c*=1.-.62*exp(-abs(y-.007)*180.)*wrap;
 c+=mix(light,vec3(1.),.68)*wrap*(.29+.44*corner+.14*noise)*exp(-abs(y)*475.);
 c+=light*wrap*.35*exp(-abs(y-.014)*320.)*(.6+.4*sin(p.x*73.+time));
 float fade=smoothstep(-.29,-.05,p.y)*(1.-smoothstep(.14,.46,p.y));
 float alpha=fade*mix(exp(-abs(p.x)*.19),1.,inside);
 inside*=1.-smoothstep(depth-px,depth+px,p.y);
 color=vec4(c,alpha*(1.-inside*(1.-cover)));
}`
function gpu(canvas){
 const gl=canvas.getContext('webgl2',{premultipliedAlpha:false,alpha:true,antialias:false})
 if(!gl)return
 const program=gl.createProgram()
 const vert=`#version 300 es
 void main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}`
 for(const [type,text] of [[gl.VERTEX_SHADER,vert],[gl.FRAGMENT_SHADER,fragment]]){
  const shader=gl.createShader(type)
  gl.shaderSource(shader,text);gl.compileShader(shader)
  if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader))
  gl.attachShader(program,shader)
 }
 gl.linkProgram(program)
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
 gl.useProgram(program)
 const loc=k=>gl.getUniformLocation(program,k)
 gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
 let source
 return (img,w,h,a,b,time,age,light,power,cx,cy,dip)=>{
  if(source!==img.src){
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img)
   gl.generateMipmap(gl.TEXTURE_2D)
   source=img.src
  }
  gl.viewport(0,0,w,h)
  gl.uniform2f(loc('size'),w,h);gl.uniform2f(loc('frame'),a,b)
  gl.uniform2f(loc('anchor'),cx,cy);gl.uniform1f(loc('immersion'),dip)
  gl.uniform1f(loc('time'),time);gl.uniform1f(loc('age'),age)
  gl.uniform1f(loc('power'),power);gl.uniform3fv(loc('light'),light)
  gl.drawArrays(gl.TRIANGLES,0,3)
 }
}
function software(canvas){
 const c=canvas.getContext('2d')
 return (img,w,h,a,b,t,age,light,power,cx,cy,dip)=>{
  c.clearRect(0,0,w,h)
  c.save();c.translate(cx,cy)
  const half=a/2,ink='rgb('+light.map(f=>Math.round(f*255)).join(',')+')'
  const contact=x=>h*(-.002-.011*Math.exp(-Math.abs(Math.abs(x)-half)*82/h)+.0022*Math.sin(x/h*40+t*2.4)+.0015*Math.sin(76*x/h-t*1.6))
  const lip=new Path2D()
  for(let i=0;i<=100;i++){
   const x=(i/100-.5)*a
   lip.lineTo(x,contact(x))
  }
  const pool=new Path2D(lip)
  pool.lineTo(half,-cy);pool.lineTo(w,-cy);pool.lineTo(w,h)
  pool.lineTo(-w,h);pool.lineTo(-w,-cy);pool.lineTo(-half,-cy);pool.closePath()
  c.clip(pool)
  const depth=Math.max(0,dip)
  c.fillStyle='#071222'
  c.fillRect(-half-1,-h*.025,a+2,depth+h*.035)
  for(let y=-Math.ceil(h*.02);y<h*.32&&y<b*.65;y+=2){
   const wet=y<depth*.58
   const sample=wet?depth-y*1.35:depth+y*1.42
   const dx=Math.sin(y*.22+t*3)*h*(wet?.006:.018)
   c.globalAlpha=wet ? .82 : .65*(1-y/(h*.32))
   c.drawImage(img,0,Math.max(0,(1-sample/b)*img.naturalHeight-2),img.naturalWidth,3*img.naturalHeight/b,-half+dx,y,a,2)
  }
  c.strokeStyle=ink
  for(let i=0;i<18;i++){
   const q=(i/18+t*.042)%1
   c.lineWidth=1.4
   c.globalAlpha=(1-q)*(.16+.14*Math.sin(i*31+t*.9))
   c.beginPath();c.ellipse(0,0,half+q*h,q*h*.21,0,0,Math.PI*2);c.stroke()
  }
  for(let i=0;i<4;i++){
   const q=age*1.28-i*.16
   if(q<=0||q>1.45)continue
   c.globalAlpha=.82*power*Math.exp(-1.4*q)
   c.beginPath();c.ellipse(0,0,half+q*h,q*h*.21,0,0,Math.PI*2);c.stroke()
  }
  if(dip>0){
   c.globalAlpha=.63;c.strokeStyle='white';c.lineWidth=1.5;c.stroke(lip)
   c.beginPath();c.ellipse(0,0,half+h*.04,h*.034,0,0,Math.PI*2);c.stroke()
  }
  c.restore()
 }
}
export function reflection(canvas,id){
 let render
 try{render=gpu(canvas)}catch(e){console.warn(e)}
 if(!render){
  const spare=canvas.cloneNode()
  canvas.hidden=true;canvas.after(spare)
  canvas=spare;render=software(canvas)
 }
 const light=[[.29,1,.72],[1,.51,.19],[.72,.46,1]][id]
 return (img,t,age,power)=>{
  if(!img?.naturalWidth||!canvas.clientWidth)return
  const ratio=document.documentElement.classList.contains("economy")?Math.min(1,850/canvas.clientWidth):Math.min(2,devicePixelRatio,1750/canvas.clientWidth)
  const w=Math.round(canvas.clientWidth*ratio),h=Math.round(canvas.clientHeight*ratio)
  if(w!==canvas.width||h!==canvas.height){canvas.width=w;canvas.height=h}
  const image=img.getBoundingClientRect(),plane=canvas.getBoundingClientRect()
  const cx=(image.left+image.width/2-plane.left)*ratio,cy=h*.29
  const dip=(image.bottom-plane.top)*ratio-cy
  render(img,w,h,image.width*ratio,image.height*ratio,t,age,light,power,cx,cy,dip)
 }
}
