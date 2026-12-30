import {uniforms} from './gl.js?v=1'
// The falling drop of the opening, a lens over the same forest the page shows.
// Every other body of water is drawn by water.js.
const fragment=`#version 300 es
precision highp float;
uniform sampler2D woodland,lens;
uniform vec3 shallow,deep;
uniform float tint,time,yaw,pitch,macro,radius;
uniform vec2 resolution,screen,anchor;
out vec4 color;
vec3 world(vec3 ray){
 float c=cos(pitch),s=sin(pitch);
 ray.yz=mat2(c,s,-s,c)*ray.yz;
 c=cos(yaw);s=sin(yaw);
 ray.xz=mat2(c,s,-s,c)*ray.xz;
 return ray;
}
void main(){
 vec2 px=vec2(gl_FragCoord.x,resolution.y-gl_FragCoord.y)/resolution*screen;
 float t=time;
 // The Cycles lens contains the crown, compressed base and inverted
 // canopy. Tilt the viewing rays as the camera travels around it.
 float osc=.026*sin(t*3.08)+.009*sin(6.16*t+.4);
 vec2 q=(px-anchor)/radius;
 q.x/=1.+osc;
 q.y=(q.y-.035)*(1.+osc)*(1.+osc)+.035;
 q.x+=.012*q.y*sin(t*3.)+.014*sin(pitch)*q.y;
 vec2 lensUV=.5+q/2.38;
 vec4 body=textureLod(lens,clamp(lensUV,.001,.999),max(0.,log2(720./max(1.,2.38*radius))));
 if(body.a<.003)discard;
 vec2 local=vec2(q.x,-(q.y-.025)/.81);
 local.x*=1.+.056*local.y;
 float z=sqrt(max(.0001,1.-dot(local,local)));
 vec3 normal=normalize(vec3(local.x,local.y*1.18,z));
 vec3 ray=reflect(vec3(0,0,-1),normal);
 vec3 reflected=world(ray);
 vec3 transmitted=world(normalize(2.*refract(vec3(0,0,-1),normal,1./1.333)+vec3(0,0,1)));
 vec2 bank=clamp(.5+vec2(.46,-.46)*reflected.xy,.01,.99);
 vec3 canopy=textureLod(woodland,bank,1.2).rgb;
 vec3 trees=textureLod(woodland,clamp(.5+vec2(.39,-.4)*transmitted.xy,.005,.995),1.3).rgb;
 float edge=.02+.98*pow(1.-normal.z,5.);
 float shine=pow(max(0.,dot(reflected,normalize(vec3(.4,.73,.53)))),96.);
 // Preserve the bright sky under the crown and darken the transmitted
 // shadows. The sky highlight travels in world space as the view banks.
 float sky=pow(max(0.,-normal.y),4.)*smoothstep(.16,.56,normal.z);
 vec3 light=mix(pow(body.rgb,vec3(1.26)),trees,.11+.18*macro);
 light+=vec3(.75,.86,.98)*sky*.54;
 light+=canopy*(.08+.41*edge+.1*macro)+vec3(.82,.95,1.)*(.19*edge+.82*shine);
 light=mix(light,mix(shallow,deep,.5+.45*q.y)*(.32+.65*length(light)),.25*tint);
 color=vec4(light,body.a);
}`
export function liquid(canvas){
 let last=null
 const gl=canvas.getContext('webgl2',{alpha:true,premultipliedAlpha:false,antialias:false})
 if(!gl){return null}
 const program=gl.createProgram()
 function shader(type,source){
  const sh=gl.createShader(type)
  gl.shaderSource(sh,source);gl.compileShader(sh)
  if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh))
  gl.attachShader(program,sh)
 }
 shader(gl.VERTEX_SHADER,`#version 300 es
 void main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}`)
 shader(gl.FRAGMENT_SHADER,fragment)
 gl.linkProgram(program)
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
 gl.useProgram(program)
 const loc=uniforms(gl,program)
 function plate(src){
  const texture=gl.createTexture(),img=new Image()
  gl.bindTexture(gl.TEXTURE_2D,texture)
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4))
  img.onload=()=>{
   gl.bindTexture(gl.TEXTURE_2D,texture)
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img)
   gl.generateMipmap(gl.TEXTURE_2D)
   if(last&&!canvas.classList.contains('lens'))draw(last)
  }
  img.src=src
  return texture
 }
 const plates=[plate('still.webp?v=2'),plate('woodland.webp')]
 gl.uniform1i(loc('lens'),0)
 gl.uniform1i(loc('woodland'),1)
 return draw
 function draw(state){
  last=state
  const {time,radius,x,y,quality,view}=state
  const ratio=Math.min(Math.max(1.25,devicePixelRatio),2.5,2400/Math.max(innerWidth,innerHeight))*quality
  const w=Math.round(innerWidth*ratio),h=Math.round(innerHeight*ratio)
  if(w!==canvas.width||h!==canvas.height){canvas.width=w;canvas.height=h;gl.viewport(0,0,w,h)}
  gl.uniform2f(loc('resolution'),w,h)
  gl.uniform2f(loc('screen'),innerWidth,innerHeight)
  gl.uniform2f(loc('anchor'),x,y)
  for(const [key,value] of Object.entries({time,radius,yaw:view.yaw,pitch:view.pitch,macro:view.macro,tint:view.tint}))gl.uniform1f(loc(key),value)
  gl.uniform3fv(loc('shallow'),view.shallow)
  gl.uniform3fv(loc('deep'),view.deep)
  plates.forEach((texture,i)=>{
   gl.activeTexture(gl.TEXTURE0+i)
   gl.bindTexture(gl.TEXTURE_2D,texture)
  })
  gl.disable(gl.SCISSOR_TEST)
  gl.clear(gl.COLOR_BUFFER_BIT)
  const pad=Math.ceil(radius*1.5*ratio)
  gl.enable(gl.SCISSOR_TEST)
  gl.scissor(Math.floor(x*ratio)-pad,h-Math.floor(y*ratio)-pad,pad*2+2,pad*2+2)
  gl.drawArrays(gl.TRIANGLES,0,3)
 }
}
