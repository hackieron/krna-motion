import bpy,math as m,sys
from mathutils import Vector as V
s=bpy.context.scene
for o in list(bpy.data.objects):bpy.data.objects.remove(o)
s.render.engine='CYCLES';s.cycles.samples=int(sys.argv[-1]);s.cycles.use_denoising=True;s.cycles.max_bounces=10
s.render.film_transparent=True;s.render.resolution_x=1600;s.render.resolution_y=900;s.view_settings.view_transform='Standard'
D=__import__('os').path.abspath('dist')+'/'
s.world=bpy.data.worlds.new('w');s.world.use_nodes=True;w=s.world.node_tree;e=w.nodes.new('ShaderNodeTexEnvironment');e.image=bpy.data.images.load(D+'woodland.webp')
bg=w.nodes.get('Background') or w.nodes.new('ShaderNodeBackground');wo=w.nodes.get('World Output') or w.nodes.new('ShaderNodeOutputWorld');w.links.new(bg.outputs[0],wo.inputs[0]);w.links.new(e.outputs[0],bg.inputs[0]);bg.inputs[1].default_value=1.1
c=bpy.data.cameras.new('c');co=bpy.data.objects.new('c',c);s.collection.objects.link(co);co.location=(0,-12,2.2);co.rotation_euler=(V((0,0,0))-co.location).to_track_quat('-Z','Y').to_euler();c.lens=50;s.camera=co
# midrib: droops under the weight at the tip
def rib(u):return V((-5.0+5.6*u-.35*u**6, -.3*m.sin(u*2), 1.15+1.35*u-3.0*u**3.2))
def frame(u):
 t=(rib(min(1,u+.004))-rib(max(0,u-.004))).normalized();side=V((.28,-.80,.53));side=(side-t*side.dot(t)).normalized();return t,side,t.cross(side).normalized()
def P(u,v):
 t,sd,n=frame(u);b=1.62*(m.sin(m.pi*min(1,u*.97+.03))**.72)*(1-.42*u)*(1-.55*max(0,u-.8)/.2) if u<1 else 0
 b*=1+.022*m.sin(26*u+2*v);a=abs(v)
 h=.34*a**1.5*b-.30*a**4*b+.035*m.sin(44*u-7*a)*a*(1-a*.3)+.05*m.sin(9*u+(2 if v>0 else 0))*a*a
 return rib(u)+sd*(v*b)-n*h*-1
N,M=360,120
vs=[P(i/N,2*j/M-1) for i in range(N+1) for j in range(M+1)]
fs=[(i*(M+1)+j,(i+1)*(M+1)+j,(i+1)*(M+1)+j+1,i*(M+1)+j+1) for i in range(N) for j in range(M)]
me=bpy.data.meshes.new('l');me.from_pydata(vs,[],fs);uv=me.uv_layers.new()
for f in me.polygons:
 f.use_smooth=True
 for k in f.loop_indices:
  q=me.loops[k].vertex_index;i,j=divmod(q,M+1);uv.data[k].uv=(i/N,.5+(j/M-.5)*.92)
