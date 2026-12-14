"""Produce the playable terrace and champion meshes. One Blender unit per square."""
import bpy
import bmesh
from math import pi, sin, cos
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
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
blue = surface("Ultramarine", (.013,.047,.129))
red = surface("Oxblood", (.19,.009,.021))
grey = surface("Pewter", (.37,.394,.425))
bay = surface("Bay", (.105,.04,.025))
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

# Profiles in local space, from bottom to top. Each ring is (z, x radius,
# y radius, y offset). Keep the caps flat and interpolate along the surface.
def loft(mat, rings, x=0, count=12, folds=0):
    prev = None
    def face(vertices, smooth):
        f = mesh.faces.new(vertices)
        f.material_index = mat
        f.smooth = smooth
    for z, w, d, y in rings:
        ring = []
        for i in range(count):
            a = 2*pi*i/count
            r = 1 + folds*cos(8*a)
            ring.append(mesh.verts.new((x+w*r*cos(a), y+d*r*sin(a), z)))
        if prev:
            for j in range(count):
                face((prev[j-1],prev[j],ring[j],ring[j-1]), True)
        else:
            face(ring[::-1],False)
        prev = ring
    face(prev,False)


def rod(mat, a, b, radius, end=None, sides=7):
    from mathutils import Vector
    delta = Vector(b)-Vector(a)
    trans = Matrix.Translation((Vector(a)+Vector(b))*.5) @ delta.to_track_quat('Z','Y').to_matrix().to_4x4()
    verts = bmesh.ops.create_cone(mesh,cap_ends=True,cap_tris=False,segments=sides,
        radius1=radius,radius2=radius if end is None else end,depth=delta.length,matrix=trans)['verts']
    for v in verts:
        for f in v.link_faces:
            f.material_index=mat


