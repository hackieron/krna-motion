import {uniforms} from './gl.js?v=1'
import {GRAVITY} from './motion.js?v=1'
// Draws the last scene: the ripple it opens from, the splash and the rebound,
// and the water of the contact form. contact.js decides what happens when.
//
// Passes, each no larger than it needs to be:
//  1. scene   ribbons, dotted floor and forest in one picture, with mipmaps
//  2. splash  the crown and the column as displaced meshes: what they add, how
//             much shows through, and how far they bend it. Only while they last
//  3. shape   distance to the water, its slope and folds, at half resolution
//  4. page    everything together
//
// Lengths are those of the approved drawings, 1600 x 900 or 780 x 1688, with y
// down. `unit` says how many page pixels one of them is.
export const BLOBS=28,FIELDS=4
// The splash is measured in its own unit: 430 of the lengths above.
export const SPLASH=430
const head=`#version 300 es
precision highp float;
`
const screen=head+`
void main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0,1);}`
const tools=`
float h2(vec2 p){p=fract(p*vec2(.1031,.1130));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.);}
float qn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);}
float wob(vec2 p,float z){return (qn(p/z+7.)-.5)+.4*(qn(mat2(.8,.6,-.6,.8)*p/z*1.9+19.)-.5);}
float bx(vec2 p,vec2 h,float r){vec2 q=abs(p)-h+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
vec3 hue(float x){x=fract(x)*5.;vec3 c[6]=vec3[6](vec3(.10,.95,.62),vec3(.08,.80,1.),vec3(.22,.42,1.),vec3(.66,.36,1.),vec3(1.,.68,.38),vec3(.10,.95,.62));int i=int(x);return mix(c[i],c[i+1],smoothstep(0.,1.,fract(x)));}
`
const sceneFrag=head+tools+`
uniform sampler2D ribbon,wood;
uniform vec2 S,size,hit;
uniform vec4 cover;
uniform float t,rings,unit,near,tall;
out vec4 o;
vec3 dots(vec2 p,vec3 c){
 // The floor of ink.js: rows of dots that shrink into the distance.
 vec2 q=p*unit,W=S*unit;
 float top=W.y*mix(.54,.64,tall),depth=W.y-top,g=(q.y-top)/depth;
 if(g<.0)return c;
 float shade=g<.38?g/.38*.686:mix(.686,.933,(g-.38)/.62);
 c=mix(c,mix(vec3(.020,.039,.133),vec3(.008,.020,.102),g),shade);
 if(g<.15)return c;
 float step_=min(63.,W.x*.105),at=(1./min(g,1.1)-1.)/.138;
 for(int k=-2;k<4;k++){
  float row=floor(at)+float(k);if(row<0.||row>29.)continue;
  float z=1./(1.+row*.138),gap=z*step_,i=floor((q.x-W.x*.5)/gap+.5);
  float lift=z*17.*sin(i*.39-t+row*.33)*cos(row*.37+t*.55),r=.45+2.15*z;
  vec2 d=(q-vec2(W.x*.5+i*gap,top+depth*z+lift))/vec2(1.,.48+.4*z);
  float x=q.x/W.x,light=.5+.5*cos(x*6.28+row*.24-t*1.1);
  float a=min(1.,(z-.19)*4.)*min(1.,(1.05-z)*3.)*(.48+.5*light);
  c=mix(c,mix(vec3(.36,.76,1.),mix(vec3(.80,.92,1.),vec3(.80,1.,.95),x),.35+.65*light),max(0.,a)*smoothstep(r+.7,r-.5,length(d)));
 }
 return c;
}
void main(){
 vec2 u=gl_FragCoord.xy/size,d=(u-hit)*S/S.y;
 // Quiet rings keep running out from where the drop left the water.
 float e=length(d*vec2(1.,1.25)),an=atan(d.y*1.25,d.x),w=0.,g=0.,run=fract(t*.09);
 for(int i=0;i<6;i++){
  float n=float(i)+run,r=.17*n*rings+.006*sin(an*4.+n*2.),k=(e-r)/.011,f=exp(-n*.28)*smoothstep(0.,1.,n)*smoothstep(6.,5.,n);
  w+=exp(-k*k)*k*f;g+=exp(-k*k)*f;
 }
 vec2 dir=normalize(d*vec2(1.,1.25)+1e-5),v=clamp(u+dir*w*vec2(.0042,.0062),.002,.998);
 vec4 b=texture(ribbon,v);
 vec3 c=mix(vec3(.010,.035,.080),b.rgb+vec3(.012,.047,.090)*(1.-b.a),mix(.6,1.,smoothstep(0.,.58,v.x)));
 c=dots(v*S,c);
 // The forest stays at both sides, and comes closer than the rest in the glide.
 vec2 f0=(v-hit)/near+hit;
 vec3 f=textureLod(wood,f0*cover.xy+cover.zw,2.2).rgb;
 f*=1.-.85*clamp(1.-f0.y/.36,0.,1.);
 f*=.35+.75*smoothstep(.10,.5,abs(u.x-.5))*smoothstep(.95,.35,u.y);
 c=1.-(1.-c)*(1.-f*vec3(.75,.95,1.05));
 float lit=max(0.,dot(dir,normalize(vec2(-.35,-.8))));
 c+=mix(vec3(.6,1.,1.),hue(an*.16+t*.1),.5)*g*.17*(.25+lit);
 o=vec4(c,1);
}`
// The distance to the water, as in the drawings: a sheet with dry patches,
// joined smoothly with any number of drops.
const shapeFrag=head+tools+`
uniform vec4 a[${BLOBS}],b[${BLOBS}],card,cp,F[${FIELDS}];
uniform float open[${FIELDS}],back[${FIELDS}],unit,t,code;
uniform int from,to;
uniform vec2 S,size;
layout(location=0) out vec4 o;
layout(location=1) out vec4 extra;
float sx(float a,float b,float k){float h=clamp(.5-.5*(a-b)/k,0.,1.);return mix(a,b,h)+k*h*(1.-h);}
float slab(vec2 p){
 vec2 slow=vec2(t*3.1,-t*2.3);
 float d=bx(p-card.xy,card.zw,min(cp.x,min(card.z,card.w)))+cp.y*wob(p+slow,95.)*2.+cp.y*.32*wob(p+90.-slow*2.,34.);
 for(int i=0;i<${FIELDS};i++){
  float g=open[i];if(g<=.001)continue;
  vec2 h=F[i].zw*mix(.12,1.,g);
  float far=bx(p-F[i].xy,h,min(22.,h.y));if(far>46.)continue;
  float e=far+19.*wob(p+vec2(float(i)*71.,0)+slow*.8,66.)+4.*wob(p*1.3+40.,30.)-back[i]+34.*(1.-smoothstep(0.,.22,g));
  d=sx(d,-e,20.);
 }
 return d;
}
void main(){
 vec2 p=gl_FragCoord.xy/size*S;
 float d=1e3,r=20.,id=0.;vec2 g=vec2(0);
 vec2 q0=p+vec2(sin(p.y*.045+t)+.6*sin(p.y*.09-t),sin(p.x*.04-t)+.6*sin(p.x*.083+t))*2.1;
 for(int i=from;i<to;i++){
  if(a[i].z+b[i].z<=0.)continue;
  vec2 v=b[i].xy-a[i].xy;float L=dot(v,v),h=L>1.?clamp(dot(q0-a[i].xy,v)/L,0.,1.):0.;
  vec2 q=q0-a[i].xy-v*h;float rr=mix(a[i].z,b[i].z,h)*(1.-b[i].w*pow(4.*h*(1.-h),.7)),l=length(q),e=l-rr,k=max(4.,min(20.,rr*.42));
  float m=clamp(.5+.5*(d-e)/k,0.,1.);
  d=mix(d,e,m)-k*m*(1.-m);g=mix(g,q/max(l,.01),m);r=mix(r,rr,m);id=mix(id,a[i].w,m);
 }
 vec3 fold=vec3(0);
 if(card.z>0.){
  float ds=slab(p),k=16.,m=clamp(.5+.5*(d-ds)/k,0.,1.);
  if(ds<60.){
   vec2 gs=vec2(slab(p+vec2(1.5,0))-slab(p-vec2(1.5,0)),slab(p+vec2(0,1.5))-slab(p-vec2(0,1.5)))/3.;
   g=mix(g,gs/max(length(gs),.3),m);
   // Low folds of the surface, and the light they gather.
   vec2 y=p+vec2(t*5.,t*3.7);
   float a0=wob(y,70.);fold.xy=vec2(wob(y+vec2(3,0),70.)-a0,wob(y+vec2(0,3),70.)-a0)*2.6;
   vec2 cw=y+vec2(wob(y,80.),wob(y+50.,80.))*46.;fold.z=pow(max(0.,1.-abs(wob(cw-t*4.,74.))*1.5),5.);
  }
  r=mix(r,24.,m);id=mix(id,cp.w+(p.y-card.y)*.00100+(p.x-card.x)*.00065,m);
  d=mix(d,ds,m)-k*m*(1.-m);
 }
 o=vec4(d,g,id);
 if(code>.5)o=vec4(d/128.+.5,g*.5+.5,fract(id));
 extra=vec4(fold.xy*2.+.5,fold.z,clamp(r/64.,.02,1.));
}`
const pageFrag=head+tools+`
uniform sampler2D scene,wood,sea,shape,more,splash,bent;
uniform vec2 S,size,hit;
uniform vec4 cover,area,F[${FIELDS}],bead[12];
uniform float open[${FIELDS}],focus[${FIELDS}],wrong[${FIELDS}];
uniform float t,R,zoom,unit,clear,code,wash,pond,deep;
uniform bool opening,water;
out vec4 o;
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);}
// The forest pond as the page shows it, for the ripple to bend.
vec3 before(vec2 u){
 u=clamp(u,.002,.998);
 vec3 c=texture(wood,u*cover.xy+cover.zw).rgb;
 if(pond>.5){vec4 s=texture(sea,vec2(u.x,u.y));c=mix(c,s.rgb,s.a);}
 vec2 q=(u-.5)*S;float g=dot(q,vec2(.906,.4226))/dot(S,vec2(.906,.4226))+.5;
 c=mix(c,vec3(.016,.075,.035),.5*clamp(1.-g/.8,0.,1.));
 c=mix(c,vec3(.016,.071,.059),clamp(1.-u.y/.36,0.,1.));
 return mix(c,vec3(.008,.039,.031),.68*clamp((u.y-.8)/.2,0.,1.));
}
// rgb and how much of it is ours: outside the ripple the page itself shows.
vec4 world(vec2 p,float l,vec2 bend){
 vec2 u=p/S;
 if(!opening)return vec4(textureLod(scene,clamp(u+bend,.001,.999),l).rgb,1.);
 u=(u-hit)/zoom+hit;vec2 d=(u-hit)*S/S.y;
 float fl=mix(3.1,1.25,smoothstep(.15,1.15,R)),e=length(d*vec2(1.,fl)),an=atan(d.y*fl,d.x);
 float edge=R*(1.+.045*sin(an*3.+1.)+.03*sin(an*7.-2.)+.02*sin(an*13.))+.02*min(1.,R*9.)*(ns(vec2(cos(an),sin(an))*5.+R*4.)-.5);
 float w=0.,g=0.;
 for(int i=0;i<4;i++){float r=edge*(1.-.24*float(i)),k=(e-r)/(.020+.028*R),amp=(1.-.2*float(i))*smoothstep(.0,.06,R);w+=exp(-k*k)*k*amp;g+=exp(-k*k*1.6)*amp;}
 vec2 dir=normalize(d*vec2(1.,fl)+1e-5),off=dir*w*vec2(.020,.030)*(1.-wash)+bend;
 float inn=R<=0.?0.:smoothstep(.012,-.012,e-edge),lit=max(0.,dot(dir,normalize(vec2(-.35,-.8))));
 inn=max(inn,wash);
 vec3 c=vec3(0);
 if(inn>0.)c=textureLod(scene,clamp(u+off*1.3,.001,.999),l).rgb*inn;
 if(inn<1.)c+=before(u+off)*(1.-inn);
 g*=1.-wash;
 c+=mix(vec3(.6,1.,1.),hue(an*.16+t*.1),.5)*g*.30*(.25+lit);
 return vec4(c,max(max(inn,step(1.001,zoom)),clamp(length(off)*500.+g*3.,0.,1.)));
}
void main(){
 vec2 p=vec2(gl_FragCoord.x,size.y-gl_FragCoord.y)/size*S;
 vec2 bend=vec2(0);vec4 film=vec4(0,0,0,1);
 if(area.z>0.){
  vec2 q=((p-hit*S)/zoom+hit*S-area.xy)/area.zw;
  if(q.x>0.&&q.y>0.&&q.x<1.&&q.y<1.){film=texture(splash,q);bend=texture(bent,q).xy;}
 }
 vec4 page=world(p,0.,bend);
 if(area.z>0.){
  float thin=1.-film.a;
  page.rgb=page.rgb*vec3(film.a*(1.-.12*min(1.,thin*2.5)),film.a,film.a)+film.rgb;
  page.a=max(page.a,clamp(length(bend)*500.+thin*20.+film.g*6.,0.,1.));
 }
 vec3 col=page.rgb;
 if(!water){o=vec4(col*page.a,page.a);return;}
 vec4 s=texture(shape,p/S);
 if(code>.5)s=vec4((s.x-.5)*128.,s.yz*2.-1.,s.w);
 float d=s.x;vec2 g=s.yz;
 vec4 m=texture(more,p/S);
 // The sheet has one thickness, 24, and everything else its own.
 float r=m.a*64.,sl=1.-smoothstep(1.,4.,abs(r-24.));
 float calm=0.;
 float glow=0.;vec3 tint=vec3(0);
 // Dry patches: the scene behind them, out of focus and dark enough to read on.
 for(int i=0;i<${FIELDS};i++){
  if(open[i]<=.001)continue;
  // No bubbles and less light under the labels.
  calm=max(calm,open[i]*smoothstep(26.,0.,bx(p-F[i].xy-vec2(66.-F[i].z,-F[i].w-24.),vec2(56.,15.),12.)));
  float e=bx(p-F[i].xy,F[i].zw*mix(.12,1.,open[i])+8.,24.);
  if(e>14.)continue;
  col=mix(col,world(p,3.,vec2(0)).rgb*.30+vec3(.004,.014,.022),smoothstep(6.,-6.,e)*.88*smoothstep(0.,.3,open[i]));
  tint+=mix(vec3(.12,.74,.66),vec3(.95,.38,.18),wrong[i])*max(focus[i],wrong[i]*.8)*smoothstep(12.,-4.,e);
 }
 if(d>52.){o=vec4(col*page.a,page.a);return;}
 // A few beads stay behind on the dry part.
 if(d>1.)for(int i=0;i<12;i++){
  vec2 q=(p-bead[i].xy)*vec2(1.,1.12);float l=length(q),e=l-bead[i].z;
  if(bead[i].z>0.&&e<d){d=e;g=q/max(l,.01);r=max(6.,bead[i].z*2.2);}
 }
 if(d>0.){
  col+=tint*exp(-abs(d-3.)*.16)*.8;
  col+=vec3(.35,.8,.85)*exp(-abs(d-4.)*.5)*.16*sl;
  col*=1.-exp(-d*.09)*.38;
  page.a=max(page.a,exp(-d*.09)*.8);
 }
 float cov=clamp(.5-d*unit,0.,1.);
 if(cov>0.){
  float bev=min(r,44.),x=clamp(1.+d/bev,0.,1.);
  vec3 nn=vec3(g*pow(x,1.4),sqrt(max(0.,1.-pow(x,2.8))));
  nn=normalize(nn+vec3((m.xy-.5)*.5,0.)*(1.-x)*sl);
  vec3 c=hue(s.w);
  vec2 ref=nn.xy*mix(-46.*x,-150.*pow(x,.8),clear)/S;
  vec3 bg=vec3(world(p,1.,ref*1.06).r,world(p,1.,ref).g,world(p,1.,ref*.94).b);
  float Lt=max(0.,dot(nn,normalize(vec3(-.42,-.72,.55)))),rim=pow(x,6.);
  vec3 w=bg*mix(vec3(1.),c,.45)*1.25+c*(.15+.34*pow(max(0.,dot(nn.xy,normalize(vec2(.4,.9)))),1.5))+mix(c,vec3(1.),.6)*rim*.55;
  vec3 plain=mix(w,w*.62+vec3(.0,.02,.03),(1.-x)*.75)+c*m.z*.55*.16*(1.-x);
  // Icons and words lie on the drops, so their middle is a little deeper.
  w=mix(mix(w,w*.50,(1.-x)*.85*(1.-clear)*deep),plain,sl);w*=1.-.32*calm;
  if(clear>0.){
   float ev=pow(1.-clamp(nn.z,0.,1.),2.2);
   vec3 er=pow(textureLod(wood,vec2(.5+nn.x*.35,.40+nn.y*.35),3.).rgb,vec3(1.2))*2.2;
   vec3 v=min(bg,vec3(.80))*vec3(.62,.98,.95)*(.42+.62*pow(clamp(nn.z,0.,1.),1.3))*(1.-.30*smoothstep(.2,-.8,nn.x*.5-nn.y))+er*ev*.7+c*.26*ev+vec3(.6,.95,1.)*pow(max(0.,dot(nn.xy,normalize(vec2(.45,.8)))),3.)*x*.34;
   w=mix(w,v,clear);Lt=mix(Lt,pow(Lt,2.2),clear);
  }
  w+=pow(Lt,46.)*1.5+.35*(1.-clear)*smoothstep(.86,.95,Lt)*(.4+.6*ns(p*.03));
  // Bubbles rise inside, two sizes at two speeds.
  for(int k=0;k<2;k++){
   float z=k==0?15.:25.;vec2 q=p+vec2(3.*sin(p.y*.03+t*.9+float(k)*2.),t*(k==0?7.:11.));
   vec2 i=floor(q/z),f=fract(q/z)-.5;float e=h2(i+float(k)*31.);
   if(e>mix(.80,.93,sl)&&d<-7.){
    vec2 o2=.45*(vec2(h2(i+3.),h2(i+7.))-.5);float R2=.10+.13*h2(i+11.),l=length(f-o2);
    w+=vec3(.8,1.,1.)*smoothstep(-7.,-12.,d)*(1.-calm)*mix(smoothstep(-.62,-.45,d/r),1.,max(sl,clear))*(smoothstep(R2,R2*.8,l)*smoothstep(R2*.45,R2*.95,l)*.42+smoothstep(R2*.4,0.,length(f-o2+R2*.4))*.5);
   }
  }
  col=mix(col,w,cov);page.a=max(page.a,cov);
 }
 o=vec4(col*page.a,page.a);
}`
// The splash. The shapes and the shading are those of the drawings, where rays
// were marched through them. Here they are thin meshes, drawn back to front.
const form=`
uniform float age,power,ball,neck,column;
uniform vec4 area; // the part of the page this buffer shows
uniform vec2 spot;
uniform float gravity;
uniform highp int part;
const float TAU=6.2831853;
float hh(float n){return fract(sin(n*78.233+1.7)*43758.547);}
#define CT (age*1.72)
#define LIFE .74
float HB(){return power*.33*sin(3.14159*pow(clamp(age/LIFE,0.,1.),.62));}
float r0(){return sqrt(power)*(.15*smoothstep(0.,.10,age)+.26*pow(CT,.6));}
float rim(float a){return HB()*(.78+.17*sin(a*2.+.9)+.13*sin(a*3.-1.3)+.09*sin(a*5.+2.1)+.05*sin(a*9.));}
float wall(float y,float a){return r0()+.30*y+.85*y*y+.012*sin(a*4.+y*9.)+.007*sin(a*11.-y*16.);}
vec4 view(vec3 p){
 float an=.33;vec3 f=vec3(0,-sin(an),-cos(an)),up=vec3(0,cos(an),-sin(an)),v=p+f*4.5;float z=dot(v,f);
 vec2 q=spot+vec2(v.x,-dot(v,up))*4.5/z*430.;
 vec2 n=(q-area.xy)/area.zw*2.-1.;
 return vec4(n,(z-4.5)*.3,1.);
}`
const meshVertex=head+form+`
uniform ivec2 grid;
out vec3 P,N;out float base;
vec3 along(float s,vec3 o,vec3 v,float L,float sway,vec3 side){return o+v*L*s+side*sway*sin(s*2.6)*s;}
vec3 at(float i,float j,int id){
 float a=i/float(grid.x)*TAU,v=j/float(grid.y);
 if(part==0){
  float h=rim(a),y=v*h,near=smoothstep(-.35,.35,sin(a));
  float w=.0055+.030*exp(-max(y,0.)/.018)+.004*smoothstep(h*.5,h,y)+.0022*sin(a*17.+y*30.);
  float q=wall(y,a)+mix(-w,w,near);
  return vec3(cos(a)*q,y,sin(a)*q);
 }
 if(part==1){
  float h=rim(a),b=v*TAU,R=(.0098+.0032*sin(a*7.))*smoothstep(0.,.05,h),q=wall(h,a)+cos(b)*R;
  return vec3(cos(a)*q,h+sin(b)*R,sin(a)*q);
 }
 if(part==2){
  float f=float(id),A=(f+.85*hh(f))*.41888,H=rim(A),ca=cos(A),sa=sin(A),grow=smoothstep(.0,.15,age);
  float L=(.05+.30*pow(hh(f+20.),1.8))*max(.3,HB()/.3)*grow,lean=.45+.5*hh(f+9.);
  vec3 o=vec3(ca*wall(H,A),H,sa*wall(H,A)),dir=normalize(vec3(ca*lean,1.,sa*lean)+.35*(vec3(hh(f+3.),0,hh(f+5.))-.5));
  // Some let their drop go: the thread thins until it parts.
  float part_=hh(f+61.)>.42?smoothstep(.16,.42,age):0.,far=part_*max(0.,age-.2)*.30;
  float B=(.009+.013*hh(f+13.))*grow,tip=L+far,s=v*(tip+B*1.1)/tip,y=s*tip;
  float th=(.0062*(hh(f+31.)>.55?.65:1.)+.019*exp(-y/.022))*(1.-part_*smoothstep(.35,.8,s)*smoothstep(1.2,.95,s));
  float e=(y-tip)/B,bl=B*sqrt(max(0.,1.-e*e)),R=(th*step(e,0.)+bl+sqrt((th*step(e,0.)-bl)*(th*step(e,0.)-bl)+.00001*step(e,.98)))*.5;
  if(v>.999)R=0.;
  R*=smoothstep(0.,.04,H)*step(.22,hh(f+50.));
  vec3 side=vec3(-sa,0,ca),c=along(s,o,dir,tip,.035,side),u=normalize(cross(dir,side));
  return c+R*(side*cos(a)+u*sin(a));
 }
 // The rebound: a column with a drop on its head.
 float top=neck<1.?ball+.10*.98:column,y=pow(v,.85)*top,k=y/max(.05,neck<1.?ball:column+.145)*.845;
 float up=smoothstep(.0,.35,top);
 float C=(.036+.060*exp(-y/.060)*up+.012*sin(k*19.+1.)*smoothstep(.1,.3,k)-.020*smoothstep(.42,.68,k)*smoothstep(.35,.8,top))*mix(1.6,1.,up);
 float R;
 if(neck<1.){
  C*=1.-.93*neck*exp(-pow((k-.70)/.085,2.));C*=smoothstep(ball-.015,ball-.105,y);
  float e=(y-ball)/.92,rb=.098*mix(.62,1.,smoothstep(.0,.75,ball))+.006*sin(e*22.+1.)*smoothstep(.3,.8,ball),bl=sqrt(max(0.,rb*rb-e*e));
  R=(C+bl+sqrt((C-bl)*(C-bl)+.0016*smoothstep(1.9,1.,abs(e)/rb)*smoothstep(1.,.8,v)))*.5;
 }else R=C*smoothstep(-.02,.26,column)*sqrt(max(0.,1.-pow(y/max(.01,column),5.)));
 if(v>.999)R=0.;
 vec3 ax=vec3(.018*sin(k*5.+.6)-.006,y,.012*sin(k*6.));
 return ax+vec3(cos(a)*R,0,sin(a)*R);
}
void main(){
 int each=grid.x*grid.y*6,id=gl_VertexID/each,n=gl_VertexID%each,quad=n/6,c=n%6;
 float i=float(quad%grid.x)+float(c==1||c==4||c==5),j=float(quad/grid.x)+float(c==2||c==3||c==5);
 P=at(i,j,id);
 float s=j>=float(grid.y)?-.5:.5;
 vec3 x=at(i+.5,j,id)-P,y=(at(i,j+s,id)-P)*sign(s);
 if(length(x)<1e-6)x=at(i+.5,j-.5,id)-at(i-.5,j-.5,id);
 N=cross(y,x);N/=max(length(N),1e-9);
 base=part==3?P.y:1.;
 gl_Position=view(P);
}`
const pointVertex=head+form+`
uniform float dots;
void main(){
 float f=float(gl_VertexID)+70.,A=hh(f)*TAU,s=hh(f+4.),late=.05+.17*hh(f+8.),T=age-late;
 vec3 p;float r;
 if(gl_VertexID<26){
  // Shed by the crown, thrown under the one gravity.
  float R=(.16+.20*pow(late*1.72,.6)),out_=.25+.75*hh(f+2.);
  p=vec3(cos(A)*(R+out_*T),.10+(.7+1.35*s)*sqrt(power)*T-.5*gravity*T*T,sin(A)*(R+out_*T));
  r=.0045+.014*pow(hh(f+6.),1.8);
 }else{
  // Shed by the column.
  T=age-.50-.2*hh(f+8.);float g=.03+.32*hh(f+2.);
  p=vec3(cos(A)*g*T*2.2,.1+(1.6+1.7*s)*T-.5*gravity*T*T,sin(A)*g*T*2.2);
  r=(.005+.013*pow(hh(f+6.),2.))*step(.9,power);
 }
 r*=step(0.,T)*smoothstep(-.02,.03,p.y);
 gl_Position=view(p);gl_PointSize=max(1.,2.*r*430.*dots+1.);
 if(r<.0005)gl_Position=vec4(9,9,9,1);
}`
const light=`
uniform sampler2D wood;
layout(location=0) out vec4 o;
layout(location=1) out vec4 bent;
const vec3 rd=vec3(0,-.32404,-.94604);
vec3 seen(vec3 rf){return pow(textureLod(wood,vec2(.5+.32*rf.x,.42-.42*rf.y),3.2).rgb,vec3(1.35))*2.6+vec3(.55,.75,.8)*pow(max(0.,rf.y),3.)*.35;}
float sun(vec3 rf){return pow(max(0.,dot(rf,normalize(vec3(-.35,.85,.35)))),70.)*1.5+pow(max(0.,dot(rf,normalize(vec3(.6,.55,.6)))),140.)*.9;}
// A solid piece of water: one strong bend of what is behind, dark where it turns away.
void solid(vec3 n,float y,float body){
 float nv=max(0.,-dot(n,rd)),F_=.035+.95*pow(1.-nv,2.9);vec3 rf=reflect(rd,n);
 float low=smoothstep(.55,.0,y);
 vec3 glow=mix(vec3(.03,.10,.07),vec3(.05,.42,.48),low);
 vec3 c=seen(rf)*F_*1.25+sun(rf)*1.3+glow*(.18+.75*pow(1.-nv,1.8))+textureLod(wood,vec2(.52,.25),4.).rgb*pow(max(0.,-n.y),1.5)*mix(.5,1.6,low);
 o=vec4(c*body,mix(1.,.94*(1.-.62*pow(1.-nv,1.5)),body));
 bent=vec4(vec2(n.x,-n.y)*-.21*pow(1.-nv,.55)*vec2(.8,1.)*body,0,1);
}`
const meshFrag=head+light+`
uniform highp int part,side;
in vec3 P,N;in float base;
void main(){
 vec3 n=normalize(N);if(dot(n,rd)>0.)n=-n;
 if(part==3){solid(n,P.y,smoothstep(.0,.085,P.y));return;}
 if(part==0&&(P.z>0.)!=(side>0))discard;
 float nv=max(0.,-dot(n,rd)),F_=.035+.95*pow(1.-nv,2.9);vec3 rf=reflect(rd,n);
 // Threads and the rim are round and thin: soften their outline, which would
 // otherwise be a bright line of a pixel or less.
 float thin=part==0?smoothstep(-.02,.10,nv):smoothstep(-.05,.45,nv),twice=part==0?1.:1.15*thin,low=smoothstep(0.,.035,P.y);
 vec3 c=seen(rf)*F_*1.5+sun(rf)*1.15+vec3(.05,.20,.20)*pow(1.-nv,1.6)*.55+vec3(.010,.035,.036);
 if(part==0)twice=thin;
 o=vec4(c*twice*mix(.35,1.,low),mix(1.,pow(.95*(1.-F_*.85),twice),low));
 bent=vec4(n.xy*vec2(1.,-1.)*-.020*twice,0,1);
}`
const pointFrag=head+light+`
void main(){
 vec2 q=gl_PointCoord*2.-1.;float l=dot(q,q);if(l>1.)discard;
 vec3 up=vec3(0,.94604,-.32404),n=vec3(1,0,0)*q.x-up*q.y-rd*sqrt(1.-l);
 solid(n,.4,smoothstep(1.,.8,l));
}`

