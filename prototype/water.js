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
float ring(vec3 w){
 vec3 p=loc(w);float a=atan(p.z,p.x),u=a/6.28318+.5;
 float fl=t*.055;
 // two crescents: steep blunt head, long thinning tail
 float q=2.*(a+.42*t*.6)+1.05,cr=.5+.5*sin(q+.55*sin(q));
 float big=.84+.16*sin(a+.25*t+2.2);
 float W=.020+.178*pow(cr,1.25)*big;
 float R=R0+.035*sin(2.*a+.5*t)+.030*sin(3.*a-.6*t+1.7)+.35*(W-.07);
 float y=.05*sin(2.*a+1.-.45*t)+.03*sin(3.*a+.8*t);
 vec2 c=vec2(length(p.xz)-R,p.y-y);
 float far=length(c)-W;
 if(far>.22)return far-.12;
 float sw=u+c.x*.35; // shear: outer water lags, so folds sweep back
 float n1=vn(vec3((sw-fl*1.2)*14.,c*7.+t*.12),14.);
 float n2=vn(vec3((sw-fl*1.7)*34.,c*17.-t*.2),34.);
 float n3=vn(vec3((sw-fl*2.1)*90.,c*42.+t*.3),90.);
 float edge=smoothstep(.35,1.1,abs(c.x)/W);
 float d=length(c*vec2(1.,1.55))-W;
 d+=W*(.85*n1+.50*n2)+edge*(.040*n2+.024*n3)+.0035*n3;
 // torn sheet: filaments lifted off the rim
 // spray: jittered drops in a cell grid, denser and larger near the water
 for(int L=0;L<2;L++){float g=L==0?.062:.034,N=floor(6.28318*R0/g);
  vec3 k=vec3((u-fl*(L==0?1.5:2.))*N,c/g+vec2(float(L)*5.,0));vec3 id=floor(k),f=fract(k)-.5;id.x=mod(id.x,N);
  float h=hs(id+float(L)*31.+7.);vec2 cc=(id.yz+.5-vec2(float(L)*5.,0))*g;float out_=length(cc*vec2(1.,1.4))-W;
  float pr=(out_<-.012?0.:(L==0?.26:.40))*exp(-max(out_,0.)*(L==0?24.:19.))*(.35+.65*cr);
  if(h<pr){vec3 j=vec3(hs(id+3.),hs(id+5.),hs(id+9.))-.5;float r=g*(.06+.19*pow(hs(id+13.),3.5));
   d=min(d,length((f-j*.45)*g)-r);}
  else d=min(d,max(g*.30,d*.6+.0));}
 return d;
}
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
 for(int i=0;i<190;i++){vec3 p=ro+rd*z;d=map(p)*.55;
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
 vec3 lp=loc(p);float an=atan(lp.z,lp.x)/6.2832;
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
 return async(bg,t,half)=>{if(!tx.env)await tex('env','../dist/woodland.webp',1);await tex('bg',bg,0);g.viewport(0,0,cv.width,cv.height);g.clear(g.COLOR_BUFFER_BIT);g.uniform2f(L('res'),cv.width,cv.height);g.uniform1f(L('t'),t);g.uniform1i(L('scene'),0);g.uniform1i(L('half_'),half);g.drawArrays(g.TRIANGLES,0,3);g.finish()}
}