def horse(root):
    coat = grey if side=='w' else bay
    hair = iron
    for s in (-1,1):
        x=s*.084
        for fore in (True,False):
            y=.195 if fore else -.2
            joint=('Fore' if fore else 'Hind') + ('L' if s==-1 else 'R')
            # A flexed hock behind the rump, a carpus forward of the chest.
            knee=y+(.034 if fore else -.047)
            foot=y+s*(.03 if fore else -.018)
            loft(coat,[(.232,.023,.027,knee),(.261,.035,.042,knee),
                        (.308,.037,.048,y+.018),(.375,.055 if fore else .041,.081,y+.013),
                        (.448,.069 if fore else .038,.103,y),(.51,.054 if fore else .033,.084,y),(.549,.029,.05,y)],x)
            finish(side+role+joint,root,(x,y,.448))
            loft(coat,[(.11,.027,.034,foot),(.142,.029,.03,foot-.013),
                        (.178,.019,.022,foot-.009),(.231,.023,.024,knee),
                        (.258,.032,.036,knee),(.275,.019,.019,knee)],x,10)
            loft(hair,[(.089,.041,.051,foot+.012),(.098,.041,.049,foot+.012),
                       (.128,.031,.034,foot)],x,10)
            finish(side+role+joint+'Lower',root,(x,knee,.256))

    for s in (-1,0,1):
        loft(hair,[(.122+.043*s*s,.005,.008,-.414+s*.031),
                   (.195,.022,.035,-.402),(.303,.029,.052,-.389),
                   (.414,.026,.043,-.363),(.513,.021,.049,-.301)],s*.027,10)
    rod(trim,(0,-.343,.451),(0,-.355,.428),.054,.056,12)
    finish(side+role+'Tail',root,(0,-.286,.491))

    loft(coat,[(.444,.114,.117,.207),(.558,.12,.138,.216),(.667,.1,.12,.242),
               (.778,.081,.108,.273),(.848,.064,.089,.298),(.881,.045,.059,.304)])
    # Overlapping locks along the poll and down the crest.
    for i in range(8):
        z=.563+i*.042
        y=.024+.016*i
        loft(hair,[(z-.085,.008,.006,y-.02),(z-.037,.049,.058,y+.026),
                   (z+.021,.058,.075,y+.062),(z+.045,.021,.036,y+.089)],count=10)
    loft(coat,[(.619,.036,.044,.446),(.64,.052,.061,.437),(.68,.052,.056,.424),
               (.734,.062,.084,.379),(.775,.081,.104,.348),(.816,.081,.096,.335),
               (.858,.063,.069,.319),(.879,.043,.049,.299)])
    loft(hair,[(.61,.033,.037,.449),(.628,.049,.055,.442),(.65,.05,.056,.445)])
    rod(trim,(0,.415,.685),(0,.405,.701),.062,.064,12)
    for s in (-1,1):
        loft(coat,[(.833,.022,.026,.292),(.883,.027,.031,.289),
                    (.924,.019,.021,.3),(.954,.002,.003,.31)],s*.047,8)
        rod(hair,(s*.068,.382,.798),(s*.083,.391,.798),.017,.012)
        rod(trim,(s*.081,.399,.814),(s*.076,.31,.837),.011)
        rod(trim,(s*.076,.31,.837),(s*.081,.324,.75),.009)
        rod(trim,(s*.081,.324,.75),(s*.06,.416,.683),.009)
        rod(trim,(s*.077,.324,.757),(s*.093,.324,.757),.022,.021,10)
        rod(hair,(s*.046,.47,.653),(s*.05,.476,.654),.011)
        rod(hair,(s*.06,.416,.683),(s*.139,.084,.682),.007)
    loft(trim,[(.76,.002,.004,.451),(.829,.037,.024,.419),(.874,.013,.017,.345)])
    finish(side+role+'Neck',root,(0,.188,.49))

    loft(coat,[(.297,.063,.139,.07),(.339,.117,.262,.03),(.414,.145,.335,0),
               (.501,.144,.33,0),(.557,.119,.305,0),(.596,.082,.209,.021)])
    loft(cloth,[(.282,.159,.193,-.101),(.426,.178,.267,-.081),
                (.538,.169,.263,-.072),(.593,.116,.193,-.046)],count=32,folds=.062)
    loft(trim,[(.289,.161,.199,-.101),(.306,.162,.207,-.098)],count=32,folds=.062)
    loft(hair,[(.565,.117,.142,0),(.619,.109,.131,0),(.654,.078,.105,-.004)])
    for s in (-1,1):
        rod(trim,(s*.126,.133,.544),(s*.146,.235,.495),.018)
        rod(trim,(s*.146,.235,.495),(s*.019,.341,.412),.018)
        rod(trim,(s*.139,.235,.495),(s*.157,.235,.495),.039,.032,10)
        rod(armor,(s*.057,-.044,.651),(s*.175,.078,.502),.079,.051)
        rod(iron,(s*.175,.078,.502),(s*.188,-.007,.353),.049,.033)
        solid(armor,(s*.177,.077,.497),(.109,.116,.095),8,.83)
        solid(iron,(s*.19,.029,.343),(.085,.144,.063),8,.77)
        rod(trim,(s*.215,.076,.493),(s*.235,.024,.321),.009)
        solid(trim,(s*.19,.024,.316),(.102,.04,.014),8)
    rod(trim,(0,.337,.417),(0,.361,.417),.055,.041,8)
    finish(side+role+'Body',root)


def infantry(root):
    # The walk solver uses two equal .12 links from hip to ankle.
    for s in (-1,1):
        x=.076*s
        name=side+role+('Left' if s<0 else 'Right')
        loft(iron,[(.236,.036,.039,0),(.265,.045,.051,0),
                   (.331,.056,.061,0),(.383,.048,.05,0)],x,10)
        finish(name+'Thigh',root,(x,0,.375))
        loft(armor,[(.128,.034,.039,0),(.159,.033,.037,0),
                    (.208,.047,.054,-.009),(.245,.042,.046,0),
                    (.26,.048,.061,.009),(.285,.031,.037,0)],x,10)
        solid(armor,(x,.047,.256),(.083,.063,.061),6,.67)
        finish(name+'Shin',root,(x,0,.255))
        loft(iron,[(.095,.049,.082,.031),(.108,.052,.084,.031),
                   (.127,.049,.074,.026),(.149,.039,.046,0)],x,10)
        finish(name+'Boot',root,(x,0,.135))
    loft(cloth,[(.308,.142,.105,0),(.352,.136,.103,0),
                (.404,.111,.092,0)],count=24,folds=.06)
    loft(trim,[(.317,.143,.108,0),(.33,.142,.107,0)],count=24,folds=.06)
    finish(side+role+'Body',root)


