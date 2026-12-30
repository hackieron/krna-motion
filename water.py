import bpy as b, math as m, os
s=b.context.scene
b.ops.object.select_all(action='SELECT')
b.ops.object.delete()
s.render.engine='CYCLES'
s.cycles.samples=8
s.render.fps=24
s.render.engine='CYCLES'
s.cycles.max_bounces=7
s.cycles.use_denoising=False
s.render.film_transparent=True
s.render.resolution_x=s.render.resolution_y=720
s.render.resolution_percentage=100
s.view_settings.view_transform='Standard'
s.world.use_nodes=True
s.world.cycles.sampling_method="NONE"
w=s.world.node_tree
e=w.nodes.new('ShaderNodeTexEnvironment')
e.image=b.data.images.load(os.path.abspath('dist/weather0.webp'))
# Center the tree line at the equator, looking across the environment.
coords=w.nodes.new('ShaderNodeTexCoord')
orient=w.nodes.new('ShaderNodeMapping')
orient.inputs['Rotation'].default_value=(m.pi/2,0,.04)
w.links.new(coords.outputs['Generated'],orient.inputs['Vector'])
w.links.new(orient.outputs[0],e.inputs['Vector'])
w.links.new(e.outputs[0],w.nodes['Background'].inputs[0])
w.nodes['Background'].inputs[1].default_value=2.2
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
s.frame_end=40
o.shape_key_add(name='Basis')
for j in range(10):
 t=j*m.pi/5
 k=o.shape_key_add(name=str(j))
 for v in k.data:
  x,y,z=v.co
  # A gently compressed lower pole, with lateral expansion opposing
  # the vertical oscillation so the volume stays nearly constant.
  sway=.026*m.sin(t)+.009*m.sin(2*t+.4)
  a=1+.006*m.sin(3*x+2*y+2*z+t)
  waist=1-.065*y
  v.co=(x*a*waist*(1+sway),(.84*y+.072*max(0,-y)**4-.035+.012*x*m.sin(t))*a/(1+sway)**2,z*a*waist*(1+sway))
 for f in range(-1,12):
  k.value=float(f%10==j)
  k.keyframe_insert('value',frame=1+4*f)
# Soft sky highlights on a clear surface.
from mathutils import Vector
for loc,energy,width,height in [((-3,4,1.5),135,4,.65),((3,2,-2),170,2,.38),((0,4,-4),280,5,2)]:
 b.ops.object.light_add(type='AREA',location=loc)
 light=b.context.object
 light.rotation_euler=(-Vector(loc)).to_track_quat('-Z','Y').to_euler()
 light.data.shape='RECTANGLE'
 light.data.size=width
 light.data.size_y=height
 light.data.energy=energy
s.render.filepath='/tmp/bead3/'
b.ops.file.pack_all()
s.frame_set(1)
if os.getenv('PREVIEW_BEAD'):
 s.render.filepath='/tmp/example.png'
 b.ops.render.render(write_still=True)
else:
 b.ops.wm.save_as_mainfile(filepath=os.path.abspath('Water.blend'))
 b.ops.render.render(animation=True)
