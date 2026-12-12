"""Produce the playable terrace and champion meshes. One Blender unit per square."""
import bpy
import bmesh
from math import pi, sin, cos
from mathutils import Matrix
from pathlib import Path

bpy.ops.wm.read_factory_settings(use_empty=True)
materials = []

def surface(name, color, metal=0):
    material = bpy.data.materials.new(name)
    material.diffuse_color = (*color, 1)
    material.metallic = metal
    material.roughness = .38 if metal else .72
    materials.append(material)
    return len(materials)-1

light = surface("Limestone", (.68,.52,.32))
dark = surface("Slate", (.09,.112,.14))
gold = surface("Orichalcum", (.78,.385,.08), .38)
stone = surface("Masonry", (.32,.24,.19))
iron = surface("Iron", (.025,.034,.055), .16)
ivory = surface("Ivory", (.94,.84,.65), .12)
blue = surface("Ultramarine", (.012,.075,.24))
red = surface("Oxblood", (.36,.012,.02))
silver = surface("Silver", (.51,.58,.66), .25)
mesh = bmesh.new()
frame = Matrix.Identity(4)

def solid(mat, pos, size, sides=0, top=1, tilt=0, bevel=0):
    trans = frame @ Matrix.Translation(pos) @ Matrix.Rotation(tilt,4,'Y')
    if sides:
        verts = bmesh.ops.create_cone(mesh,cap_ends=True,cap_tris=False,segments=sides,
            radius1=.5, radius2=top*.5, depth=1)['verts']
    else:
        verts = bmesh.ops.create_cube(mesh,size=1)['verts']
    bmesh.ops.transform(mesh,verts=verts,matrix=trans @ Matrix.Diagonal((*size,1)))
    for v in verts:
        for f in v.link_faces:
            f.material_index=mat
    if bevel:
        edges = list({e for v in verts for e in v.link_edges})
        bmesh.ops.bevel(mesh,geom=verts+edges,offset=bevel,segments=1,affect='EDGES',material=mat)

def finish(name,parent=None,pivot=(0,0,0)):
    mesh.normal_update()
    data = bpy.data.meshes.new(name)
    mesh.to_mesh(data)
    if name == 'Terrace':
        layer = data.uv_layers.new(name='Planar')
        for loop in data.loops:
            x, y, z = data.vertices[loop.vertex_index].co
            layer.data[loop.index].uv = (x / 8 + .5, y / 8 + .5)
    mesh.clear()
    for mat in materials:
        data.materials.append(mat)
    obj=bpy.data.objects.new(name,data)
    bpy.context.collection.objects.link(obj)
    if parent:
        data.transform(Matrix.Translation(tuple(-v for v in pivot)))
        obj.parent=parent
        obj.location=pivot

for i in range(8):
    for j in range(8):
        solid(light if (i+j)%2 else dark,(i-3.5,j-3.5,-.07),(.996,.996,.14),bevel=.012)
solid(iron,(0,0,-.19),(8.54,8.54,.25))
for edge in range(4):
    frame = Matrix.Rotation(edge*pi/2,4,'Z')
    for y,z,w,d,m in [(-4.03,-.03,.055,.08,gold),(-4.16,-.06,.2,.13,dark),
                      (-4.275,-.055,.04,.15,gold),(-4.28,-.28,.1,.07,gold),
                      (-4.1,-.41,.28,.3,stone),(-4.13,-.59,.35,.08,gold)]:
        solid(m,(0,y,z),(8.55,w,d),bevel=.007)
    for n in range(65):
        solid(gold,((n-32)*.13,-4.16,.009),(.09,.09,.012),4)
    for n in range(5):
        x=(n-2)*2.08
        for z,w,h,m in [(-3,.41,5,stone),(-.71,.61,.25,stone),(-.89,.49,.09,gold),(-1,.46,.1,iron)]:
            solid(m,(x,-4.1,z),(w,w,h),8)
        if abs(n-2)==2:
            solid(stone,(x,-4.14,.13),(.23,.23,.26),bevel=.02)
            solid(gold,(x,-4.14,.265),(.26,.26,.06),8)
            solid(gold,(x,-4.14,.408),(.14,.14,.24),8,0)
        if n==4:
            continue
        for k in range(17):
            a=(k+.5)*pi/17
            solid(gold if k==8 else stone,(x+1.04+.96*cos(a),-4.1,-1.53+.96*sin(a)),
                  (.18,.31,.24),tilt=pi/2-a,bevel=.007)
finish('Terrace')
frame=Matrix.Identity(4)