lo=bpy.data.objects.new('l',me);s.collection.objects.link(lo)
mt=bpy.data.materials.new('l');mt.use_nodes=True;n=mt.node_tree;n.nodes.clear();A=n.nodes.new;L=n.links.new
tx=A('ShaderNodeTexImage');tx.image=bpy.data.images.load(D+'veins.webp');hs=A('ShaderNodeHueSaturation');hs.inputs['Saturation'].default_value=.84;hs.inputs['Value'].default_value=.95;L(tx.outputs[0],hs.inputs['Color'])
pr=A('ShaderNodeBsdfPrincipled');pr.inputs['Roughness'].default_value=.33;pr.inputs['IOR'].default_value=1.4;L(hs.outputs[0],pr.inputs['Base Color'])
bu=A('ShaderNodeBump');bu.inputs['Strength'].default_value=.45;bu.inputs['Distance'].default_value=.05;L(tx.outputs[0],bu.inputs['Height']);L(bu.outputs[0],pr.inputs['Normal'])
tr=A('ShaderNodeBsdfTranslucent');g2=A('ShaderNodeHueSaturation');g2.inputs['Value'].default_value=2.0;g2.inputs['Saturation'].default_value=1.05;L(tx.outputs[0],g2.inputs['Color']);L(g2.outputs[0],tr.inputs[0])
mx=A('ShaderNodeMixShader');mx.inputs[0].default_value=.42;L(pr.outputs[0],mx.inputs[1]);L(tr.outputs[0],mx.inputs[2]);ou=A('ShaderNodeOutputMaterial');L(mx.outputs[0],ou.inputs[0]);me.materials.append(mt)
gl=bpy.data.materials.new('g');gl.use_nodes=True;n=gl.node_tree;n.nodes.clear();g=n.nodes.new('ShaderNodeBsdfGlass');g.inputs['IOR'].default_value=1.333;g.inputs['Roughness'].default_value=0
# let light pass so water casts a soft bright patch, not a black shadow
lp=n.nodes.new('ShaderNodeLightPath');tp=n.nodes.new('ShaderNodeBsdfTransparent');mm=n.nodes.new('ShaderNodeMixShader');o=n.nodes.new('ShaderNodeOutputMaterial');n.links.new(lp.outputs['Is Shadow Ray'],mm.inputs[0]);n.links.new(g.outputs[0],mm.inputs[1]);n.links.new(tp.outputs[0],mm.inputs[2]);n.links.new(mm.outputs[0],o.inputs[0])
def bead(u,v,r,flat=.55,lon=1.15):
 p=P(u,v);a=(P(u+.004,v)-P(u-.004,v)).normalized();b=P(u,v+.01)-P(u,v-.01);nn=a.cross(b).normalized()
 if nn.dot(co.location-p)<0:nn=-nn
 b=nn.cross(a)
 bpy.ops.mesh.primitive_uv_sphere_add(segments=64,ring_count=40);o=bpy.context.object;bpy.ops.object.shade_smooth()
 from mathutils import Matrix
 R=Matrix((a,b,nn)).transposed().to_4x4();o.matrix_world=Matrix.Translation(p+nn*r*flat*.42)@R@Matrix.Diagonal((r*lon,r,r*flat,1));o.data.materials.append(gl)
import random;random.seed(4)
for u,v,r in [(.45,-.40,.17),(.33,-.5,.10),(.30,.45,.10),(.47,.52,.075),(.57,-.42,.085),(.72,.42,.06),(.2,.2,.06),(.76,-.35,.055)]:bead(u,v,r,.62 if r>.2 else .55,1.1)
for _ in range(46):bead(random.uniform(.1,.9),random.uniform(-.8,.8),random.uniform(.012,.032),.6,1.)
# pendant drop, necked to the tip
bpy.ops.mesh.primitive_uv_sphere_add(segments=96,ring_count=64);o=bpy.context.object;bpy.ops.object.shade_smooth()
for q in o.data.vertices:
 z=q.co.z
 if z>0:k=(1-.80*z**1.5);q.co.x*=k;q.co.y*=k;q.co.z=z*1.75
o.scale=(.20,.20,.21);t=rib(1);o.location=(t.x,t.y-.02,t.z-.27);o.data.materials.append(gl)
for loc,en,sz,col in [((-1,5,5),900,3.5,(.85,1,.8)),((3,-4,6),330,2.2,(.85,1,.97)),((-6,-5,4),160,3,(.8,.95,1))]:
 l=bpy.data.lights.new('a','AREA');l.energy=en;l.size=sz;l.color=col;x=bpy.data.objects.new('a',l);s.collection.objects.link(x);x.location=loc;x.rotation_euler=(V((-2,0,.5))-V(loc)).to_track_quat('-Z','Y').to_euler()
s.render.filepath=sys.argv[-2];bpy.ops.render.render(write_still=True)
