import {common,relief} from './water.js?v=4'
// The travelling drop, the streams it throws up, and small loose drops, as
// one body for water.js. Every tube is a row of a table that stack.js fills:
//
//   texel 1  x, y, width, distance along the tube
//   texel 2  tangent x, tangent y, tear, brightness
//
// Row 0 is the drop, which needs no table. Rows 1 to `streams` are streams with
// evenly spaced heights, so a neighbour can be looked up by height. Where a
// stream and the drop or another stream meet, both meshes are pulled onto one
// blended surface, so the joint has no crease and no seam. The last row holds
// loose drops, which are never blended.
//
// Units are those of the ring, but seen without perspective, because the
// streams are much wider than the ring.
const place=`
uniform vec3 view;
uniform vec2 box;
vec4 project(vec3 p){return vec4((view.xy+p.xy*view.z)/box*2.-1.,-p.z*.4,1.);}`
const tubes=`
uniform highp sampler2D table;
uniform ivec2 grid;
uniform int streams;
uniform vec4 drop; // center, radius, how settled it is (0 travelling, 1 landed)
uniform mat3 pull,unpull; // stretch and squash of the drop, and back
uniform vec3 trail; // direction it moves in, taper of its tail
uniform mat3 body; // axes the drop keeps from the ring
uniform vec4 ladder; // height of column 0, height step, blend distance, tear of the drop
uniform float close; // 1 on a leaf, where the drop is calm and clear
uniform float drift,anchor,fade,neck; // neck: how far its tail is drawn out, in radii
vec4 tubeA(int i,int j){return texelFetch(table,ivec2(i,j*2),0);}
vec4 tubeB(int i,int j){return texelFetch(table,ivec2(i,j*2+1),0);}
// Place in the colour cycle: blue in the pool, green at the tips.
float tone(float along,float y,float own){return -fade*(along-drop.y)-.12*(y-drop.y)+.03*own;}
`
const shape=common+place+tubes+relief+`
out vec3 point,normal;
out vec4 trait,current;
// Distance with its gradient, and what the surface there looks like:
// thickness, tear, brightness.
struct Part{vec4 d;vec3 look;};
Part join(Part a,Part b){
 float h=clamp(.5+.5*(b.d.w-a.d.w)/ladder.z,0.,1.);
 return Part(mix(b.d,a.d,h)-vec4(0,0,0,ladder.z*h*(1.-h)),mix(b.look,a.look,h));
}
vec3 dropLook(){return vec3(drop.z*.62,ladder.w,1.);}
Part dropPart(vec3 p){
 vec3 q=unpull*(p-vec3(drop.xy,0.));float l=max(length(q),1e-4);
 vec3 g=unpull*q/l;float s=length(g);
 return Part(vec4(g/s,(l-drop.z)/s),dropLook());
}
Part streamPart(vec3 p,int j){
 float f=(p.y-ladder.x)/ladder.y,g=clamp(f,0.,float(grid.x)-1.01);int i=int(g);
 vec4 a=mix(tubeA(i,j),tubeA(i+1,j),g-float(i)),b=mix(tubeB(i,j),tubeB(i+1,j),g-float(i));
 vec2 T=normalize(b.xy);
 // Below its first ring a stream ends in a round cap.
 float side=(p.x-a.x)*T.y,under=min(0.,p.y-ladder.x),l=max(length(vec3(side,p.z,under)),1e-4);
 // An empty stretch is not there at all.
 float gone=(1.-smoothstep(.0,.02,a.z))*.6;
 return Part(vec4(T.y*side/l,(under-T.x*side)/l,p.z/l,l-a.z+gone),vec3(max(a.z,.02),b.z,b.w));
}
Part part(vec3 p,int j){if(j==0)return dropPart(p);return streamPart(p,j);}
vec3 surface(int i,int j,float b,out vec4 trait,out vec4 current){
 vec3 p,dir,look;vec2 c;float U,W,heading=0.,own=1.,still=.72*anchor;
 if(j==0){
  float a=3.14159265*float(i)/float(grid.x-1),l=-cos(a),w=sin(a);
  dir=body*vec3(l,cos(b)*w,sin(b)*w);
  // Pinch the tail, and let it hang back.
  float back=max(0.,-dot(dir.xy,trail.xy));
  vec3 q=dir*drop.z;
  q=mix(q,vec3(trail.xy*dot(q.xy,trail.xy),0.),min(.72,back*back*trail.z*.75));
  q.xy-=trail.xy*(back*back*trail.z*.5+neck*pow(back,5.))*drop.z;
  p=pull*q+vec3(drop.xy,0.);dir=normalize(unpull*dir);
  W=mix(drop.z*w,drop.z*.62,drop.w);look=vec3(W,ladder.w,1.);
  c=mix(drop.z*w*vec2(cos(b),sin(b)),p.xz-vec2(drop.x,0.),drop.w);
  still+=l*drop.z;U=mix(still,p.y,drop.w);
  heading=mix(atan(body[0].y,body[0].x),1.5708,drop.w);
 }else{
  vec4 A=tubeA(i,j),B=tubeB(i,j);
  vec2 T=normalize(B.xy);
  dir=vec3(cos(b)*vec2(T.y,-T.x),-sin(b));
  p=vec3(A.xy,0.)+dir*A.z;
  look=vec3(A.z,B.z,B.w);c=A.z*vec2(cos(b),-sin(b));U=A.w;
  heading=atan(T.y,T.x);
  // Near the drop the folds follow the page, so all tubes agree on them.
  if(j<=streams){
   own=smoothstep(drop.z*1.3,drop.z*2.6,abs(A.y-drop.y));
   c=mix(p.xz-vec2(drop.x,0.),c,own);U=mix(p.y,U,own);heading=mix(1.5708,heading,own);
  }
 }
 if(streams>0&&j<=streams){
  Part near=Part(vec4(0,0,1,9.),vec3(0));
  for(int k=0;k<=streams;k++)if(k!=j){Part o=part(p,k);if(near.d.w>8.)near=o;else near=join(near,o);}
  if(near.d.w<ladder.z&&near.d.w>-ladder.z){
   float away=smoothstep(-.25,-.9,near.d.w/ladder.z);
   vec3 m=p;Part f;
   for(int n=0;n<3;n++){
    f=part(m,0);for(int k=1;k<=streams;k++)f=join(f,part(m,k));
    m-=f.d.xyz*f.d.w/max(dot(f.d.xyz,f.d.xyz),.3);
   }
   p=mix(m,p,away);look=mix(f.look,look,away);dir=normalize(mix(f.d.xyz,dir,away)+vec3(0,0,1e-5));
   if(own<1.){c=mix(p.xz-vec2(drop.x,0.),c,own);U=mix(p.y,U,own);}
  }
 }
 W=look.x;
 float settled=j==0?drop.w:1.;
 vec2 fold=relief(U*.221+c.x*.24,c,drift*.1515,W,length(dir.xy),mix(.12-.08*close,.12+look.y,settled),look.y*settled);
 trait=vec4(j==0?mix(still*.221,tone(p.y,p.y,0.),drop.w):tone(mix(p.y,tubeA(i,j).w,own),p.y,own*sin(float(j)*2.4)),W,fold.y*settled,look.z);
 current=vec4(U/.72,c,heading);
 return p+dir*fold.x;
}
void main(){
 int column=grid.x*grid.y,j=gl_VertexID/column,at=gl_VertexID%column,i=at/grid.y;
 float e=TAU/float(grid.y-1),b=e*float(at%grid.y);
 vec4 s1,s2;
 vec3 p=surface(i,j,b,trait,current);
 bool last=i==grid.x-1;
 vec3 u=surface(i,j,b+e,s1,s2)-p,v=surface(last?i-1:i+1,j,b,s1,s2)-p;
 vec3 n=cross(u,last?-v:v);float size=length(n);
 if(size>1e-9)n/=size;
 else{
  // The very end of a drop.
  bool end=j==0?i>0:i>0&&tubeA(i-1,j).z>0.;
  n=j==0?body[0]:vec3(tubeB(i,j).xy,0.);if(!end)n=-n;
 }
 point=p;normal=n;
 gl_Position=vec4(0);
}`
const carry=common+place+`
layout(location=0) in vec3 point;
layout(location=1) in vec3 normal;
layout(location=2) in vec4 trait;
layout(location=3) in vec4 current;
out vec3 p,n;out vec4 k,flowing;
void main(){p=point;n=normal;k=trait;flowing=current;gl_Position=project(point);}`
const look={
 head:'uniform float drift,lift,fine,shift,vivid,pale,close;uniform vec2 eye;in vec4 flowing;',
 eye:'vec3(eye,-5.)',
 current:`vec2 e=flowing.yz;
 vec3 g=vec3((flowing.x+e.x*1.5+drift)*13.,e*62.+vec2(t*.2,-t*.3)),along=vec3(cos(flowing.w),sin(flowing.w),0.),up=cross(N,along);`,
 tint:'vec3 plain=vec3(.80,.95,.88);T=mix(T,plain,pale);T2=mix(T2,plain,pale);',
 // On a leaf the picture is right behind the water: a gentle magnifier.
 near:'off=mix(off,vec2(-N.x,N.y)*th*view.z*.17,close);',thin:'*(1.-.55*close)',body:'(1.-.90*close)',onto:'q.xy*view.z',an:'(k.x+shift)',lift:'lift',
 // Streams that are not chosen sink back, the chosen one lights up.
 // Against a leaf a clear drop is told by its dark edge.
 finish:'c*=1.-close*.62*pow(1.-facing,1.6);c=c*mix(1.,1.14,vivid)+mix(T,vec3(1),.12)*(1.-exp(-th*7.))*.24*vivid;c*=mix(.42,1.,min(k.w,1.))+.3*max(0.,k.w-1.);',
 fade:'*mix(.5,1.,min(k.w,1.))',
 speck:'*seed.z',dots:'uniform float shift;'
}
const points=common+place+tubes+`
uniform float density,bubble,flood,burst,pullDown;
out vec4 k;flat out vec4 seed;
void main(){
 float id=float(gl_VertexID)+bubble*4096.;
 float clock=t*mix(.30,.17,bubble)*(.7+.6*hash(id+.3))+hash(id+.7)*9.;
 float turnNo=mod(floor(clock),97.),life=fract(clock);
 float s=id*1.7+turnNo*31.7;
 vec4 h=vec4(hash(s+.11),hash(s+.23),hash(s+.37),hash(s+.51));
 seed=vec4(hash(s+.67),hash(s+.79),1.,life);
 float env=smoothstep(0.,.18,life)*smoothstep(1.,.72,life),r=0.;vec3 p=vec3(0);
 bool inDrop=streams==0||h.x<mix(.12,.13,bubble);
 int j=1+int(hash(s+.91)*float(max(1,streams))*.9999);
 if(bubble>.5){
  float level=mix(-.62,.66,life)+(h.z-.5)*.3,x=(h.w*2.-1.)*.8;
  if(inDrop){
   p=pull*(drop.z*vec3(x*sqrt(max(0.,1.-level*level)),level,.6))+vec3(drop.xy,0.);
   r=(.0026+.0095*pow(seed.x,4.))*env;if(streams==0&&gl_VertexID>110)r=0.;
   k=vec4(tone(p.y,p.y,0.),r,0.,1.);
  }else{
   // Clusters that ride the stream and rise through its drops.
   float home=floor(h.y*26.)/26.+(h.z-.5)*.05+life*.035;
   int i=clamp(int(home*float(grid.x)),0,grid.x-1);
   vec4 A=tubeA(i,j),B=tubeB(i,j);
   p=vec3(A.xy+vec2(B.y,-B.x)*x*A.z,A.z);
   r=(.0024+.0090*pow(seed.x,4.))*env*smoothstep(.03,.09,A.z);
   seed.z=min(1.,B.w);k=vec4(tone(A.w,A.y,0.),r,0.,1.);
  }
  p.z+=.25;
 }else{
  if(burst<1.3&&gl_VertexID%3>0){
   // The crown thrown up where the drop lands.
   float a=(h.x-.5)*2.5,v=(.9+1.5*h.w)*(1.+.4*h.y);
   p=vec3(drop.xy+vec2(sin(a)*.9,cos(a))*v*burst-vec2(0.,.5*pullDown*burst*burst)+vec2((h.z-.5)*drop.z,0.),(h.y-.5)*.4);
   r=(.0045+.016*pow(seed.x,3.))*smoothstep(0.,.06,burst)*smoothstep(1.3,.55,burst);
   k=vec4(tone(p.y,p.y,0.),r,p.z,0.);
  }else if(inDrop){
   float a=h.y*TAU,reach=drop.z*(1.02+.25*h.w)+(.01+.14*pow(h.w,2.2))*sin(life*2.2);
   p=vec3(drop.xy+vec2(cos(a),sin(a)*.8)*reach-vec2(0.,.16*life*life),(h.z-.5)*drop.z);
   r=(.0035+.0110*pow(seed.x,4.))*env*drop.w;
   k=vec4(tone(p.y,p.y,0.),r,p.z,0.);
  }else{
   int i=clamp(int((h.y+life*.03)*float(grid.x)),0,grid.x-1);
   vec4 A=tubeA(i,j),B=tubeB(i,j);
   float side=h.z<.5?-1.:1.,reach=A.z*(1.03+.25*h.w)+(.012+.11*pow(h.w,2.4))*sin(life*2.2);
   p=vec3(A.xy+vec2(B.y,-B.x)*side*reach-vec2(0.,.14*life*life),(hash(s+.97)-.5)*A.z);
   r=(.0038+.0125*pow(seed.x,4.))*env*smoothstep(.0,.03,A.z)*smoothstep(.06,.26,B.z);
   seed.z=min(1.,B.w);k=vec4(tone(A.w,A.y,0.),r,p.z,0.);
  }
 }
 r*=flood;
 gl_Position=project(p);
 gl_PointSize=2.5*r*view.z*density+1.;
 k.y=gl_PointSize;
 if(r<.0008)gl_Position=vec4(9,9,9,1);
}`
export const flow={shape,carry,look,points,size:[3,3,4,4],capture:['point','normal','trait','current']}