# Champions face +Y. Build each at the origin for instancing in either formation.
for side,armor,cloth,trim in [('w',ivory,blue,gold),('b',iron,red,silver)]:
    for role in 'prnbqk':
        root=bpy.data.objects.new(side+role,None)
        bpy.context.collection.objects.link(root)
        solid(iron,(0,0,.019),(.64,.64,.038),24)
        solid(trim,(0,0,.048),(.62,.62,.03),24,.94)
        solid(cloth,(0,0,.068),(.57,.57,.025),24)
        finish(side+role+'Base',root)
        if role=='r':
            solid(armor,(0,0,.4),(.52,.52,.64),8,.83)
            for z in [.15,.64,.75]:
                solid(trim,(0,0,z),(.56,.56,.045),8)
            for a in range(8):
                solid(armor,(.234*cos(a*pi/4),.234*sin(a*pi/4),.81),(.108,.108,.16))
            for s in [-1,1]:
                solid(cloth,(0,s*.231,.48),(.14,.022,.25))
                solid(trim,(0,s*.249,.48),(.04,.02,.12),4)
        else:
            dz = dict(p=0,n=.25,b=.16,k=.21,q=.18)[role]
            if role=='n':
                for s in [-1,1]:
                    for t in [-1,1]:
                        solid(armor,(s*.085,t*.19,.23),(.075,.08,.3),8,1.3,tilt=.09*s)
                solid(armor,(0,0,.41),(.27,.64,.25),8,.9)
                solid(armor,(0,.22,.59),(.21,.25,.36),8,.67)
                solid(armor,(0,.34,.757),(.16,.29,.153),8,.8)
                solid(trim,(0,.418,.751),(.171,.042,.163))
                for s in [-1,1]:
                    solid(armor,(s*.052,.25,.86),(.055,.06,.119),6,0)
            else:
                for s in [-1,1]:
                    solid(armor,(s*.083,0,.18),(.09,.12,.21),8,.9)
                solid(cloth,(0,-.045,.29+dz/2),(.36,.29,.29+dz),12,.62)
                solid(trim,(0,-.045,.16),(.362,.294,.028),12)
            def part(m,x,y,z,w,d,h,sides=8,top=1,tilt=0):
                solid(m,(x,y,z+dz),(w,d,h),sides,top,tilt)
            part(armor,0,0,.423,.205,.18,.238,10,1.55)
            part(trim,0,0,.35,.25,.212,.05)
            part(cloth,0,-.103,.348,.43,.13,.5,10,.78)
            for s in [-1,1]:
                if s==1: continue
                part(armor,s*.151,0,.51,.167,.23,.117,8,.61)
                part(trim,s*.151,0,.462,.174,.233,.03)
                part(armor,s*.17,.033,.404,.095,.126,.134)
            part(armor,0,0,.629,.205,.202,.19,12,.98)
            part(iron,0,.075,.65,.18,.07,.05)
            part(trim,0,.099,.631,.02,.027,.117)
            part(trim,0,0,.718,.214,.21,.031,12)
            if role in 'kq':
                for a in range(8):
                    part(trim,.093*cos(a*pi/4),.093*sin(a*pi/4),.796,.08,.08,.18,5,.05)
                if role=='k':
                    part(trim,0,0,.918,.053,.055,.3,0)
                    part(trim,0,0,.96,.184,.055,.05,0)
                else:
                    part(cloth,0,0,.821,.128,.128,.184,8,0)
            elif role=='b':
                part(armor,0,0,.824,.22,.16,.236,4,.06)
                part(trim,0,.044,.803,.03,.05,.21)
            else:
                part(cloth,0,-.045,.766,.065,.23,.091,8,.5)
            if role=='p':
                part(trim,-.112,.158,.38,.336,.06,.357,8)
                part(cloth,-.112,.183,.38,.292,.061,.311,8)
                part(trim,-.112,.22,.38,.086,.018,.112,6)
            # Gold seams and a heraldic lozenge on the mantle.
            for s in [-1,1]:
                part(trim,s*.123,-.153,.326,.016,.015,.401,6,1,-s*.11)
            part(trim,0,-.172,.395,.081,.011,.129,4,.03)
            part(trim,0,-.172,.267,.003,.011,.13,4,26)
        finish(side+role+'Body',root)
        if role!='r':
            part(armor,.165,0,.51,.167,.23,.117,8,.61)
            part(trim,.165,0,.462,.174,.233,.03)
            part(armor,.189,.031,.402,.108,.134,.131)
            part(armor,.218,.09,.408,.084,.119,.087)
            part(trim,.223,.113,.386,.098,.097,.051)
            if role=='p':
                part(trim,.223,.113,.479,.17,.049,.039,0)
                part(silver,.223,.113,.625,.068,.038,.27,4,.43)
                part(silver,.223,.113,.802,.03,.016,.089,4,0)
            else:
                part(trim,.223,.113,.507,.035,.035,.826)
                part(trim,.223,.113,.97,.089,.089,.165,5,0)
            finish(side+role+'Arm',root,(.165,0,.51+dz))
mesh.free()
target=Path(__file__).resolve().parents[1]/'public'/'court.glb'
bpy.ops.export_scene.gltf(filepath=str(target),export_format='GLB',export_yup=True)
print('Wrote',target,target.stat().st_size)
