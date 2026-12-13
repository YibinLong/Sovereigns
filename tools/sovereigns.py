"""Distant divinities, in metres about the base of the neck. Front points to -Y."""
from math import sin, cos, pi, tau, exp
from pathlib import Path
from random import Random
import bpy
import sys
sys.path.insert(0, str(Path(__file__).resolve().parent))
from throne import build_throne
from mathutils import Vector

bpy.ops.wm.read_factory_settings(use_empty=True)
vertices, faces, colors = [], [], []

def skin(rows, color, closed=True):
    start = len(vertices)
    width = len(rows[0])
    for j,row in enumerate(rows):
        for i,(x,y,z) in enumerate(row):
            vertices.append((x,y,z))
            rgb = color(i,j) if callable(color) else color
            fog = min(.88, .025 + .75 * max(0, -z/6)**1.6)
            colors.append([a*(1-fog)+b*fog for a,b in zip(rgb, (.21,.19,.24))]+[1])
            if j and (closed or i<width-1):
                a = start + j*width+i
                b = start + j*width+(i+1)%width
                faces.append((a-width,b-width,b,a))

def finish(name):
    data = bpy.data.meshes.new(name)
    data.from_pydata(vertices,[],faces)
    data.update()
    for poly in data.polygons:
        poly.use_smooth = True
    paint=data.color_attributes.new('Pigment','FLOAT_COLOR','POINT')
    for vert,c in zip(paint.data,colors):
        vert.color=c
    bpy.context.collection.objects.link(bpy.data.objects.new(name,data))
    vertices.clear()
    faces.clear()
    colors.clear()

def tint(color, factor):
    return tuple(v*factor for v in color)

def ring(x,y,z,w,d,n=48):
    return [(x+w*sin(tau*i/n),y-d*cos(tau*i/n),z) for i in range(n)]

def loft(color, levels,n=48):
    skin([ring(*row,n) for row in levels],color)

def orb(color,x,y,z,w,d,h,n=20):
    loft(color,[(x,y,z+h*sin(t),w*cos(t),d*cos(t))
        for t in [pi*(k/12-.5) for k in range(13)]],n)

def rod(color,a,b,r,s,n=8):
    a,b=Vector(a),Vector(b)
    axis=(b-a).normalized()
    u=axis.orthogonal().normalized()
    v=axis.cross(u)
    skin([[tuple(p+t*(u*sin(i*tau/n)-v*cos(i*tau/n))) for i in range(n)]
          for p,t in [(a,r),(b,s)]],color)

def arc(color,r,z,y,t):
    path=[(r*sin(i*tau/96),y,z+r*cos(i*tau/96)) for i in range(97)]
    for a,b in zip(path,path[1:]):
        rod(color,a,b,t,t)

def visage():
    # Sculpt the bridge, orbital hollows, cheeks, mouth and chin in one continuous mask.
    rows=[]
    for z,w,d,y in [
        (.12,.02,.01,-.72),(.2,.26,.29,-.62),(.29,.41,.47,-.47),
        (.4,.54,.58,-.34),(.53,.65,.71,-.22),(.6,.69,.75,-.18),
        (.66,.71,.78,-.15),(.73,.74,.83,-.1),(.81,.77,.82,-.08),
        (.87,.8,.84,-.04),(.93,.83,.87,-.02),(1.07,.86,.93,0),
        (1.22,.87,.91,0),(1.33,.88,.91,0),(1.44,.89,.97,0),
        (1.62,.9,1,0),(1.88,.86,.93,0),(2.14,.72,.75,0),(2.4,.01,.01,0)]:
        row=[]
        for x,f,_ in ring(0,y,z,w,d,96):
            if f<-.25:
                g=lambda xc,zc,wx,wz: exp(-((abs(x)-xc)/wx)**2-((z-zc)/wz)**2)
                f+=.115*g(.39,1.26,.29,.17)-.095*g(.52,1.07,.24,.15)
                f-=.36*g(0,.94,.119,.46)+.1*g(.14,.888,.086,.061)
                f-=.092*g(.08,.658,.16,.032)+.1*g(0,.53,.23,.05)
                f+=.05*g(0,.6,.31,.038)
            row.append((x,f,z))
        rows.append(row)
    skin(rows,lambda i,j:tint(face,.29 if j>=12 and not dawn else 1))
    for s in [-1,1]:
        orb(shadow,s*.38,-.816,1.268,.232,.084,.071)
        orb(glow,s*.365,-.91,1.256,.084,.03,.036)
        rod(trim,(s*.145,-.98,1.36),(s*.715,-.66,1.5),.047,.009)
        rod(trim,(s*.57,-.79,1.21),(s*.465,-.83,.685),.022,0)
        rod(shadow,(0,-.948,.6),(s*.245,-.901,.59),.019,.001)
    if dawn:
        # A sunburst diadem that descends over the brow.
        for i in range(-5,6):
            rod(trim,(0,-1.39,1.53),(.18*i,-1.315,2.82-abs(i)*.18),.058,0,6)
        orb(trim,0,-1.44,1.63,.243,.11,.243)
        orb(glow,0,-1.541,1.63,.119,.061,.119)
    else:
        # Thread the starlit veil down the sides of the face.
        rng=Random(3)
        for s in [-1,1]:
            for i in range(12):
                a=(s*(.73+.029*i),-1.04+.033*i,1.7)
                b=(s*(1.08+.062*i),-1.52,-.48-rng.random()*.9)
                rod(tint(trim,.43),a,b,.012,.006,4)
                for t in [rng.random() for _ in range(2)]:
                    orb(glow,*Vector(a).lerp(Vector(b),t),.018,.019,.022,6)
    # Pleated front edges follow the brow and fall to either side of the neck.
    rows=[]
    for z,w,d,gap in [(-1.82,2.55,1.86,1.14),(-.78,2,1.65,.95),
                      (.04,1.47,1.48,.82),(.91,1.26,1.37,.82),
                      (1.32,1.19,1.29,.73),(1.55,1.16,1.27,.41),
                      (1.64,1.13,1.255,0),(1.94,1.09,1.14,0),
                      (2.27,.85,.92,0),(2.55,.02,.02,0)]:
        row=[]
        for i in range(113):
            t=gap+(tau-2*gap)*i/112
            fold=1+.047*sin(i*1.35+.13*z)+.034*cos(i*.54)
            row.append((w*sin(t)*fold,-d*cos(t)*fold,z))
        rows.append(row)
    skin(rows,lambda i,j:trim if i in [1,111] else tint(robe,.76+.23*sin(i*1.35)),False)
    for edge in [0,-1]:
        for a,b in zip(rows,rows[1:]):
            rod(trim,a[edge],b[edge],.021,.024)

