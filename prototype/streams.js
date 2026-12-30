// Raymarched smooth water, refracting a plate of whatever is behind it.
const F=AA=>`#version 300 es
precision highp float;
#define AA ${AA}
uniform sampler2D bg,env;uniform vec2 res;uniform float t;uniform int scene,half_;uniform vec3 tint;out vec4 o;
float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
mat3 rx(float a){float c=cos(a),s=sin(a);return mat3(1,0,0,0,c,-s,0,s,c);}
mat3 ry(float a){float c=cos(a),s=sin(a);return mat3(c,0,s,0,1,0,-s,0,c);}
mat3 rz(float a){float c=cos(a),s=sin(a);return mat3(c,-s,0,s,c,0,0,0,1);}
const float R0=.72;
vec3 loc(vec3 p){p-=vec3(.75,-.03,0.);return rx(.66)*(rz(.12)*p);}
float hs(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
// value noise, periodic in x so it can stream round the loop without a seam
float vn(vec3 p,float N){vec3 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);
 #define H(A,B,C) hs(vec3(mod(i.x+A,N),i.y+B+40.,i.z+C+80.))
 return mix(mix(mix(H(0.,0.,0.),H(1.,0.,0.),f.x),mix(H(0.,1.,0.),H(1.,1.,0.),f.x),f.y),mix(mix(H(0.,0.,1.),H(1.,0.,1.),f.x),mix(H(0.,1.,1.),H(1.,1.,1.),f.x),f.y),f.z)-.5;}
uniform vec4 D[24];uniform int nd,streams;
uniform int focus;
float cen(int i,float s){float f=float(i)-1.;
 if(streams==1){float k=smoothstep(-.62,.75,s);return f*(1.28*k+.05*(1.-k))+.045*sin(s*5.+f*2.+2.)*k;}
 if(streams==2){float k=1.-smoothstep(-.15,1.0,s);return -.06-f*(.44*k+.05*(1.-k))+.04*sin(s*4.+f*2.)*k;}
 if(streams==3)return f*1.08+.012*sin(s*7.+f*3.);
 return i==1?-.30+.045*sin(s*6.):99.;}
float ring(vec3 p){float d=9.;bool hz=streams==2;float s=hz?p.x:p.y,c=hz?p.y:p.x,fl=hz?-t:t;
 if(streams>0){
  vec3 q=vec3(s*5.+fl*.9+60.,c*9.+30.,p.z*9.);float n1=vn(q,999.),n2=vn(vec3(s*11.+fl*1.6+60.,c*24.+30.,p.z*22.),999.),n3=vn(vec3(s*30.+fl*2.4+90.,c*55.+60.,p.z*50.),999.);
  for(int i=0;i<3;i++){float x=cen(i,s);if(x>50.)continue;float dx=(cen(i,s+.004)-x)/.004;
   float w=.040+.016*sin(s*6.+fl*2.+float(i)*2.)+.009*sin(s*15.+fl*3.+float(i));
   if(streams==1){w+=.10*smoothstep(-.35,-.95,s);w*=1.-smoothstep(.44,.52,s);}
   if(streams==2){w+=.05*smoothstep(.35,1.3,s);w*=smoothstep(-1.12,-1.0,s);}
   if(streams==3){w=.062+.012*sin(s*5.+fl*2.+float(i)*2.)+.05*smoothstep(-.40,-.62,s);w*=1.-smoothstep(.47,.58,s);}
   if(streams==4){w=w*.62;w*=1.-smoothstep(.60,.68,s);}
   float cc=(c-x)/sqrt(1.+dx*dx),far=length(vec2(cc,p.z))-w;
   if(w<.004||(streams==3&&s<-.66)){continue;}
   if(far>.16){d=min(d,far-.08);continue;}
   float e=length(vec2(cc,p.z*1.35))-w+w*(.95*n1+.55*n2)+.012*n3*smoothstep(.3,1.,abs(cc)/w);
   d=smin(d,e,.06);
   float g=.040;vec3 k=vec3(s+fl*.10,cc,p.z)/g,id=floor(k),f=fract(k)-.5;float o_=length((id.yz+.5)*g)-w;
   float sp=streams==3?1.+3.*smoothstep(-.42,-.60,s):1.;
   if(hs(id+float(i)*37.+50.)<.17*sp*exp(-max(o_,0.)*(streams==3?16.:26.))&&o_>-.01)d=min(d,length((f-.4*(vec3(hs(id+53.),hs(id+55.),hs(id+59.))-.5))*g)-g*(.07+.2*pow(hs(id+63.),3.)));else d=min(d,max(g*.35,d*.6));}
 }
 for(int i=0;i<nd;i++){vec4 b=D[i];vec3 q=p-vec3(b.xy,0);float w=b.w;q.xy*=vec2(1.-.05*sin(w),1.+.07*sin(w));q.x+=.05*q.y*sin(w*2.);d=smin(d,length(q*vec3(1.,1.02,1.12))-b.z,.045);}
 return d;}
vec3 hue(float x){x=fract(x)*5.;
 vec3 k[6]=vec3[6](vec3(.10,.95,.62),vec3(.08,.80,1.),vec3(.22,.42,1.),vec3(.66,.36,1.),vec3(1.,.58,.30),vec3(.10,.95,.62));
 int i=int(x);return mix(k[i],k[i+1],smoothstep(0.,1.,fract(x)));}
float h3(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
// fizz: rising bubbles met by the refracted ray inside the water
vec2 fizz(vec3 o,vec3 d,float th){vec2 r=vec2(0);
 for(int L=0;L<2;L++){float g=L==0?.040:.021,sp=L==0?.075:.045;vec3 sh=vec3(0,-t*sp,0);
  for(int i=0;i<14;i++){float s=th*(float(i)+.5)/14.;vec3 q=(o+d*s+sh)/g,id=floor(q);float h=h3(id+float(L)*17.);
   float cl=.5+.5*sin(q.x*g*9.+sin(q.y*g*7.+2.)*2.+q.z*g*5.);if(h<.985-.12*cl*cl)continue;vec3 c=id+.32+.36*vec3(h3(id+3.),h3(id+7.),h3(id+11.));float rad=.10+.20*fract(h*31.);
   vec3 e=c-q;vec3 u=e-d*dot(e,d);float x=length(u)/rad;
   if(x<1.){r.x=max(r.x,smoothstep(.45,.95,x)*(1.-smoothstep(.95,1.,x)*.5));r.y=max(r.y,smoothstep(.35,.0,length(u.xy/rad-vec2(.3,-.35))));}}}
 return r;}
float el(vec3 p,vec3 c,vec3 r){p-=c;float k=length(p/r);return k*(k-1.)/length(p/(r*r));}
float drops(vec3 p){p.y+=.09;
 float d=9.;
 // left: a parent drop necking into two, middle: just released, right: settled
 d=el(p,vec3(-1.,.21,0),vec3(.165,.15,.14));
 d=smin(d,el(p,vec3(-.98,-.13,0),vec3(.115,.13,.11)),.16);
 d=min(d,el(p,vec3(-.98,-.47,0),vec3(.105,.112,.1)));
 d=min(d,el(p,vec3(0.,.24,0),vec3(.155,.142,.14)));
 d=min(d,el(p,vec3(0.,-.10,0),vec3(.125,.137,.12)));
 d=min(d,el(p,vec3(.012,-.285,0),vec3(.022,.026,.02)));
 d=min(d,el(p,vec3(0.,-.47,0),vec3(.112,.104,.1)));
 for(int i=0;i<3;i++)d=min(d,el(p,vec3(1.,.24-.35*float(i),0),vec3(.125,.121,.11)));
 return d;
}
float map(vec3 p){return scene==0?ring(p):drops(p);}
vec3 nor(vec3 p){vec2 e=vec2(.0022,0);return normalize(vec3(map(p+e.xyy)-map(p-e.xyy),map(p+e.yxy)-map(p-e.yxy),map(p+e.yyx)-map(p-e.yyx)));}
vec3 sky(vec3 r){
 vec3 c=textureLod(env,vec2(.5+.42*r.x,.42-.40*r.y),4.).rgb;c=c*c*1.5;
 float key=smoothstep(.05,.0,abs(r.y-.80)-.09)*smoothstep(.5,.2,abs(r.x+.25));
 float rim=smoothstep(.06,.0,abs(r.x-.86)-.05)*smoothstep(.55,.2,abs(r.y));
 return c+vec3(.86,1.,.97)*(key*1.7+rim*.55);
}
vec3 plate(vec2 uv,float l){vec3 c=textureLod(bg,clamp(uv,.002,.998),l).rgb;return c*c;}
void main(){
 vec2 col=vec2(0);vec4 acc=vec4(0);
 for(int s=0;s<AA;s++){
 vec2 f=gl_FragCoord.xy+vec2(float(s&1),float(s>>1))*.5-.25;
 vec2 q=(2.*f-res)/res.y;vec3 ro=vec3(q*.0,5.),rd=normalize(vec3(q/5.,-1.));
 float d,z=3.6;bool hit=false;
 for(int i=0;i<190;i++){vec3 p=ro+rd*z;d=map(p)*.62;
  if(half_==1&&p.z<0.)break;
  if(half_==2&&p.z>0.){z+=max(d,.01);continue;}
  if(d<.0009){hit=true;break;}z+=d;if(z>6.4)break;}
 if(!hit)continue;
 vec3 p=ro+rd*z,n=nor(p),v=-rd;
 float fr=.02+.98*pow(1.-max(dot(n,v),0.),5.);
 vec3 r1=refract(rd,n,.75);float th=.012;
 for(int i=0;i<44;i++){float e=-map(p+r1*th);if(e<.0008)break;th+=max(e,.002);}
 vec3 q2=p+r1*th,n2=-nor(q2),r2=refract(r1,n2,1.333);if(dot(r2,r2)<.01)r2=reflect(r1,n2);
 vec2 uv=f/res;vec2 off=(q2.xy-p.xy)*vec2(res.y/res.x,1.)*.5+r2.xy*vec2(res.y/res.x,1.)*.26;
 vec3 tr;tr.r=plate(uv+off*.97,1.).r;tr.g=plate(uv+off,1.).g;tr.b=plate(uv+off*1.03,1.).b;
 tr=tr*1.55+sky(r2)*.22;
 vec3 lp=loc(p);float an=p.x*.17-p.y*.12+.1;
 vec3 T=hue(an+.10*sin(an*12.57+t*.4)+t*.085+p.y*.12),T2=hue(an+t*.085+.22+q2.y*.12);
 tr*=mix(vec3(1.),exp(-th*(1.05-T)*11.),.95);
 float ndv=max(dot(n,v),0.);
 float ca=pow(max(dot(-n2,normalize(vec3(.35,-.8,.3))),0.),4.);
 vec3 c=tr+T*(1.-exp(-th*5.))*.34+T2*ca*.55;
 vec2 fz=fizz(p,r1,th);c+=(mix(T,vec3(1.),.6))*fz.x*.42+fz.y*.9;
 float rough=1.-abs(dot(n,normalize(n+nor(p+vec3(.012,.009,0.)))));
 float foam=clamp(rough*5.,0.,1.)*.30+smoothstep(.05,.0,th)*.16;
 c+=mix(vec3(.80,.95,1.),T,.35)*foam;
 c=mix(c,sky(reflect(rd,n))*mix(vec3(1.),T,.25),fr);
 c+=vec3(1.)*pow(max(dot(reflect(rd,n),normalize(vec3(-.45,.72,.55))),0.),260.)*2.4;
 c+=mix(T,T2,.5)*.85*pow(1.-ndv,2.4);
 if(focus>0){float sc=streams==2?p.x:p.y,cr=streams==2?p.y:p.x;float on=smoothstep(.22,.12,abs(cr-cen(focus-1,sc)));if(streams==1&&p.y<-.45)on=.55;c=mix(tr*.55+vec3(.02,.03,.04)+c*.10,c*1.25,on);}
 acc+=vec4(sqrt(c/(1.+.35*c)),1.);
 }
 if(acc.a<.5)discard;o=vec4(acc.rgb/acc.a,acc.a/float(AA));
}`;
export function maker(cv,AA){
 const g=cv.getContext('webgl2',{premultipliedAlpha:false,preserveDrawingBuffer:true}),p=g.createProgram();
 for(const [k,x] of [[g.VERTEX_SHADER,`#version 300 es
void main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0,1);}`],[g.FRAGMENT_SHADER,F(AA)]]){const h=g.createShader(k);g.shaderSource(h,x);g.compileShader(h);if(!g.getShaderParameter(h,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(h));g.attachShader(p,h)}
 g.linkProgram(p);g.useProgram(p);const L=n=>g.getUniformLocation(p,n),tx={};
 async function tex(n,u,i){const m=new Image;m.src=u;await m.decode();g.activeTexture(g.TEXTURE0+i);tx[n]??=g.createTexture();g.bindTexture(g.TEXTURE_2D,tx[n]);g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL,n=='bg');g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,m);g.generateMipmap(g.TEXTURE_2D);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR_MIPMAP_LINEAR);for(const w of [g.TEXTURE_WRAP_S,g.TEXTURE_WRAP_T])g.texParameteri(g.TEXTURE_2D,w,g.CLAMP_TO_EDGE);g.uniform1i(L(n),i)}
 return async(bg,t,half,ds,st,fo)=>{if(!tx.env)await tex('env','../dist/woodland.webp',1);await tex('bg',bg,0);g.viewport(0,0,cv.width,cv.height);g.clear(g.COLOR_BUFFER_BIT);g.uniform2f(L('res'),cv.width,cv.height);g.uniform1f(L('t'),t);g.uniform1i(L('scene'),0);g.uniform4fv(L('D[0]'),ds.flat());g.uniform1i(L('focus'),fo||0);g.uniform1i(L('nd'),ds.length);g.uniform1i(L('streams'),st);g.uniform1i(L('half_'),half);g.drawArrays(g.TRIANGLES,0,3);g.finish()}
}