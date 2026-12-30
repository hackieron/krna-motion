import {uniforms} from './gl.js?v=1'
// Screen-space water. The source plates are the same forest and device
// artwork displayed by the page. Normals vary continuously with the flow.
const fragment=`#version 300 es
precision highp float;
uniform sampler2D forest,project,woodland;
uniform float clearDrop;
uniform vec3 shallow,deep;
uniform float tint;
uniform float time,yaw,pitch,tilt,bank,macro;
vec3 world(vec3 ray){
 float c=cos(pitch),s=sin(pitch);
 ray.yz=mat2(c,s,-s,c)*ray.yz;
 c=cos(yaw);s=sin(yaw);
 ray.xz=mat2(c,s,-s,c)*ray.xz;
 return ray;
}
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
uniform vec4 axes;
uniform float wrap;
uniform float scale,radius,orbit,fall,split,phase,motion;
uniform vec3 parts[17];
flat in int beadID;
uniform sampler2D lens;
const float TAU=6.2831853;
float joinWater(float a,float b,float k){
 float h=max(k-abs(a-b),0.)/k;
 return min(a,b)-h*h*k*.25;
}
vec2 path(float angle,float t){
 float r=.303+orbit*(.025*sin(3.*angle-1.71*t)+.015*sin(5.*angle-2.3*t));
 return r*vec2(cos(angle),tilt*sin(angle)+bank*cos(angle));
}
void main(){
 vec2 uv=gl_FragCoord.xy/resolution;
 vec2 px=vec2(uv.x,1.-uv.y)*screen;
 vec2 p=(px-anchor)/scale;
 float t=time;
 float w=radius/scale;
 // The Cycles lens contains the crown, compressed base and inverted
 // canopy. Tilt the viewing rays as the camera travels around it.
 float bead=(1.-smoothstep(.0,.16,max(orbit,split)));
 if(bead>.0&&w>.00001&&wrap==0.){
  float osc=.026*sin(t*3.08)+.009*sin(6.16*t+.4);
  vec2 q=p/w;
  q.x/=1.+osc;
  q.y=(q.y-.035)*(1.+osc)*(1.+osc)+.035;
  q.x+=.012*q.y*sin(t*3.)+.014*sin(pitch)*q.y;
  vec2 lensUV=.5+q/2.38;
  vec4 body=textureLod(lens,clamp(lensUV,.001,.999),max(0.,log2(720./max(1.,2.38*radius))));
  if(bead>.999){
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
   return;
  }
 }
 float d=length(p);
 float activeShape=max(orbit,fall);
 vec2 flow=p;
 // A round-ended arc of zero length is exactly a bead. Pull its ends
 // apart around the device until they meet on the opposite side.
 if(wrap>0.){
  vec2 q=px-anchor;
  q.y+=axes.y-axes.z*q.x;
  float angle=atan(q.x/axes.x,q.y/axes.y);
  float a=clamp(angle,-3.141593*wrap,3.141593*wrap);
  float wave=a-3.141593*t;
  float swell=axes.w*wrap*(.44*sin(3.*wave)+.18*sin(5.*wave+t));
  vec2 line=(axes.xy+swell)*vec2(sin(a),cos(a));
  vec2 delta=q-line;
  vec2 normal=normalize(vec2(sin(a),cos(a))/axes.xy);
  float along=dot(delta,normal);
  d=mix(length(delta),abs(along),smoothstep(0.,.055,3.141593*wrap-abs(angle)))/scale;
  w=mix(radius,axes.w*(1.+.29*cos(wave)+.2*sin(4.*wave)),sqrt(wrap))/scale;
  flow=vec2(cos(wave),sin(wave))*(.42+along/scale);
  activeShape=wrap;
 }else if(orbit>0.){
  vec2 q=p+path(phase,t);
  float angle=atan((q.y-bank*q.x)/tilt,q.x);
  float theta=mod(angle-phase+TAU*1.5,TAU)-TAU*.5;
  float span=3.141593*orbit;
  float a=phase+clamp(theta,-span,span);
  d=length(q-path(a,t));
  w=mix(w,.036+.013*sin(3.*a-2.6*t)+.007*cos(5.*a-t),sqrt(orbit));
  flow=mat2(cos(t*.84),-sin(t*.84),sin(t*.84),cos(t*.84))*q;
 }else if(fall>0.&&split==0.){
  // Taper continuously from the head along a bent, trailing centerline.
  vec2 dir=vec2(cos(motion),sin(motion));
  vec2 local=vec2(-dot(p,dir),dot(p,vec2(-dir.y,dir.x)));
  float reach=2.4*w*fall;
  float u=clamp(local.x/max(.0001,reach),0.,1.);
  float bend=.42*sin(t*2.)*u*u*reach;
  d=length(local-vec2(u*reach,bend));
  w*=inversesqrt(1.+.8*fall)*(1.-.82*fall*u);
  flow=local+vec2(-t*.094,0.);
 }else if(split>=1.){
  vec3 b=parts[beadID];
  d=length(px-b.xy)/scale;
  w=b.z/scale;
  flow=px/scale;
 }else if(split>0.){
  float field=d-w;
  for(int i=0;i<17;i++){
   vec3 b=parts[i];
   if(b.z<.3)continue;
   float dist=(length(px-b.xy)-b.z)/scale;
   field=joinWater(field,dist,.018*sin(split*3.14159)+.0001);
  }
  w=max(w,parts[0].z/scale);
  d=max(0.,field+w);
  flow=px/scale;
 }
 if(bead==0.&&d>w+.028)discard;
 float ripple=noise(flow*13.+.28*t);
 float fine=noise(flow*39.-t*.36+vec2(ripple*.65));
 float grit=noise(flow*82.+fine*.48);
 float detail=mix(.15,1.,activeShape);
 float surface=w+detail*(.019*ripple+.006*fine+.002*grit);
 float edge=surface-d;
 float aa=max(fwidth(edge),.0001);
 float z=sqrt(max(.0000001,surface*surface-d*d))+detail*(.0028*ripple+.0008*fine);
 // Convert the projected height gradient back to physical slope.
 vec2 slope=vec2(dFdx(z),dFdy(z))*scale*resolution/screen;
 if(bead==0.&&edge< -aa)discard;
 vec3 n=normalize(vec3(-slope,1.));
 vec3 v=vec3(0.,0.,1.);
 vec3 ref=world(reflect(-v,n));
 vec3 into=refract(-v,n,1./1.333);
 vec3 exitRay=world(normalize(2.*into+v));
 vec2 st=vec2(uv.x,1.-uv.y);
 vec2 samplePoint=clamp(st*.74+.13+vec2(1.,-1.)*exitRay.xy*.49,.01,.99);
 vec3 base=textureLod(forest,samplePoint,1.25).rgb;
 vec2 env=vec2(.5+.46*ref.x,.5-.47*ref.y);
 vec3 light=textureLod(forest,env,1.).rgb;
 vec4 art=textureLod(project,vec2(env.x,1.-env.y),1.).rgba;
 light=mix(light,art.rgb,art.a*.58*orbit);
 float fresnel=.0204+.9796*pow(1.-clamp(n.z,0.,1.),5.);
 float sun=max(0.,dot(ref,normalize(vec3(.45,.72,.56))));
 vec3 radiance=mix(base*base*.76,light*light*2.1,.12+.88*fresnel);
 radiance+=light*light*pow(max(0.,ref.y),7.)*1.8;
 radiance+=vec3(.8*pow(sun,32.)+2.6*pow(sun,140.));
 vec3 result=sqrt(radiance/(1.+radiance*.72));
 vec2 coords=p/max(.00001,2.38*radius/scale)+.5;
 vec4 glass=texture(lens,coords);
 float depth=clamp(z/max(w,.0001),0.,1.);
 float band=clamp(.44*depth+.45*st.y+.19*sin(4.*st.x+time*.58+ref.x),0.,1.);
 vec3 ocean=mix(shallow,deep,band);
 float luminance=dot(result,vec3(.26,.61,.13));
 result=mix(result,ocean*(.48+1.12*luminance),.54*tint*(1.-smoothstep(.57,1.,luminance)));
 glass.rgb=mix(glass.rgb,ocean*(.42+length(glass.rgb)*.65),.31*tint);
 float absorb=smoothstep(0.,.16,max(activeShape,split));
 color=mix(vec4(glass.rgb,glass.a),vec4(result,(.89+.11*fresnel)*smoothstep(-aa,aa,edge)),absorb);
 if(clearDrop>0.){
  vec3 bank=textureLod(woodland,clamp(st+exitRay.xy*.24,.01,.99),1.2).rgb;
  vec3 trees=textureLod(woodland,env,1.).rgb;
  vec3 water=mix(bank*1.16,trees*1.53,.08+.9*fresnel);
  water+=vec3(.55*fresnel+1.8*pow(sun,55.));
  color=mix(color,vec4(water,(.71+.29*fresnel)*smoothstep(-aa,aa,edge)),clearDrop);
 }
 if(bead>0.){
  vec2 q=p/max(w,.00001);
  q.y=(q.y-.035)*(1.+.052*sin(3.08*t))+.035;
  vec4 model=texture(lens,clamp(.5+q/2.38,.001,.999));
  color=mix(color,model,bead);
 }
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
 uniform vec3 parts[17];
 uniform vec2 screen;
 uniform float split;
 flat out int beadID;
 void main(){
  beadID=gl_InstanceID;
  vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);
  if(split>=1.){
   vec3 bead=parts[gl_InstanceID];
   vec2 corner=vec2(gl_VertexID%2,gl_VertexID/2)*2.-1.;
   p=((bead.xy+corner*(bead.z+6.))/screen*2.-1.)*vec2(1.,-1.);
  }
  gl_Position=vec4(p,0.,1.);
 }`)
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
 const forest=plate('weather0.webp'),woodland=plate('woodland.webp')
 const projects=[0,1,2].map(i=>plate('product-'+i+'.webp'))
 const lens=plate('still.webp?v=2')
 gl.uniform1i(loc('project'),1)
 gl.uniform1i(loc('lens'),2)
 gl.uniform1i(loc('woodland'),3)
 return draw
 function draw(state){
  last=state
  const {time,orbit,fall,phase,split,scale,radius,x,y,parts,quality,motion,wrap,axes,view}=state
  const ratio=Math.min(Math.max(1.25,devicePixelRatio),2.5,2400/Math.max(innerWidth,innerHeight))*quality
  const w=Math.round(innerWidth*ratio),h=Math.round(innerHeight*ratio)
  if(w!==canvas.width||h!==canvas.height){canvas.width=w;canvas.height=h;gl.viewport(0,0,w,h)}
  gl.uniform2f(loc('resolution'),w,h)
  gl.uniform2f(loc('screen'),innerWidth,innerHeight)
  gl.uniform2f(loc('anchor'),x,y)
  for(const [key,value] of Object.entries({time,orbit,fall,phase,split,scale,radius,motion,yaw:view.yaw,pitch:view.pitch,bank:view.bank,tilt:view.tilt,macro:view.macro}))gl.uniform1f(loc(key),value)
  gl.uniform3fv(loc('shallow'),view.shallow)
  gl.uniform3fv(loc('deep'),view.deep)
  gl.uniform1f(loc('tint'),view.tint)
  gl.uniform1f(loc('clearDrop'),view.clearDrop)
  gl.uniform4fv(loc("axes"),axes)
  gl.uniform1f(loc("wrap"),wrap)
  if(split)gl.uniform3fv(loc('parts[0]'),parts)
  const project=projects[document.querySelector('.color-1')?1:document.querySelector('.color-2')?2:0]
  ;[forest,project,lens,woodland].forEach((texture,i)=>{
   gl.activeTexture(gl.TEXTURE0+i)
   gl.bindTexture(gl.TEXTURE_2D,texture)
  })
  gl.disable(gl.SCISSOR_TEST)
  gl.clear(gl.COLOR_BUFFER_BIT)
  if(!split&&!wrap){
   const pad=Math.ceil((orbit?scale*.86:radius*(1.4+2.7*fall)+scale*.026)*ratio)
   gl.enable(gl.SCISSOR_TEST)
   gl.scissor(Math.floor(x*ratio)-pad,h-Math.floor(y*ratio)-pad,pad*2+2,pad*2+2)
  }
  if(split>=1)gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,17)
  else gl.drawArrays(gl.TRIANGLES,0,3)
 }
}
