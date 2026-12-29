// Screen-space water. The source plates are the same forest and device
// artwork displayed by the page. Normals vary continuously with the flow.
const fragment=`#version 300 es
precision highp float;
uniform sampler2D forest,project;
uniform float time,vertical,extent,head;
uniform vec2 resolution;
out vec4 color;
float hash(vec2 p){
 vec3 p3=fract(p.xyx*.1031);
 p3+=dot(p3,p3.yzx+33.33);
 return fract((p3.x+p3.y)*p3.z);
}
float noise(vec2 p){
 vec2 i=floor(p), f=fract(p);
 f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
            mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y)-.5;
}
void main(){
 vec2 uv=gl_FragCoord.xy/resolution;
 vec2 p=uv-.5;
 float t=time;
 vec2 q=p*vec2(1.,1.21);
 q.y-=.21*p.x;
 float angle=atan(q.y,q.x);
 float arc=mod(angle+head+6.283185,6.283185);
 if(vertical<.5&&arc>extent*6.283185)discard;
 if(vertical>.5&&abs(p.y)>.5*extent)discard;
 float a=angle+t*.92;
 float r=length(q);
 float d=r-.307-.023*sin(a*3.+t*.7)-.019*sin(angle*2.-t*.6);
 float w=.035+.023*sin(2.*a+.8*t)+.01*cos(5.*a-t);
 vec2 flow=mat2(cos(t*.82),sin(t*.82),-sin(t*.82),cos(t*.82))*q;
 if(vertical>.5){
  d=p.x-.018*sin(10.*p.y+t*1.8)-.008*sin(18.*p.y+t*3.);
  w=.03+.009*cos(13.*p.y+3.*t);
  flow=vec2(p.x,p.y*.52+t*.31);
 }
 if(abs(d)>w+.055)discard;
 float ripple=noise(flow*19.+.36*t);
 float fine=noise(flow*57.-t*.28);
 float grit=noise(flow*134.+ripple);
 float edge=w+.023*ripple+.009*fine+.005*grit-abs(d);
 float bead=.0;
 if(edge<0.){
  vec2 cell=flow*63.;
  float id=hash(floor(cell));
  bead=.23*id-length(fract(cell)-.5);
  if(edge<-.033||bead<0.||id<.77)discard;
 }
 float z=sqrt(max(.000001,w*w-d*d))+.008*ripple+.004*fine+.002*grit;
 if(bead>0.)z=bead*.021;
 vec3 n=normalize(vec3(-dFdx(z)*resolution.x,-dFdy(z)*resolution.y,1.));
 vec3 v=vec3(0.,0.,1.);
 vec3 ref=reflect(-v,n);
 vec3 through=refract(-v,n,1./1.333);
 vec2 st=vec2(uv.x,1.-uv.y);
 vec3 base=texture(forest,clamp(st*.7+.15+through.xy*.53,.01,.99)).rgb;
 vec2 env=vec2(.5+.46*ref.x,.5-.47*ref.y);
 vec3 light=texture(forest,env).rgb;
 vec4 art=texture(project,vec2(env.x,1.-env.y));
 light=mix(light,art.rgb,art.a*.55*(1.-vertical));
 float fresnel=.025+.975*pow(1.-max(n.z,0.),5.);
 vec3 result=mix(base*.72,light*1.55,.23+fresnel*.75);
 result+=light*pow(max(0.,ref.y),8.)*1.45;
 result+=vec3(pow(max(0.,dot(ref,normalize(vec3(-.4,.72,.56)))),45.));
 color=vec4(result,.79+.21*fresnel);
}`
export function liquid(parent,vertical){
 const canvas=document.createElement('canvas')
 canvas.setAttribute('aria-hidden','true')
 if(vertical)canvas.id='fall'
 else canvas.className='current'
 parent.prepend(canvas)
 const gl=canvas.getContext('webgl2',{alpha:true,premultipliedAlpha:false,antialias:false})
 if(!gl){canvas.remove();return null}
 const program=gl.createProgram()
 function shader(type,source){
  const sh=gl.createShader(type)
  gl.shaderSource(sh,source);gl.compileShader(sh)
  if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh))
  gl.attachShader(program,sh)
 }
 shader(gl.VERTEX_SHADER,`#version 300 es
 void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(p,0.,1.);}`)
 shader(gl.FRAGMENT_SHADER,fragment)
 gl.linkProgram(program);gl.useProgram(program)
 const loc=name=>gl.getUniformLocation(program,name)
 function plate(src){
  const texture=gl.createTexture(),img=new Image()
  gl.bindTexture(gl.TEXTURE_2D,texture)
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4))
  img.onload=()=>{
   gl.bindTexture(gl.TEXTURE_2D,texture)
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img)
   gl.generateMipmap(gl.TEXTURE_2D)
   draw(last)
  }
  img.src=src
  return texture
 }
 const forest=plate('weather0.webp')
 const projects=vertical?[forest]:[0,1,2].map(i=>plate('product-'+i+'.webp'))
 gl.uniform1i(loc('project'),1)
 gl.uniform1f(loc('vertical'),+vertical)
 let last=0
 function draw(t,extent=1,head=0){
  last=t
  gl.uniform1f(loc('extent'),extent)
  gl.uniform1f(loc('head'),head)
  const w=Math.min(960,canvas.clientWidth),h=Math.min(1200,canvas.clientHeight)
  if(!w||!h)return
  if(w!==canvas.width||h!==canvas.height){canvas.width=w;canvas.height=h;gl.viewport(0,0,w,h)}
  gl.uniform2f(loc('resolution'),w,h);gl.uniform1f(loc('time'),t)
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,forest)
  gl.activeTexture(gl.TEXTURE1)
  gl.bindTexture(gl.TEXTURE_2D,projects[vertical?0:document.querySelector('.color-1')?1:document.querySelector('.color-2')?2:0])
  gl.clear(gl.COLOR_BUFFER_BIT);gl.drawArrays(gl.TRIANGLES,0,3)
 }
 return draw
}
