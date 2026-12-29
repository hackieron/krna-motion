import bpy as b, math as m, os
s=b.context.scene
b.ops.object.select_all(action='SELECT')
b.ops.object.delete()
s.render.engine='CYCLES'
s.cycles.samples=3
s.cycles.use_denoising=False
s.render.film_transparent=True
s.render.resolution_x=s.render.resolution_y=512
s.render.resolution_percentage=100
s.view_settings.view_transform='Standard'
s.world.use_nodes=True
w=s.world.node_tree
e=w.nodes.new('ShaderNodeTexEnvironment')
e.image=b.data.images.load(os.path.abspath('dist/weather0.webp'))
w.links.new(e.outputs[0],w.nodes['Background'].inputs[0])
w.nodes['Background'].inputs[1].default_value=2.8
b.ops.object.camera_add(location=(0,0,5))
s.camera=b.context.object
s.camera.data.type='ORTHO'
s.camera.data.ortho_scale=2.38
b.ops.mesh.primitive_uv_sphere_add(segments=96,ring_count=64)
o=b.context.object
b.ops.object.shade_smooth()
mat=b.data.materials.new('Rain')
mat.use_nodes=True
n=mat.node_tree
g=n.nodes.new('ShaderNodeBsdfGlass')
g.inputs['IOR'].default_value=1.333
g.inputs['Roughness'].default_value=0
n.links.new(g.outputs[0],n.nodes['Material Output'].inputs[0])
o.data.materials.append(mat)
s.frame_end=48
o.shape_key_add(name='Basis')
for j in range(8):
 t=j*m.pi/4
 k=o.shape_key_add(name=str(j))
 for v in k.data:
  x,y,z=v.co
  a=1+.055*m.sin(4*x+3*y+2*z+t)+.027*m.cos(6*y-4*z-2*t)
  v.co=(x*a*(1+.06*m.sin(t)),y*a*(1-.06*m.sin(t)),z*a)
 for f in range(-1,10):
  k.value=float(f%8==j)
  k.keyframe_insert('value',frame=1+6*f)
s.render.filepath='/tmp/drops/'
b.ops.file.pack_all()
b.ops.wm.save_as_mainfile(filepath=os.path.abspath('Rain.blend'))
b.ops.render.render(animation=True)