def regalia():
    if dawn:
        for r,t in [(1.84,.054),(1.98,.018),(2.25,.043)]:
            arc(trim,r,1.32,1.31,t)
        for i in range(64):
            a=i*tau/64
            ray=lambda r:(sin(a)*r,1.31,1.32+cos(a)*r)
            rod(trim,ray(1.85),ray(2.82 if i%4==0 else 2.38),.055,0)
    for h,r in [(1.64,1.32),(1.78,1.29),(2.05,1.22)]:
        loft(trim,[(0,0,h,r,r),(0,0,h+.05,r+.013,r+.013)])
    for i in range(32):
        a=i*tau/32
        h=(.39 if dawn else 1.51)*(1+.45*cos(a*8)+.32*cos(a*5))
        pt=lambda t:(sin(a)*(1.31+.18*t),-cos(a)*(1.31+.18*t),1.72+t)
        rod(trim,pt(-.12),pt(h),.087,0,5)
        if not dawn:
            rod(shadow,pt(0),pt(h*.77),.113,.024,6)
            orb(trim,*pt(.34),.099,.087,.046,8)
            if i%2==0:
                rod(trim,pt(.17),pt(-.56 if i else -.69),.031,.001)
        elif i%4==0:
            orb(glow,*pt(.19),.064,.064,.076,8)

def mantle():
    rows=[]
    for z,w,d in [(-12,11,4),(-6,9,3.7),(-4,7.31,3.52),(-3,6.1,3.2),
                  (-1.96,5.87,3.1),(-1.26,5.44,2.8),(-.81,4.88,2.37),
                  (-.41,4.1,1.95),(.07,2.78,1.38),(.23,1.38,1.02),(.31,.88,.7)]:
        row=[]
        for i in range(192):
            a=i*tau/192
            pleat=1+.055*sin(25*a+.4*z)+.028*cos(47*a)
            row.append((sin(a)*w*pleat,-cos(a)*d*pleat+.65,z-.58*cos(7*a)*min(1,abs(z)/4)))
        rows.append(row)
    skin(rows,lambda i,j:tint(robe,.74+.21*sin(i*25*tau/192)))
    for s in [-1,1]:
        for row in range(3):
            path=[(s*t*3.6,-3.16+1.63*t*t+.105*row,-2.1+1.51*t**1.6+.16*row)
                  for t in [i/32 for i in range(33)]]
            for a,b in zip(path,path[1:]):
                rod(trim,a,b,.026,.026,5)
        orb(trim,s*3.57,-1.52,-.47,.4,.2,.38)
        orb(robe,s*3.57,-1.69,-.47,.31,.1,.27)
    # Enamel pendant with an inset star.
    orb(trim,0,-3.21,-2.11,.39,.12,.51)
    orb(shadow,0,-3.31,-2.11,.32,.085,.43)
    for i in range(8):
        a=i*tau/8
        rod(trim,(0,-3.4,-2.11),(.28*sin(a),-3.4,-2.11+.39*cos(a)),.057,.001)
    orb(glow,0,-3.43,-2.11,.075,.04,.075)
    # A city at the foot of the throne provides a scale cue.
    rng=Random(14)
    for i in range(138):
        x=rng.uniform(-8,8)
        z=-2.53-.08*x*x+rng.uniform(-1.25,.51)+.28*cos(2.42*x)
        y=-3.65-rng.random()*1.35
        r=rng.uniform(.048,.26)
        loft(stone,[(x,y,-12,r,r),(x,y,z,r,r),(x,y,z+.055,r*1.15,r*1.15),
                    (x,y,z+r*3.1,0,0)],6)
        for k in range(3):
            if rng.random()>.34:
                rod(glow,(x,y-r,z-.22*k-.06),(x,y-r,z-.22*k-.16),.02,.019,4)

shadow=(.009,.007,.02)
glow=(3,1.44,.42)
for name in ['Veil','Dawn']:
    dawn=name=='Dawn'
    trim=(.94,.53,.14) if dawn else (.32,.32,.42)
    robe=(.79,.64,.49) if dawn else (.032,.027,.065)
    face=(.71,.445,.21) if dawn else (.115,.101,.157)
    stone=(.33,.226,.18) if dawn else (.075,.069,.102)
    visage()
    regalia()
    finish(name+'Mask')
    mantle()
    finish(name+'Court')

build_throne()
target=Path(__file__).resolve().parents[1]/'public'/'sovereigns.glb'
bpy.ops.export_scene.gltf(filepath=str(target),export_format='GLB',export_vertex_color='ACTIVE',export_normals=True)
print(target.stat().st_size)