def sentinel(root):
    # Hip, knee and ankle pivots use two .18 links for the heavier gait.
    for s in (-1,1):
        x=.113*s
        name=side+role+('Left' if s<0 else 'Right')
        loft(iron,[(.292,.056,.068,0),(.341,.077,.087,0),
                   (.419,.081,.092,0),(.508,.072,.079,0)],x)
        finish(name+'Thigh',root,(x,0,.495))
        loft(armor,[(.124,.053,.05,0),(.188,.056,.074,0),
                    (.26,.078,.087,-.014),(.319,.068,.075,0)],x)
        solid(trim,(x,0,.272),(.159,.184,.023),12)
        solid(armor,(x,.033,.315),(.167,.17,.12),8,.82)
        solid(trim,(x,.115,.314),(.074,.034,.072),4,.72)
        finish(name+'Shin',root,(x,0,.315))
        loft(iron,[(.095,.074,.114,.04),(.124,.077,.114,.04),
                   (.149,.073,.102,.034),(.17,.056,.064,0)],x)
        finish(name+'Boot',root,(x,0,.135))
    loft(cloth,[(.365,.215,.154,0),(.478,.201,.138,0),(.552,.174,.111,0)],count=24,folds=.08)
    loft(trim,[(.375,.217,.156,0),(.394,.214,.154,0)],count=24,folds=.08)
    finish(side+role+'Body',root)


