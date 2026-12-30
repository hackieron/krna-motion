"""Regenerate the two Experience numerals with blender -b -P numerals.py."""
import bpy as b, math, os
from mathutils import Vector
b.ops.wm.read_factory_settings(use_empty=True)
s=b.context.scene
s.render.engine='CYCLES'
s.cycles.samples=32
s.cycles.max_bounces=10
s.cycles.use_denoising=False
s.render.film_transparent=True
s.render.resolution_x=1100
s.render.resolution_y=880
s.render.resolution_percentage=100
s.render.image_settings.file_format='WEBP'
s.render.image_settings.color_mode='RGBA'
s.render.image_settings.quality=96
s.view_settings.view_transform='Standard'
s.world=b.data.worlds.new('Forest')
s.world.use_nodes=True
w=s.world.node_tree
env=w.nodes.new('ShaderNodeTexEnvironment')
env.image=b.data.images.load(os.path.abspath('dist/woodland.webp'))
orient=w.nodes.new('ShaderNodeMapping')
orient.inputs['Rotation'].default_value=(math.pi/2,0,.23)
w.links.new(w.nodes.new('ShaderNodeTexCoord').outputs['Generated'],orient.inputs['Vector'])
w.links.new(orient.outputs[0],env.inputs[0])
w.links.new(env.outputs[0],w.nodes['Background'].inputs[0])
w.nodes['Background'].inputs[1].default_value=.65
b.ops.object.camera_add(location=(0,0,5))
s.camera=b.context.object
s.camera.data.type='ORTHO'
s.camera.data.ortho_scale=1.01
for loc,power,width,height in [((-1,2,1),110,2,.12),((2,1,-1),80,.12,2),((-1,-1,-2),60,1,.16),((-.6,-2,1),75,2,.12)]:
 b.ops.object.light_add(type='AREA',location=loc)
 light=b.context.object
 light.rotation_euler=(-Vector(loc)).to_track_quat('-Z','Y').to_euler()
 light.data.shape='RECTANGLE'
 light.data.size=width
 light.data.size_y=height
 light.data.energy=power
mat=b.data.materials.new('Water')
mat.use_nodes=True
nodes=mat.node_tree
glass=nodes.nodes.new('ShaderNodeBsdfGlass')
glass.inputs['IOR'].default_value=1.333
glass.inputs['Roughness'].default_value=.014
noise=nodes.nodes.new("ShaderNodeTexNoise")
noise.inputs["Scale"].default_value=2.3
noise.inputs["Detail"].default_value=2
bump=nodes.nodes.new("ShaderNodeBump")
bump.inputs["Strength"].default_value=.64
bump.inputs["Distance"].default_value=.21
nodes.links.new(noise.outputs[0],bump.inputs["Height"])
nodes.links.new(bump.outputs[0],glass.inputs["Normal"])
nodes.links.new(glass.outputs[0],nodes.nodes['Material Output'].inputs[0])
b.ops.object.text_add()
obj=b.context.object
glyph=obj.data
glyph.font=b.data.fonts.load('/usr/share/fonts/truetype/liberation/LiberationSerif-Regular.ttf')
glyph.align_x='CENTER'
glyph.align_y='CENTER'
glyph.extrude=.015
glyph.bevel_depth=.017
glyph.bevel_resolution=9
glyph.resolution_u=32
glyph.space_character=.93
glyph.materials.append(mat)
obj.rotation_euler=(.08,-.13,0)
for number in ['01','02']:
 glyph.body=number
 b.context.view_layer.update()
 midpoint=sum((obj.matrix_world @ Vector(corner) for corner in obj.bound_box),Vector())/8
 obj.location-=midpoint
 s.render.filepath=os.path.abspath('dist/role-'+number+'.webp')
 b.ops.render.render(write_still=True)
