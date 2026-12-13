"""Build one camera-space hand and throne rail. The renderer mirrors the pair.
Millimetres, +Y forward. Pigment channels encode surface, articulation and shade.
"""
from math import sin, cos, tau, pi
from mathutils import Vector
import bpy


def build_throne():
    vertices, faces, paint = [], [], []
    skin, gold, lapis, silk, stone, nail, shadow = range(7)

    def surface(rows, material, joint=0):
        start = len(vertices)
        n = len(rows[0])
        for j, row in enumerate(rows):
            for i, p in enumerate(row):
                vertices.append(tuple(v * .001 for v in p))
                shade = .74 + .26 * j / max(1, len(rows) - 1)
                paint.append((material / 8, joint, shade, 1))
                if j:
                    a = start + j*n+i
                    b = start + j*n+(i+1)%n
                    faces.append((a-n, b-n, b, a))

    # Cross sections perpendicular to the local tendon, including curled tips.
    def sweep(material, path, joint=0, n=20, fold=0):
        if material == skin:
            smooth=[]
            for j in range(len(path)-1):
                a,b,c,d=[path[max(0,min(k,len(path)-1))] for k in range(j-1,j+3)]
                smooth.append(b)
                smooth.append(tuple((9*(q+r)-p-s)/16 for p,q,r,s in zip(a,b,c,d)))
            path=smooth+[path[-1]]
        rows = []
        points = [Vector(p[:3]) for p in path]
        for j, p in enumerate(points):
            tangent = (points[min(j+1,len(points)-1)]-points[max(0,j-1)]).normalized()
            up = Vector((1,0,0)).cross(tangent).normalized()
            right = tangent.cross(up)
            w,h = path[j][3:]
            row = []
            for i in range(n):
                a = i*tau/n
                ridge = 1+fold*(sin(a*13+j*.33)+.5*cos(21*a-j*.42))
                row.append(p+ridge*(right*w*cos(a)-up*h*sin(a)))
            rows.append(row)
        surface(rows, material, joint)

    def bead(material,x,y,z,w,d,h,joint=0):
        steps=4 if w<=5 else 10
        sweep(material, [(x,y+d*sin(a),z,w*cos(a),h*cos(a))
                         for a in (pi*(k/steps-.5) for k in range(steps+1))],joint,6 if steps==4 else 16)

    # Carved rail with a bevelled cap, string courses and pointed blind arcade.
    def block(material, x, y, z, w, d, h):
        bevel = min(w,d,h,3)
        rows=[]
        for dz,inset in [(-h,0),(h-bevel,0),(h,bevel),(h,min(w,d))]:
            a,b=w-inset,d-inset
            rows.append([(x-a,y-b,z+dz),(x+a,y-b,z+dz),(x+a,y+b,z+dz),(x-a,y+b,z+dz)])
        surface(rows,material)
    block(stone,543,897,-416,66,192,191)
    block(shadow,476,897,-396,1,188,129)
    for z,w,h,material in [(-250,71,6,gold),(-235,76,11,stone),(-224,74,3,gold)]:
        block(material,543,897,z,w,194,h)
    for i in range(6):
        y=740+63*i
        for side in [-1,1]:
            sweep(gold,[(472,y+side*(30-28*t*t),-390+129*t,3,3)
                        for t in (k/12 for k in range(13))],n=8)
        bead(gold,472,y,-291,5,6,12)

    end_rail=len(vertices)
    sweep(silk,[(439,548,-372,149,142),(463,625,-347,137,118),
                (482,685,-316,106,94),(487,701,-302,113,102),
                (501,738,-263,97,83),(508,772,-232,79,78),
                (512,793,-212,66,67),(514,814,-200,60,59)],n=112,fold=.092)
    end_sleeve=len(vertices)
    # Cuff, repeated sunstones and rope borders.
    sweep(gold,[(511,772,-205,72,64),(514,787,-201,71,63),
                (516,842,-192,63,56),(518,857,-190,57,53)],n=64)
    for y,z,r in [(778,-205,73),(786,-202,73),(839,-193,66),(849,-191,64)]:
        sweep(gold,[(515,y-4,z,r-3,(r-3)*.9),(515,y,z,r+1,(r+1)*.9),
                    (515,y+4,z,r-3,(r-3)*.9)],n=56)
    for i in range(12):
        a=i*tau/12
        bead(gold,515+66*sin(a),809,-196+60*cos(a),14,18,12)
        bead(lapis,515+71*sin(a),809,-196+64*cos(a),10,14,9)
        for s in [-1,1]:
            for k in range(5):
                t=a+s*.22
                bead(gold,515+68*sin(t),792+9*k,-196+62*cos(t),3,3,3)

    # Wrist, broad metacarpal arch and four knuckles at staggered heights.
    sweep(skin,[(515,787,-197,57,51),(515,825,-190,56,49),(519,850,-188,52,43),
                (522,877,-186,54,39),(524,895,-183,61,39),
                (527,924,-179,69,38),(529,951,-178,75,37),
                (531,974,-179,75,34),(532,990,-183,70,27),
                (533,1005,-187,52,17),(534,1010,-190,0,0)],n=56)
    for i,(x,y,z,w,length) in enumerate([(482,980,-171,20,128),(519,987,-168,20,136),
                                           (557,982,-173,18,121),(589,965,-181,16,98)]):
        joint=[1,.75,0,0][i]
        dx=[-17,-7,7,15][i]
        path=[]
        for t,dz,r in [(-.17,-5,.84),(0,0,1.02),(.11,-1,.98),(.37,-9,.88),
                       (.48,-14,.92),(.54,-20,.84),(.69,-34,.76),(.77,-46,.76),
                       (.8,-60,.7),(.81,-74,.64),(.81,-80,.46),(.805,-84,.03)]:
            path.append((x+dx*t,y+length*t,z+dz*length/130,w*r,w*r*.96))
        sweep(skin,path,joint)
        # Signet follows the index finger as it rises.
        if i in (0,2):
            for t,r in [(.19,1.04),(.25,1.01),(.31,1.02)]:
                sweep(gold,[(x+dx*t,y+length*t+k,z-5,w*r,w*r)
                            for k in (-4,4)],joint,32)
            bead(gold,x+dx*.25,y+length*.25,z+w-4,16,13,7,joint)
            bead(lapis,x+dx*.25,y+length*.25,z+w,12,9,5,joint)
    sweep(skin,[(501,885,-190,28,29),(481,919,-184,31,30),
                (461,947,-181,28,24),(442,970,-188,24,22),
                (434,988,-199,22,21),(431,998,-213,20,20),
                (431,1004,-230,18,18),(431,1007,-249,17,15),
                (431,1007,-258,13,12),(432,1007,-262,1,1)])
    bead(nail,415,1004,-242,2.5,10,14)
    # Taper the armrests toward the seat, letting the forearms pass over
    # their inner lip. Keep the knuckles square to the valley.
    for i,(x,y,z) in enumerate(vertices):
        t=max(0,min(1,(.99-y)/.28))
        shift=.076*t*t*(3-2*t)
        if i<end_rail:
            vertices[i]=(x-shift-.044,y-.018,z+.046)
        else:
            vertices[i]=(x-shift+(.042 if i<end_sleeve else 0),y,z+.036+.028*t)
    data=bpy.data.meshes.new('Throne')
    data.from_pydata(vertices,[],faces)
    data.update()
    for poly in data.polygons:
        poly.use_smooth=paint[poly.vertices[0]][0] != stone/8
    colors=data.color_attributes.new('Pigment','FLOAT_COLOR','POINT')
    for vert,c in zip(colors.data,paint):
        vert.color=c
    bpy.context.collection.objects.link(bpy.data.objects.new('Throne',data))