export function makeSpill(canvas){
 const gl=canvas.getContext('webgl2',{alpha:true,antialias:false,premultipliedAlpha:true,depth:false})
 if(!gl)return null
 const info=gl.getExtension('WEBGL_debug_renderer_info')
 if(info&&/swiftshader|llvmpipe|software rasterizer/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)))return null
 const half=!!(gl.getExtension('EXT_color_buffer_float')||gl.getExtension('EXT_color_buffer_half_float'))
 function program(v,f){
  const p=gl.createProgram()
  for(const [kind,text] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){
   const s=gl.createShader(kind)
   gl.shaderSource(s,text);gl.compileShader(s);gl.attachShader(p,s)
  }
  gl.linkProgram(p)
  return p
 }
 // Start all of them before asking about any, so they can compile side by side.
 const made={scene:program(screen,sceneFrag),shape:program(screen,shapeFrag),page:program(screen,pageFrag),mesh:program(meshVertex,meshFrag),point:program(pointVertex,pointFrag)}
 const at={}
 for(const [name,p] of Object.entries(made)){
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(name+': '+(gl.getProgramInfoLog(p)||gl.getAttachedShaders(p).map(s=>gl.getShaderInfoLog(s)).join('')))
  at[name]=uniforms(gl,p)
 }
 gl.bindVertexArray(gl.createVertexArray())
 gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false)
 const units=['ribbon','wood','sea','scene','shape','more','splash','bent'],textures={}
 function texture(name,mips){
  const x=textures[name]={tex:gl.createTexture(),w:0,h:0,mips}
  gl.activeTexture(gl.TEXTURE0+units.indexOf(name));gl.bindTexture(gl.TEXTURE_2D,x.tex)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,mips?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,null)
  return x
 }
 for(const name of units)texture(name,name==='wood'||name==='scene')
 for(const [name,p] of Object.entries(made)){
  gl.useProgram(p)
  units.forEach((u,i)=>{const l=at[name](u);if(l)gl.uniform1i(l,i)})
 }
 function target(names,formats){
  const buffer=gl.createFramebuffer()
  return {resize(w,h){
   if(this.w===w&&this.h===h)return
   this.w=w;this.h=h
   gl.bindFramebuffer(gl.FRAMEBUFFER,buffer)
   names.forEach((name,i)=>{
    const [inside,type]=formats[i]
    gl.activeTexture(gl.TEXTURE0+units.indexOf(name));gl.bindTexture(gl.TEXTURE_2D,textures[name].tex)
    gl.texImage2D(gl.TEXTURE_2D,0,inside,w,h,0,gl.RGBA,type,null)
    if(textures[name].mips)gl.generateMipmap(gl.TEXTURE_2D)
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0+i,gl.TEXTURE_2D,textures[name].tex,0)
   })
   gl.drawBuffers(names.map((_,i)=>gl.COLOR_ATTACHMENT0+i))
  },use(){gl.bindFramebuffer(gl.FRAMEBUFFER,buffer);gl.viewport(0,0,this.w,this.h)}}
 }
 const byte=[gl.RGBA8,gl.UNSIGNED_BYTE],fine=half?[gl.RGBA16F,gl.HALF_FLOAT]:byte
 const sceneAt=target(['scene'],[byte]),shapeAt=target(['shape','more'],[fine,byte]),splashAt=target(['splash','bent'],[byte,fine])
 const wood=new Image()
 let ready=false
 wood.onload=()=>{
  if(gl.isContextLost())return
  gl.activeTexture(gl.TEXTURE0+units.indexOf('wood'));gl.bindTexture(gl.TEXTURE_2D,textures.wood.tex)
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,wood);gl.generateMipmap(gl.TEXTURE_2D)
  ready=true
 }
 wood.src='woodland.webp'
 function send(name,source){
  gl.activeTexture(gl.TEXTURE0+units.indexOf(name));gl.bindTexture(gl.TEXTURE_2D,textures[name].tex)
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source)
 }
 function start(name,values){
  gl.useProgram(made[name])
  for(const [k,v] of Object.entries(values)){
   const l=at[name](k)
   if(!l)continue
   if(typeof v==='number')gl.uniform1f(l,v)
   else if(v.length===2)gl.uniform2fv(l,v)
   else gl.uniform4fv(l,v)
  }
 }
 const whole=(name,k,v)=>gl.uniform1i(at[name](k),v)
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
 let pictured=false
 return {
  get ready(){return ready&&!gl.isContextLost()},
  wood,
  // s: width, height (page pixels), unit, density (canvas pixels per page
  // pixel), t, hit, R, zoom, near, rings, wash, and what contact.js adds:
  // ribbon and sea (canvases, when they have changed), splash, water.
  draw(s){
   const {width,height,unit,t}=s,S=[width/unit,height/unit]
   const w=Math.round(width*s.density),h=Math.round(height*s.density)
   if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
   gl.disable(gl.BLEND);gl.disable(gl.SCISSOR_TEST)
   // How the page places the forest picture: it covers, or fills the height.
   const k=Math.max(s.tall?0:width/wood.naturalWidth,height/wood.naturalHeight),cx=width/(wood.naturalWidth*k),cy=height/(wood.naturalHeight*k)
   const cover=[cx,cy,(1-cx)/2,(1-cy)/2]
   if(s.ribbon||!pictured){
    if(s.ribbon)send('ribbon',s.ribbon)
    const q=Math.min(1,Math.sqrt(s.scenePixels/(width*height)),s.density)
    sceneAt.resize(Math.round(width*q),Math.round(height*q));sceneAt.use()
    start('scene',{S,size:[sceneAt.w,sceneAt.h],hit:s.rest,cover,t,rings:s.rings,unit,near:s.near,tall:width<800?1:0})
    gl.drawArrays(gl.TRIANGLES,0,3)
    gl.activeTexture(gl.TEXTURE0+units.indexOf('scene'));gl.generateMipmap(gl.TEXTURE_2D)
    pictured=true
   }
   if(s.sea)send('sea',s.sea)
   let area=[0,0,0,0]
   const f=s.splash
   if(f){
    const size=f.size,spot=[s.hit[0]*S[0],s.hit[1]*S[1]]
    // Only the part of the page the water can reach.
    const reach=Math.min(spot[0]+20,1.12*size*SPLASH),up=Math.min(spot[1],1.28*size*SPLASH),down=.34*size*SPLASH
    area=[spot[0]-reach,spot[1]-up,reach*2,up+down]
    const q=unit*f.density
    splashAt.resize(Math.ceil(area[2]*q),Math.ceil(area[3]*q));splashAt.use()
    gl.clearBufferfv(gl.COLOR,0,[0,0,0,1]);gl.clearBufferfv(gl.COLOR,1,[0,0,0,1])
    // In splash units the camera is the same at every size.
    const local={area:area.map((v,i)=>(v-(i<2?spot[i]:0))/size),spot:[0,0],age:f.age,power:f.power,ball:f.ball,neck:f.neck,column:f.column,gravity:GRAVITY*height/(unit*size*SPLASH)}
    start('mesh',local)
    const grid=(a,b,part,count,side=0)=>{gl.uniform2i(at.mesh('grid'),a,b);whole('mesh','part',part);whole('mesh','side',side);gl.drawArrays(gl.TRIANGLES,0,a*b*6*count)}
    gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.ONE,gl.SRC_ALPHA,gl.ZERO,gl.SRC_ALPHA)
    const around=f.coarse?120:200,on=f.age>0&&f.age<.74
    if(on)grid(around,f.coarse?9:14,0,1,0)
    if(f.neck<1&&f.ball>-.09||f.column>.02){
     // The column is one closed surface: only its front counts.
     gl.disable(gl.BLEND);gl.enable(gl.CULL_FACE);gl.cullFace(gl.FRONT)
     grid(f.coarse?24:36,f.coarse?56:90,3,1)
     gl.disable(gl.CULL_FACE);gl.enable(gl.BLEND)
    }
    if(on){
     grid(around,f.coarse?9:14,0,1,1)
     // Of round parts only the front.
     gl.enable(gl.CULL_FACE)
     gl.cullFace(gl.BACK);grid(around,f.coarse?6:8,1,1)
     gl.cullFace(gl.FRONT);grid(f.coarse?7:10,f.coarse?20:30,2,15)
     gl.disable(gl.CULL_FACE)
    }
    start('point',{...local,dots:q*size});gl.drawArrays(gl.POINTS,0,40)
    gl.disable(gl.BLEND)
   }
   const v=s.water
   if(v){
    const q=Math.min(.62,s.density*.5)
    shapeAt.resize(Math.ceil(width*q),Math.ceil(height*q));shapeAt.use()
    gl.clearBufferfv(gl.COLOR,0,half?[999,0,0,0]:[1,.5,.5,0]);gl.clearBufferfv(gl.COLOR,1,[.5,.5,0,.3])
    gl.enable(gl.SCISSOR_TEST)
    start('shape',{S,size:[shapeAt.w,shapeAt.h],a:v.a,b:v.b,card:v.card,cp:v.cp,F:v.fields,unit,t,code:half?0:1})
    gl.uniform1fv(at.shape('open'),v.open);gl.uniform1fv(at.shape('back'),v.back)
    const px=shapeAt.w/S[0]
    for(const g of v.groups){
     const x=clamp(Math.floor(g.box[0]*px),0,shapeAt.w),y=clamp(Math.floor(g.box[1]*px),0,shapeAt.h)
     const x2=clamp(Math.ceil(g.box[2]*px),x,shapeAt.w),y2=clamp(Math.ceil(g.box[3]*px),y,shapeAt.h)
     if(x2===x||y2===y)continue
     gl.scissor(x,y,x2-x,y2-y)
     whole('shape','from',g.from);whole('shape','to',g.to)
     gl.uniform4fv(at.shape('card'),g.sheet?v.card:[0,0,0,0])
     gl.drawArrays(gl.TRIANGLES,0,3)
    }
    gl.disable(gl.SCISSOR_TEST)
   }
   gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,w,h)
   gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT)
   start('page',{S,size:[w,h],hit:s.hit,cover,area,t,R:s.R,zoom:s.zoom,unit:unit*s.density,wash:s.wash,pond:s.pond?1:0,code:half?0:1,clear:v?v.clear:0,deep:v?v.deep:0,...(v?{F:v.fields,bead:v.beads}:{})})
   if(v){gl.uniform1fv(at.page('open'),v.open);gl.uniform1fv(at.page('focus'),v.focus);gl.uniform1fv(at.page('wrong'),v.wrong)}
   whole('page','opening',s.opening?1:0);whole('page','water',v?1:0)
   gl.drawArrays(gl.TRIANGLES,0,3)
  }
 }
}