def mantle(width, hem, depth):
    # Pleats flare away from the back. A contrasting border follows the hem.
    y = -.096-depth
    # Distribute rings along the fall so the moving hem bends in an arc.
    def drape(t):
        return ((hem+.07)*(1-t)+(.46+dz)*t,width*.97*(1-t)+.164*t,
                .084*(1-t)+.071*t,(y+.012)*(1-t)-.091*t)
    loft(cloth,[(hem,width,.082,y)]+[drape(i/8) for i in range(9)]+
         [(.542+dz,.152,.054,-.079)],count=32,folds=.117)
    loft(trim,[(hem+.013,width*1.01,.086,y),(hem+.032,width,.086,y+.004)],count=32,folds=.117)
    # Map embroidery to the actual pleat edges. One unit across equals
    # one facet, and t runs from the hem border to the shoulder blades.
    def stitch(u,t):
        j=int(u//1)
        def point(i):
            a=i*pi/16
            r=1+.117*cos(8*a)
            h,w,d,center=drape(t)
            return Vector((w*r*sin(a),center-d*r*cos(a)-.008,h))
        return point(j).lerp(point(j+1),u-j)

    def thread(a,b,thickness=.0055):
        dx=(b[0]-a[0])*.037
        dy=(b[1]-a[1])*(.39+dz-hem)
        size=(dx*dx+dy*dy)**.5
        du=-dy*thickness/(size*.037)
        dt=dx*thickness/(size*(.39+dz-hem))
        steps=1+int(abs(b[0]-a[0])*4+abs(b[1]-a[1])*14)
        rows=[]
        for i in range(steps+1):
            t=i/steps
            u=a[0]*(1-t)+b[0]*t
            v=a[1]*(1-t)+b[1]*t
            rows.append([stitch(u+du,v+dt),stitch(u-du,v-dt)])
        panel(trim,rows)

    if role=='q':
        for i in range(8):
            a=i*pi/4
            thread((0,.55),(2.23*sin(a),.55+.285*cos(a)),.009)
    elif role=='k':
        thread((0,.19),(0,.9),.011)
        thread((-1.86,.64),(1.86,.64),.011)
    elif role=='r':
        for i in (-2,0,2):
            thread((i,.39),(i,.72),.014)
        thread((-2.2,.39),(2.2,.39),.011)
    else:
        for s in (-1,1):
            thread((0,.81),(s*1.78,.54),.008)
            if role=='b':
                thread((s*1.78,.54),(0,.21),.008)
            if role=='n':
                thread((0,.54),(s*1.78,.27),.008)
    if role in 'qk':
        for s in (-1,1):
            thread((s*4,.02),(s*4,.96),.007)
            thread((s*3.5,.02),(s*3.5,.91),.0035)
            for i in range(5):
                thread((s*3.48,.12+i*.16),(s*4,.19+i*.16),.005)


def panel(mat,rows):
    # Curved ribbons share vertices along their edges. Each row runs
    # across the ornament, from one side of the raised ridge to the other.
    previous=None
    for row in rows:
        current=[mesh.verts.new(v) for v in row]
        if previous:
            for i in range(1,len(current)):
                f=mesh.faces.new((previous[i-1],previous[i],current[i],current[i-1]))
                f.material_index=mat
                f.smooth=True
        previous=current


def portrait():
    # Shade the eye recess with a dark continuous lining between the
    # brow and the scalloped lower mask. Local heights follow the torso.
    loft(armor,[(.539+dz,.063,.073,0),(.608+dz,.095,.098,0),
                (.664+dz,.101,.099,-.004),(.704+dz,.089,.089,-.004),
                (.74+dz,.052,.056,0)],count=20)
    loft(iron,[(.609+dz,.092,.114,.014),(.644+dz,.103,.127,.013),
               (.673+dz,.099,.11,.014)],count=20)
    # Build front to back across the temples. Profiles differ on the
    # three ceremonial ranks but keep the heads within the same footprint.
    royal=role in 'qk'
    def arc(i,r):
        a=i*pi/16
        return r*sin(a),cos(a)
    for band,material in enumerate([armor,trim,trim]):
        rows=[]
        for i in range(-8,9):
            x,c=arc(i,.104)
            u=abs(i)/8
            lip=.62+.029*u+.015*cos(i*pi/4)
            brow=.656+.021*u+.004*cos(i*pi/3)
            keel=.019*max(0,1-abs(i)/3)
            if band==0:
                row=[(x*.62,.114*c+.006+keel,.539+.041*u),
                     (x*.89,.127*c+.008+keel,.588+.018*u),
                     (x,.134*c+.011,lip)]
            elif band==1:
                row=[(x,.135*c+.012,lip-.005),(x,.135*c+.012,lip+.002)]
            else:
                row=[(x,.135*c+.012,brow),(x,.136*c+.013,brow+.009),
                     (x,.112*c+.008,.696)]
            rows.append([(a,b,z+dz) for a,b,z in row])
        panel(material,rows)
    for s in (-1,1):
        # Temple roundels and a pair of swept cheek flutes.
        rod(trim,(s*.094,.018,.638+dz),(s*.111,.018,.638+dz),.041,.034,10)
        rod(cloth,(s*.111,.018,.638+dz),(s*.114,.018,.638+dz),.025,.021,8)
        rod(trim,(s*.114,.018,.638+dz),(s*.117,.018,.638+dz),.009,.007,6)
        for i in ((1,3,5) if royal else (2,4)):
            x,c=arc(i,.104)
            rod(trim,(s*x,.135*c+.012,.624+dz),
                (s*x*.69,.115*c+.013,.554+.004*i+dz),.0038,.0018,5)
        if royal or role=='b':
            for i in range(4 if role=='q' else 2):
                tip=(s*(.119+.013*i),-.094-.018*i,.641+.046*i+dz)
                a=(s*.103,-.004,.605+.015*i+dz)
                rod(trim,a,tip,.021,.002,5)
                rod(armor,(s*.108,-.013,.605+.015*i+dz),
                    (tip[0]+s*.003,tip[1]+.014,tip[2]-.014),.014,.002,5)
    # A faceted brow jewel and tapered central gold seam.
    rod(trim,(0,.15,.674+dz),(0,.148,.58+dz),.014,.002,6)
    rod(trim,(0,.137,.687+dz),(0,.158,.687+dz),.027,.019,4)
    rod(cloth,(0,.158,.687+dz),(0,.17,.687+dz),.016,.005,4)
    part(trim,0,0,.696,.211,.225,.021,16)


def shoulder(s, heavy=False):
    z=.51+dz
    x=.165*s
    if heavy:
        solid(armor,(x*1.28,0,z),(.259,.316,.214),bevel=.025)
        solid(trim,(x*1.28,0,z-.073),(.271,.32,.037))
        for i in (-1,1):
            for j in (-1,1):
                solid(armor,(x*1.28+.081*i,.11*j,z+.137),(.085,.088,.093),bevel=.009)
    else:
        loft(armor,[(z-.071,.078,.097,0),(z-.036,.092,.111,0),
                    (z+.006,.098,.119,0),(z+.058,.068,.079,0),
                    (z+.077,.023,.04,0)],x,16)
        for y,w,d in [(-.055,.089,.107),(-.022,.098,.119),(.004,.103,.125)]:
            loft(trim,[(z+y-.006,w,d,0),(z+y+.006,w*.97,d*.97,0)],x,16)
        # Radial gold ribs catch the sun on the domed shoulder.
        for j in range(8 if role in 'kq' else 4):
            a=j*pi/(4 if role in 'kq' else 2)
            rows=[]
            for h,w,d,t in [(.008,.1,.121,.085),(.058,.071,.082,.052),(.078,.024,.041,.12)]:
                rows.append([(x+w*cos(a+b),d*sin(a+b),z+h) for b in (-t,t)])
            panel(trim,rows)
        solid(trim,(x,0,z+.079),(.05,.078,.015),8,.68)
    rod(armor,(x,0,z-.04),(s*.203,.028,z-.142),.062,.046)
    rod(trim,(s*.203,.028,z-.142),(s*.218,.114,z-.103),.048,.043)


def regalia():
    z=.71+dz
    if role=='b':
        # Split peaked mitre with a gold spine.
        for s in (-1,1):
            rod(armor,(s*.045,0,z),(s*.016,0,z+.265),.083,.007,8)
        rod(trim,(0,0,z),(0,0,z+.202),.053,.009)
        for s in (-1,1):
            rod(trim,(0,.075*s,z),(0,.016*s,z+.217),.019,.008)
    elif role=='k':
        loft(cloth,[(z,.113,.113,0),(z+.077,.126,.126,0),(z+.151,.043,.043,0)])
        for i in range(8):
            a=i*pi/4
            rod(trim,(.124*cos(a),.124*sin(a),z+.073),(.023*cos(a),.023*sin(a),z+.154),.022,.015)
        loft(trim,[(z+.021,.115,.115,0),(z+.036,.137,.137,0),
                   (z+.082,.137,.137,0),(z+.094,.125,.125,0)],count=24)
        for i in range(12):
            a=i*pi/6
            def stud(r):
                return (r*cos(a),r*sin(a),z+.06)
            rod(trim,stud(.134),stud(.144),.029,.024,4)
            rod(cloth,stud(.144),stud(.152),.018,.009,4)
        solid(trim,(0,0,z+.221),(.046,.046,.193))
        solid(trim,(0,0,z+.247),(.17,.046,.046))
    elif role=='q':
        # Repeating lancet arches frame suspended enamel lozenges.
        loft(cloth,[(z,.092,.092,0),(z+.082,.079,.079,0),(z+.128,.033,.033,0)])
        loft(trim,[(z-.012,.104,.104,0),(z+.018,.113,.113,0),
                   (z+.044,.122,.122,0)],count=20)
        for i in range(10):
            a=pi/2+i*pi/5
            h=.231 if i%2==0 else .141
            def jewel(r,b,t):
                return (r*cos(a+b),r*sin(a+b),z+t)
            peak=jewel(.19,0,h)
            for s in (-1,1):
                corner=jewel(.144,.191*s,h*.48)
                rod(trim,jewel(.105,s*.265,.016),corner,.014,.011,5)
                rod(trim,corner,peak,.011,.004,5)
            rod(trim,jewel(.139,0,h*.51),peak,.019,.002,6)
            rod(cloth,jewel(.132,0,h*.32),jewel(.153,0,h*.53),.004,.018,5)
            rod(cloth,jewel(.153,0,h*.53),jewel(.164,0,h*.74),.018,.002,5)
    elif role in 'pn':
        # Comb the plume from the brow to the nape with a long split
        # tail for the rider. The tips curve down as they leave the fan.
        length=.16 if role=='n' else .077
        loft(trim,[(z+.009,.027,.079,-.009),(z+.038,.021,.061,-.009)])
        for i in range(11):
            a=.62-i*.201
            rows=[]
            for j in range(6):
                t=j/5
                w=.02*(1+.28*sin(t*pi))*(.34 if j==5 else 1)
                d=.008+.012*t
                y=.044*sin(a)+length*(.98*sin(a)*t-.36*t*t)
                h=z+.013+length*(cos(a)*t-.09*t*t)
                rows.append([(w*cos(b),y+d*cos(a)*sin(b),h-d*sin(a)*sin(b))
                             for b in [k*pi/3 for k in range(7)]])
            panel(cloth,rows)


def standard():
    # The king's standard hangs to the outside of the articulated arm.
    part(trim,.226,.113,.564,.029,.029,1.035)
    part(trim,.226,.113,1.105,.078,.078,.134,6,0)
    part(trim,.331,.113,1.015,.266,.025,.024,0)
    part(cloth,.34,.113,.847,.191,.029,.319,0)
    part(trim,.34,.113,.712,.194,.034,.022,0)
    for s in (-1,1):
        emblem(.34,.113+.016*s,.851+dz,.067,.016)


def emblem(x,y,z,r,d):
    # Raised sun of Dawn and hollow eclipse of Veil.
    for i in range(12):
        a=i*pi/6
        b=a+pi/6
        if side=='w':
            rod(trim,(x,y,z),(x+r*sin(a),y,z+r*cos(a)),d,.002,5)
        else:
            rod(trim,(x+r*sin(a),y,z+r*cos(a)),(x+r*sin(b),y,z+r*cos(b)),d*.56,None,5)


def court_dress(width):
    # Brocade over the greaves. Trace the pleats for both borders so gold
    # stays on the cloth through the full turn of a royal audience.
    w=width
    loft(cloth,[(.151,w,w*.86,0),(.207,w*.988,w*.85,0),
                (.388,w*.797,w*.692,0),(.36+dz,.121,.099,0)],count=48,folds=.062)
    for h,depth in [(.157,.019),(.193,.007)]:
        loft(trim,[(h,w*1.009,w*.87,0),(h+depth,w*1.004,w*.867,0)],count=48,folds=.062)
    for i in range(16):
        a=i*pi/8
        r=w*(1.07 if not i%2 else .943)
        x,y=r*sin(a),r*cos(a)*.86
        # Two stitched facets per diamond rather than capped solids.
        dx,dy=.013*cos(a),-.013*sin(a)
        bottom=mesh.verts.new((x,y,.201))
        tip=mesh.verts.new((x*.94,y*.94,.259))
        mid=mesh.verts.new((x*1.015,y*1.015,.226))
        for s in (-1,1):
            corner=mesh.verts.new((x+.002*sin(a)+s*dx,y+.002*cos(a)+s*dy,.226))
            verts=[bottom,mid,tip,corner]
            mesh.faces.new(verts if s>0 else verts[::-1]).material_index=trim
    for s in (-1,1):
        a=(s*.047,.096,.35+dz)
        b=(s*.068,w*.64,.351)
        c=(s*.082,w*.798,.178)
        rod(trim,a,b,.006)
        rod(trim,b,c,.006)


def escort(acolyte):
    # A separate instanced model at human scale for the near camera.
    name=side+('Acolyte' if acolyte else 'Escort')
    root=bpy.data.objects.new(name,None)
    bpy.context.collection.objects.link(root)
    for s in (-1,1):
        x=s*.032
        limb=name+('Left' if s<0 else 'Right')
        rod(iron,(x,0,.083),(x*.8,0,.162),.017,.023)
        finish(limb+'Thigh',root,(x,0,.154))
        rod(armor,(x,0,.024),(x,0,.09),.013,.022)
        solid(armor,(x,.006,.087),(.041,.045,.039),8,.95)
        solid(iron,(x,.016,.016),(.041,.075,.031),8,.82)
        finish(limb+'Shin',root,(x,0,.087))
    hem=.019 if acolyte else .113
    loft(cloth,[(hem,.072,.058,-.008),(.171,.052,.046,0),(.229,.033,.035,0)],count=24,folds=.093)
    solid(trim,(0,-.008,hem+.006),(.149,.121,.009),16)
    finish(name+'Body',root)
    loft(armor,[(.174,.046,.037,0),(.234,.064,.047,.004),(.263,.037,.031,0)],count=10)
    solid(trim,(0,0,.187),(.106,.097,.014),10)
    loft(cloth,[(.062,.079,.036,-.072),(.197,.057,.027,-.039),(.254,.062,.02,-.026)],count=16,folds=.138)
    for s in (-1,1):
        rod(armor,(s*.064,.0,.241),(s*.078,.024,.171),.024,.016)
        rod(trim,(s*.078,.024,.171),(s*.023,.064,.221),.016,.013)
        loft(armor,[(.219,.033,.041,0),(.25,.031,.037,0),(.267,.014,.022,0)],s*.059,8)
        solid(trim,(s*.059,0,.223),(.068,.084,.009),8)
    loft(iron,[(.256,.018,.026,.012),(.289,.033,.038,.007),(.316,.026,.029,0)],count=10)
    if acolyte:
        loft(cloth,[(.233,.064,.039,-.017),(.306,.046,.039,-.012),(.364,.009,.012,-.034)])
        solid(trim,(0,.057,.238),(.039,.032,.039),8,.27)
    else:
        loft(armor,[(.292,.039,.048,.006),(.313,.035,.042,0),(.341,.01,.016,0)],count=10)
        solid(trim,(0,.007,.296),(.084,.096,.008),12)
        solid(trim,(0,.047,.281),(.007,.008,.037))
        for s in (-1,1):
            rod(armor,(s*.029,.025,.293),(s*.02,.026,.258),.013,.009)
        rod(cloth,(0,0,.335),(0,-.038,.369),.009,.016)
        finish(name+'Torso',root,(0,0,.18))
        loft(trim,[(.067,.012,.01,.076),(.117,.063,.016,.076),(.213,.068,.017,.076)],count=8)
        loft(cloth,[(.082,.009,.008,.085),(.123,.055,.012,.085),(.204,.058,.013,.085)],count=8)
        emblem(0,.102,.159,.035,.007)
    if acolyte:
        finish(name+'Torso',root,(0,0,.18))
    else:
        finish(name+'Guard',root,(0,.076,.182))


# Champions face +Y. Build each at the origin for instancing in either formation.
for side,armor,cloth,trim in [('w',ivory,blue,gold),('b',iron,red,silver)]:
    escort(False)
    escort(True)
    for role in 'prnbqk':
        root=bpy.data.objects.new(side+role,None)
        bpy.context.collection.objects.link(root)
        solid(iron,(0,0,.019),(.64,.64,.038),24)
        solid(trim,(0,0,.042),(.636,.636,.022),24,.95)
        solid(cloth,(0,0,.065),(.598,.598,.034),24,.947)
        solid(iron,(0,0,.08),(.491,.491,.009),24)
        solid(trim,(0,0,.086),(.428,.428,.008),24)
        solid(cloth,(0,0,.091),(.406,.406,.008),24)
        finish(side+role+'Base',root)
        dz = dict(p=.046,n=.335,b=.135,k=.213,q=.181,r=.174)[role]
        shape=dict(n=(.132,.501,.082),r=(.219,.307,.102),p=(.139,.249,.063),
                   b=(.145,.128,.046),q=(.276,.128,.106),k=(.237,.128,.106))
        mantle(*shape[role])
        finish(side+role+'Mantle',root)

        def part(m,x,y,z,w,d,h,sides=8,top=1,tilt=0):
            solid(m,(x,y,z+dz),(w,d,h),sides,top,tilt)

        if role=='n':
            horse(root)
        elif role=='r':
            sentinel(root)
        elif role=='p':
            infantry(root)
        else:
            for s in (-1,1):
                x=s*.082
                rod(iron,(x,.006,.105),(x*.44,0,.326+dz),.048,.051)
                loft(iron,[(.094,.054,.081,.027),(.114,.056,.089,.027),
                           (.14,.048,.074,.021),(.164,.039,.049,0)],x,10)
            w=dict(b=.165,q=.215,k=.183)[role]
            court_dress(w)
            if role=='k':
                finish(side+role+'Body',root)

        width=.207 if role=='r' else .118
        loft(armor,[(.308+dz,width,.095,0),(.38+dz,width*.91,.098,0),
                    (.499+dz,width*1.31,.132,.012),(.562+dz,width*.88,.078,.003)])
        part(trim,0,0,.349,width*2.1,.218,.041,12)
        if role in 'qk':
            for s in (-1,1):
                rod(trim,(s*.136,.075,.546+dz),(s*.078,.141,.497+dz),.015,.01)
                rod(trim,(s*.078,.141,.497+dz),(0,.156,.451+dz),.01)
                for j in range(4):
                    part(trim,s*(.024+.027*j),.153-.008*j,.458+j*.017,.019,.019,.042,6,.67)
            rod(trim,(0,.131,.455+dz),(0,.161,.455+dz),.053,.048,12)
            rod(cloth,(0,.161,.455+dz),(0,.165,.455+dz),.041,.04,12)
            emblem(0,.17,.455+dz,.035,.009)
        else:
            part(trim,0,.137,.483,.066,.024,.121,4,.1)
        if role!='p':
            shoulder(-1,role=='r')
        portrait()
        regalia()
        if role=='r':
            shoulder(1,True)
            for s in (-1,1):
                for i in range(3):
                    part(trim,s*.341,.083-i*.083,.515,.018,.049,.078,6)
                part(cloth,s*.342,0,.557,.019,.23,.018,8)
            finish(side+role+'Torso',root,(0,0,.495))
            for s in (-1,1):
                rod(armor,(s*.209,.012,.379+dz),(s*.166,.168,.365+dz),.063,.077,10)
                part(trim,s*.185,.113,.367,.142,.072,.145,10)
            part(trim,0,.182,.31,.398,.084,.489,8,.92)
            part(armor,0,.205,.31,.356,.083,.45,8,.92)
            part(cloth,0,.243,.31,.146,.036,.379,6)
            emblem(0,.266,.31+dz,.098,.019)
            for s in (-1,1):
                for i in range(5):
                    part(trim,s*.139,.238,.142+i*.082,.026,.024,.026,6)
        elif role=='p':
            finish(side+role+'Torso',root,(0,0,.375))
            shoulder(-1)
            rod(armor,(-.218,.114,.407+dz),(-.135,.169,.39+dz),.042,.033)
            loft(trim,[(.193,.059,.019,.176),(.363,.165,.039,.176),(.543,.158,.038,.176)],-.117)
            loft(cloth,[(.222,.043,.015,.191),(.362,.145,.037,.191),(.519,.138,.036,.191)],-.117)
            emblem(-.117,.231,.389,.087,.019)
            for s in (-1,1):
                for i in range(4):
                    solid(trim,(-.117+s*(.074+.012*i),.215,.321+i*.055),(.014,.018,.014),6)
        if role=='r':
            finish(side+role+'Guard',root,(0,0,.676))
        elif role=='p':
            finish(side+role+'Guard',root,(-.165,0,.51+dz))
        elif role in 'kn':
            finish(side+role+'Torso',root,(0,0,.329+dz))
        else:
            finish(side+role+'Body',root)
        if role=='r':
            continue
        shoulder(1)
        if role=='p':
            part(trim,.223,.113,.479,.17,.049,.039,0)
            part(silver,.223,.113,.625,.068,.038,.27,4,.43)
            part(silver,.223,.113,.802,.03,.016,.089,4,0)
        elif role=='k':
            standard()
        elif role=='n':
            part(trim,.223,.113,.538,.042,.042,.912,8,.44)
            part(silver,.223,.113,1.061,.059,.059,.172,5,0)
        elif role=='b':
            part(trim,.237,.113,.467,.037,.037,.826)
            for i in range(12):
                a,b=i*pi/6,(i+1)*pi/6
                rod(trim,(.237+.074*cos(a),.113,.921+dz+.092*sin(a)),
                    (.237+.074*cos(b),.113,.921+dz+.092*sin(b)),.016)
            part(armor,.237,.113,.921,.07,.067,.089,6)
        else:
            part(trim,.218,.127,.473,.085,.085,.031)
            part(armor,.218,.127,.549,.115,.115,.128,10,.27)
        finish(side+role+'Arm',root,(.165,0,.51+dz))
mesh.free()

# Bake soft contact shade into the vertices, using the entire assembled
# character (including articulated parts) as the occluder. The resulting
# colors remain local to each piece as it moves between squares.
def patina(root):
    children=list(root.children)
    points=[]
    faces=[]
    for obj in children:
        start=len(points)
        points.extend(v.co+obj.location for v in obj.data.vertices)
        faces.extend(tuple(start+i for i in p.vertices) for p in obj.data.polygons)
    tree=BVHTree.FromPolygons(points,faces)
    radius=.128 if len(children)>1 else .063
    directions=[]
    for i in range(40):
        z=(i+.5)/20-1
        r=(1-z*z)**.5
        directions.append(Vector((r*cos(i*2.39996),r*sin(i*2.39996),z)))
    for obj in children:
        data=obj.data
        shade=data.color_attributes.new(name='Patina',type='BYTE_COLOR',domain='POINT')
        for v in data.vertices:
            origin=v.co+obj.location+v.normal*.001
            occlusion=0
            for direction in directions:
                weight=direction.dot(v.normal)
                if weight<=0:
                    continue
                distance=tree.ray_cast(origin,direction,radius)[3]
                if distance is not None:
                    occlusion+=weight*(1-distance/radius)
            brightness=max(.17,1-.088*occlusion)
            shade.data[v.index].color=(brightness,brightness,brightness,1)
        layer=data.uv_layers.new(name='Local')
        for loop in data.loops:
            x,y,z=data.vertices[loop.vertex_index].co
            layer.data[loop.index].uv=(x*2.5+y*1.4,z*2.5+y*.72)

for root in bpy.context.scene.objects:
    if root.type=='EMPTY':
        patina(root)
target=Path(__file__).resolve().parents[1]/'public'/'court.glb'
bpy.ops.export_scene.gltf(filepath=str(target),export_format='GLB',export_yup=True,export_vertex_color='ACTIVE')
print('Wrote',target,target.stat().st_size)
