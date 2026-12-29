// Screen-space water. The source plates are the same forest and device
// artwork displayed by the page. Normals vary continuously with the flow.
const fragment=`#version 300 es
precision highp float;
uniform sampler2D forest,project;
uniform float time;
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
uniform vec2 screen,anchor;
uniform float scale,radius,orbit,fall,split,phase;
uniform vec3 parts[17];
uniform sampler2D lens;
const float TAU=6.2831853;
float joinWater(float a,float b,float k){
 float h=max(k-abs(a-b),0.)/k;
 return min(a,b)-h*h*k*.25;
}
vec2 path(float angle,float t){
 float r=.303+orbit*(.025*sin(3.*angle-1.71*t)+.015*sin(5.*angle-2.3*t));
 return r*vec2(cos(angle),.81*sin(angle)-.16*cos(angle));
}
void main(){
 vec2 uv=gl_FragCoord.xy/resolution;
 vec2 px=vec2(uv.x,1.-uv.y)*screen;
 vec2 p=(px-anchor)/scale;
 float t=time;
 float w=radius/scale;
 float d=length(p);
 float activeShape=max(orbit,fall);
 vec2 flow=p;
 // A round-ended arc of zero length is exactly a bead. Pull its ends
 // apart around the device until they meet on the opposite side.
 if(orbit>0.){
  vec2 q=p+path(phase,t);
  float angle=atan((q.y+.16*q.x)/.81,q.x);
  float theta=mod(angle-phase+TAU*1.5,TAU)-TAU*.5;
  float span=3.141593*orbit;
  float a=phase+clamp(theta,-span,span);
  d=length(q-path(a,t));
  w=mix(w,.036+.013*sin(3.*a-2.6*t)+.007*cos(5.*a-t),sqrt(orbit));
  flow=mat2(cos(t*.84),-sin(t*.84),sin(t*.84),cos(t*.84))*q;
 }else if(fall>0.){
  float v=clamp(p.y,-.59*fall,.59*fall);
  float bend=fall*(.023*sin(v*9.-t*2.)+.009*sin(v*21.-t*3.));
  d=length(p-vec2(bend,v));
  w=mix(w,.039+.009*cos(13.*v-3.*t),fall);
  flow=vec2(p.x,p.y*.52-t*.31);
 }else if(split>0.){
  float field=d-w;
  for(int i=0;i<17;i++){
   vec3 b=parts[i];
   float dist=(length(px-b.xy)-b.z)/scale;
   field=joinWater(field,dist,.018*sin(split*3.14159)+.0001);
  }
  w=max(w,parts[0].z/scale);
  d=max(0.,field+w);
  flow=px/scale;
 }
 if(d>w+.028)discard;
 float ripple=noise(flow*16.+.42*t);
 float fine=noise(flow*49.-t*.45);
 float grit=noise(flow*108.+ripple);
 float detail=mix(.13,1.,activeShape);
 float surface=w+detail*(.022*ripple+.008*fine+.004*grit);
 if(d>surface)discard;
 float z=sqrt(max(.000001,surface*surface-d*d))+detail*(.003*ripple+.001*fine);
 vec3 n=normalize(vec3(-dFdx(z)*resolution.x,-dFdy(z)*resolution.y,1.));
 vec3 v=vec3(0.,0.,1.);
 vec3 ref=reflect(-v,n);
 vec3 through=refract(-v,n,1./1.333);
 vec2 st=vec2(uv.x,1.-uv.y);
 vec3 base=texture(forest,clamp(st*.7+.15+through.xy*.53,.01,.99)).rgb;
 vec2 env=vec2(.5+.46*ref.x,.5-.47*ref.y);
 vec3 light=texture(forest,env).rgb;
 vec4 art=texture(project,vec2(env.x,1.-env.y));
 light=mix(light,art.rgb,art.a*.55*orbit);
 float fresnel=.025+.975*pow(1.-max(n.z,0.),5.);
 vec3 result=mix(base*.72,light*1.55,.23+fresnel*.75);
 result+=light*pow(max(0.,ref.y),8.)*1.45;
 result+=vec3(pow(max(0.,dot(ref,normalize(vec3(-.4,.72,.56)))),45.));
 vec2 coords=p/max(.00001,2.38*radius/scale)+.5;
 vec4 glass=texture(lens,coords);
 float absorb=smoothstep(0.,.16,max(activeShape,split));
 color=mix(vec4(glass.rgb,glass.a),vec4(result,.87+.13*fresnel),absorb);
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
   if(last&&!canvas.classList.contains('lens'))draw(last)
  }
  img.src=src
  return texture
 }
 const forest=plate('weather0.webp')
 const projects=[0,1,2].map(i=>plate('product-'+i+'.webp'))
 const lens=plate('still.webp')
 gl.uniform1i(loc('project'),1)
 gl.uniform1i(loc('lens'),2)
 return draw
 function draw(state){
  last=state
  const {time,orbit,fall,phase,split,scale,radius,x,y,parts}=state
  const ratio=Math.min(1,1250/Math.max(innerWidth,innerHeight))
  const w=Math.round(innerWidth*ratio),h=Math.round(innerHeight*ratio)
  if(w!==canvas.width||h!==canvas.height){canvas.width=w;canvas.height=h;gl.viewport(0,0,w,h)}
  gl.uniform2f(loc('resolution'),w,h)
  gl.uniform2f(loc('screen'),innerWidth,innerHeight)
  gl.uniform2f(loc('anchor'),x,y)
  for(const [key,value] of Object.entries({time,orbit,fall,phase,split,scale,radius}))gl.uniform1f(loc(key),value)
  if(split)gl.uniform3fv(loc('parts[0]'),parts)
  const project=projects[document.querySelector('.color-1')?1:document.querySelector('.color-2')?2:0]
  ;[forest,project,lens].forEach((texture,i)=>{
   gl.activeTexture(gl.TEXTURE0+i)
   gl.bindTexture(gl.TEXTURE_2D,texture)
  })
  gl.clear(gl.COLOR_BUFFER_BIT);gl.drawArrays(gl.TRIANGLES,0,3)
 }
}
