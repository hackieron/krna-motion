// Perspective water plane. Reflect the current screenshot, with the
// distance field measured from the bottom centre of the displayed image.
const fragment=`#version 300 es
precision highp float;
uniform sampler2D shot;
uniform vec2 size,frame;
uniform vec3 light;
uniform float time,age,power;
out vec4 color;
float wave(vec2 p){
 return sin(p.y*34.+sin(p.x*11.+time)*1.5-time*1.3)*.46
       +sin(p.y*61.-p.x*6.+time*2.3)*.24+sin(p.y*107.+p.x*18.-time)*.14;
}
void main(){
 vec2 p=(vec2(gl_FragCoord.x,size.y-gl_FragCoord.y)-vec2(.5,.29)*size)/size.y;
 float depth=max(.32,1.+p.y*.98);
 vec2 world=p*vec2(1.,3.85)/depth;
 float r=length(world);
 float n=wave(world);
 float delta=r-age*1.69;
 float pulse=exp(-delta*delta*6.-age*.65)*power;
 float crest=r*37.-time*3.8+n*.86;
 float ripple=sin(crest)*.64+sin(crest*1.74+.45)*.24+sin(delta*32.)*pulse;
 float envelope=exp(-r*.69);
 float slope=n*.47+ripple*envelope;
 float glint=pow(max(0.,cos(crest)),11.)*envelope;
 float flare=pow(max(0.,cos(delta*32.)),7.)*pulse;
 float bands=pow(max(0.,.62*slope+.4),6.);
 vec2 imageUV=vec2(.5,1.)+vec2(p.x+.035*slope+.019*sin(world.y*70.+time),-p.y*1.52-.024*slope)*size.y/frame;
 float visible=(1.-smoothstep(.45,.51,abs(imageUV.x-.5)))*smoothstep(-.02,.035,p.y);
 vec3 reflected=texture(shot,clamp(imageUV,.001,.999)).rgb;
 float streak=.26+.74*pow(abs(sin(world.x*3.4+n*.4+.3*time)),2.);
 vec3 c=vec3(.009,.032,.056)+light*.046*(1.+slope);
 c+=light*streak*(.84*glint+.52*bands+1.1*flare);
 // Broken specular highlights along the inner crest.
 float shine=pow(max(0.,cos(crest*2.1+n*.8)),18.)*envelope;
 c+=mix(light,vec3(1.),.46)*shine*(.25+.35*streak);
 c+=light*.54*exp(-abs(p.y)*23.)*abs(sin(world.x*13.+time*.65));
 c+=vec3(.84,.93,1.)*pow(max(0.,glint+flare),3.)*.34;
 c+=reflected*visible*max(.0,.67-p.y*2.13)*(.85+.13*slope);
 float fade=smoothstep(-.29,-.05,p.y)*(1.-smoothstep(.14,.46,p.y));
 color=vec4(c,fade*exp(-abs(p.x)*.17));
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
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
 let source
 return (img,w,h,a,b,time,age,light,power)=>{
  if(source!==img.src){
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img)
   source=img.src
  }
  gl.viewport(0,0,w,h)
  gl.uniform2f(loc('size'),w,h);gl.uniform2f(loc('frame'),a,b)
  gl.uniform1f(loc('time'),time);gl.uniform1f(loc('age'),age)
  gl.uniform1f(loc('power'),power);gl.uniform3fv(loc('light'),light)
  gl.drawArrays(gl.TRIANGLES,0,3)
 }
}
function software(canvas){
 const c=canvas.getContext('2d')
 return (img,w,h,a,b,t,age,light,power)=>{
  c.clearRect(0,0,w,h)
  c.save();c.translate(w/2,h*.29)
  for(let y=0;y<h*.32&&y<b*.65;y+=2){
   c.globalAlpha=.48*(1-y/(h*.32))
   c.drawImage(img,0,(1-y*1.5/b)*img.height,img.width,4*img.height/b,-a*.5+Math.sin(y*.3+t*3)*h*.024,y,a,2)
  }
  c.lineWidth=1.4
  c.strokeStyle='rgb('+light.map(f=>Math.round(f*255)).join(',')+')'
  for(let i=0;i<24;i++){
   const q=(i/24+t*.073)%1
   c.globalAlpha=(1-q)*(.36+.55*power*Math.exp(-Math.abs(q-age)*11))
   c.beginPath();c.ellipse(0,0,q*h*1.4,q*h*.29,0,0,Math.PI*2);c.stroke()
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
  const ratio=Math.min(2,devicePixelRatio,1750/canvas.clientWidth)
  const w=Math.round(canvas.clientWidth*ratio),h=Math.round(canvas.clientHeight*ratio)
  if(w!==canvas.width||h!==canvas.height){canvas.width=w;canvas.height=h}
  render(img,w,h,img.clientWidth*ratio,img.clientHeight*ratio,t,age,light,power)
 }
}
