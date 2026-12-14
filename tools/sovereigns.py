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

def skin(rows, color, closed=True, fabric=False, pigment_alpha=1):
    start = len(vertices)
    width = len(rows[0])
    for j,row in enumerate(rows):
        for i,(x,y,z) in enumerate(row):
            vertices.append((x,y,z))
            rgb = color(i,j) if callable(color) else color
            fog = min(.56, .009 + .48 * max(0, -z/6)**2)
            colors.append([a*(1-fog)+b*fog for a,b in zip(rgb, (.14,.13,.18))]+[0 if fabric else pigment_alpha])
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

def nightfall():
    # A separate pleated veil falls from the cheekbones to the breast.
    rows=[]
    for j in range(20):
        t=j/19
        row=[]
        for i in range(65):
            u=(i-32)/32
            fall=1-u*u
            fold=.063*cos(23*u+.65*t)+.024*cos(41*u-2*t)
            row.append((u*(.73+.42*t*t),
                       -.79-.51*fall-1.05*t-1.26*t*t*fall-(.34+t)*fold,
                       1.205-.23*fall-t*(1.33+1.04*(1-abs(u)))+.5*fold*t))
        rows.append(row)
    skin(rows,(.009,.008,.033),False,pigment_alpha=.25)
    for row in (rows[0],rows[-1]):
        for a,b in zip(row,row[1:]):
            rod(trim,a,b,.015,.015,5)
    for i in range(0,65,8):
        x,y,z=rows[-1][i]
        rod(trim,(x,y,z),(x,y,z-.19),.027,.003,5)
        orb(glow,x,y,z-.18,.021,.018,.027,6)
    # Sweep silver horns up from the temples, framing the spires.
    for s in [-1,1]:
        path=[]
        for i in range(25):
            t=i/24
            path.append((s*(.92+1.42*t-.32*t*t),-.95+.89*t,
                         1.44+.51*t+1.53*t*t,.135*(1-t)+.002,.11*(1-t)+.002))
        loft(trim,path,10)
        for i in (8,12,16):
            x,y,z=path[i][:3]
            rod(trim,(x,y,z),(x,y,z-.83),.011,.007,5)
            orb(glow,x,y,z-.83,.031,.028,.065,8)

def solar_disc():
    # The eclipsed sun sits just inside the open arcade behind the head.
    rows=[[(r*sin(tau*i/96),1.36,1.32+r*cos(tau*i/96))
           for i in range(96)] for r in (.01,1.74)]
    skin(rows,shadow,pigment_alpha=.5)
    arc(glow,1.74,1.32,1.35,.028)
    for s in [-1,1]:
        # Gold cheek inlays converge beneath the chin.
        line=[(.6,-.785,1.28),(.57,-.9,1.03),(.43,-.91,.71),
              (.36,-.89,.43),(.11,-.96,.18),(0,-.91,.11)]
        line=[(s*x,y,z) for x,y,z in line]
        for a,b in zip(line,line[1:]):
            rod(trim,a,b,.023,.022)
        orb(glow,s*.554,-.93,.994,.023,.018,.047,8)
        for j in range(3):
            x=.48-.056*j
            rod(trim,(s*x,-.962,1.095),(s*(x-.023),-.978,.88+.066*j),.018,.003)
    orb(trim,0,-1.01,.224,.079,.045,.136,8)
    orb(glow,0,-1.055,.245,.026,.017,.049,8)
    rod(trim,(0,-1.026,.47),(0,-.965,.05),.023,.016)

def visage():
    # Sculpt the bridge, orbital hollows, cheeks, mouth and chin in one continuous mask.
    rows=[]
    for z,w,d,y in [
        (.12,.12,.12,-.72),(.17,.29,.34,-.62),(.26,.39,.51,-.47),
        (.38,.48,.61,-.34),(.53,.58,.71,-.22),(.6,.61,.75,-.18),
        (.66,.71,.78,-.15),(.73,.74,.83,-.1),(.81,.77,.82,-.08),
        (.87,.8,.84,-.04),(.93,.83,.87,-.02),(1.07,.86,.93,0),
        (1.22,.87,.91,0),(1.33,.88,.91,0),(1.44,.89,.97,0),
        (1.62,.9,1,0),(1.88,.86,.93,0),(2.14,.72,.75,0),(2.4,.01,.01,0)]:
        row=[]
        for x,f,_ in ring(0,y,z,w,d,96):
            if f<-.25:
                g=lambda xc,zc,wx,wz: exp(-((abs(x)-xc)/wx)**2-((z-zc)/wz)**2)
                f+=.115*g(.39,1.26,.29,.17)-.095*g(.52,1.07,.24,.15)
                bridge=.48 if z>.94 else .094
                f-=.30*g(0,.94,.135,bridge)+.115*g(.14,.888,.086,.061)
                f-=.092*g(.08,.658,.16,.032)+.1*g(0,.53,.23,.05)
                f+=.05*g(0,.6,.31,.038)
                f-=.082*g(.36,1.44,.29,.085)
            row.append((x,f,z))
        rows.append(row)
    def planes(i,j):
        x,y,z=rows[j][i]
        brow=exp(-((abs(x)-.36)/.32)**2-((z-1.25)/.153)**2)
        occlusion=1-.69*brow
        occlusion*=max(.19,1-.68*(abs(x)/.85)**3)
        occlusion*=max(.12,1-max(z-1.,0)*(.75 if dawn else 1.62))
        return tint(face,occlusion)
    skin(rows,planes)
    for s in [-1,1]:
        # Tapered lids with a point of sunlight inside the hollow.
        rod(shadow,(s*.175,-.877,1.246),(s*.355,-.84,1.27),.008,.049)
        rod(shadow,(s*.355,-.84,1.27),(s*.595,-.725,1.308),.049,.003)
        orb(glow,s*.345,-.893,1.264,.037,.022,.032)
        rod(tint(trim,.5),(s*.145,-.98,1.39),(s*.655,-.77,1.48),.023,.003)
        rod(trim,(s*.55,-.822,1.21),(s*.49,-.885,.735),.009,0)
        rod(tint(face,.12),(0,-.932,.6),(s*.196,-.907,.61),.015,.004)
        rod(shadow,(s*.066,-1.041,.843),(s*.156,-1.019,.857),.016,.004)
    if dawn:
        solar_disc()
        # A sunburst diadem that descends over the brow.
        for i in range(-5,6):
            rod(trim,(0,-1.39,1.53),(.18*i,-1.315,2.82-abs(i)*.18),.058,0,6)
        orb(trim,0,-1.44,1.63,.243,.11,.243)
        orb(glow,0,-1.541,1.63,.119,.061,.119)
    else:
        nightfall()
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
    for z,w,d,gap in [(-2.45,3.44,3.28,.83),(-1.72,2.66,2.57,.76),
                      (-.78,1.88,2.15,.63),(.04,1.47,1.48,.51),(.91,1.26,1.37,.53),
                      (1.32,1.19,1.29,.4),(1.55,1.16,1.27,.22),
                      (1.64,1.13,1.255,0),(1.94,1.09,1.14,0),
                      (2.27,.85,.92,0),(2.55,.02,.02,0)]:
        row=[]
        for i in range(113):
            t=gap+(tau-2*gap)*i/112
            fold=1+.047*sin(i*1.35+.13*z)+.034*cos(i*.54)
            row.append((w*sin(t)*fold,-d*cos(t)*fold,z))
        rows.append(row)
    skin(rows,lambda i,j:trim if i in [1,111] else tint(robe,.52+.41*sin(i*1.35)),False,True)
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
        h=(.39 if dawn else 1.26)*(1+.45*cos(a*8)+.32*cos(a*5))
        pt=lambda t:(sin(a)*(1.31+.18*t),-cos(a)*(1.31+.18*t),1.72+t)
        rod(trim,pt(-.12),pt(h),.087,0,5)
        if not dawn:
            rod(shadow,pt(0),pt(h*.71),.096,.031,6)
            rod(trim,pt(h*.69),pt(h*.73),.092,.09,6)
            if i%3==0:
                orb(glow,*pt(h*.75),.028,.028,.045,6)
            orb(trim,*pt(.34),.099,.087,.046,8)
            if i%2==0:
                rod(trim,pt(.17),pt(-.56 if i else -.69),.031,.001)
        elif i%4==0:
            orb(glow,*pt(.19),.064,.064,.076,8)

def sleeve(side):
    # A high left wrist and a lower right one break the mountain silhouette.
    x=4.32*side
    z=-.61 if side<0 else -1.17
    rows=[]
    for j,(h,w,d,y) in enumerate([
            (-8,4.2,3.2,-1.4),(-4.8,3.25,2.73,-1.57),(-3,2.41,2.21,-1.9),
            (-2.2,2.03,1.88,-2.11),(-1.53,1.78,1.54,-2.14),
            (-.98,1.55,1.38,-2.26),(-.63,1.33,1.14,-2.31),
            (-.32,.99,.98,-2.41),(-.19,.61,.85,-2.47),(-.17,.02,.02,-2.48)]):
        row=[]
        for i in range(104):
            a=i*tau/104
            r=1+(.091*sin(13*a+h*.52)+.045*sin(27*a-h*.51)+.03*cos(a*42))*min(1,-h)
            row.append((x+side*(w*sin(a)*r-.17*h),y-d*cos(a)*r,z+h+.16*sin(5*a+h)*min(1,-h)))
        rows.append(row)
    skin(rows,lambda i,j:tint(robe,.58+.34*sin(i*13*tau/104+j*.21)),fabric=True)

    def tube(pigment,path):
        # Local horizontal sections bend around the wrist, then down over the lip.
        rows=[]
        for j,(u,v,h,w,d) in enumerate(path):
            a,b=path[max(j-1,0)],path[min(j+1,len(path)-1)]
            along=Vector((0,b[1]-a[1],b[2]-a[2])).normalized()
            n=Vector((0,along.z,-along.y))
            row=[]
            for k in range(12):
                t=k*tau/12
                p=Vector((x+side*(u+w*cos(t)),-2.47+v,z+h))+n*d*sin(t)
                row.append(tuple(p))
            rows.append(row if side>0 else row[::-1])
        skin(rows,pigment)

    marble=tint(face,.62 if dawn else .84)
    tube(tint(robe,.53),[(.12,2.4,-1.03,.93,.81),(.65,1.41,-.67,.81,.64),
                          (.71,.93,-.29,.68,.51),(.59,.68,-.135,.57,.46)])
    tube(marble,[(.84,1.67,-.78,.52,.41),(.78,1.22,-.42,.43,.39),
                 (.62,.76,-.11,.42,.36),(.43,.37,.011,.41,.32),
                 (.21,.06,.024,.52,.32),(-.11,-.35,-.044,.61,.31),
                 (-.16,-.61,-.13,.6,.266),(-.21,-.73,-.19,.47,.17)])
    for v in [.29,.47,.56]:
        u=.20+.57*v
        tube(trim,[(u+.03,v+.05,0,.455,.347),(u,v,0,.473,.369),(u-.03,v-.05,0,.455,.34)])
    for i in range(4):
        u=-.65+i*.308
        length=([.74,.98,.92,.63] if side<0 else [.95,1,.85,.71])[i]
        w=.152-i*.009
        path=[]
        for v,h,r in [(-.49,-.119,.91),(-.67,-.16,1),(-.94,-.296,.86),
                      (-1.08,-.47,.92),(-1.15,-.7,.79),(-1.18,-.87,.77),
                      (-1.19,-1.13,.61),(-1.18,-1.19,.08)]:
            curl=max(0,-h-.43)
            lean=.85 if side<0 else .31
            path.append((u+(v+.6)*lean-.13*curl,v+curl*curl*.32,h*length,w*r,w*r))
        tube(marble,path)
        if i==2:
            tube(trim,[(u-.185*lean,-.785,-.209*length,.155,.15),(u-.26*lean,-.86,-.25*length,.155,.15)])
    tube(marble,[(-.36,.13,-.05,.21,.22),(-.61,-.035,-.1,.196,.2),
                 (-.84,-.19,-.19,.157,.17),(-1.02,-.41,-.42,.127,.14),
                 (-1.03,-.45,-.48,.03,.04)])


def sanctuary(rng,x,y,z,r):
    # Tiny, lit windows and clustered roofs at the base of the cloth.
    height=r*2.53
    body=[(x,y,-9,r,r),(x,y,z,r,r),(x,y,z+.042,r*1.13,r*1.13)]
    loft(stone,body,8 if dawn else 5)
    if dawn:
        levels=[(.03,1.14),(.23,1.07),(.41,.85),(.57,.46),(.69,.12),(.98,0)]
    else:
        levels=[(.01,1.14),(.15,.94),(.87,.12),(1.33,0)]
    loft(tint(trim,.42) if dawn else tint(robe,.56),
         [(x,y,z+h*height,w*r,w*r) for h,w in levels],8 if dawn else 5)
    for k in range(3):
        if rng.random()>.28:
            rod(glow,(x,y-r,z-.19*k-.06),(x,y-r,z-.19*k-.16),.019,.018,4)


def mantle():
    rng=Random(14)
    # A broad hood flowing over the shoulders and narrowing into the valley.
    rows=[]
    for z,w,d in [(-10,12,4),(-5,10,3.85),(-3.5,8.3,3.6),(-2.7,7,3.02),
                  (-2.2,5.56,2.72),(-1.79,5.12,2.47),(-1.34,4.8,2.18),
                  (-.97,4.43,1.98),(-.64,3.75,1.77),(-.38,2.95,1.55),
                  (-.11,2.13,1.15),(.17,1.72,.75),(.42,1.09,.65)]:
        row=[]
        for i in range(208):
            a=i*tau/208
            pleat=1+.068*sin(19*a+.81*z)+.05*cos(36*a+.53*z)+.024*cos(73*a-z*.7)
            fall=.72*max(0,cos(a))**4*max(0,1+z*.33)
            row.append((sin(a)*w*pleat,-cos(a)*d*pleat+.21,z-fall-.28*cos(7*a+.53*z)*min(1,abs(z))))
        rows.append(row)
    skin(rows,lambda i,j:tint(robe,.59+.33*sin(i*19*tau/208+j*.23)),fabric=True)
    loft(tint(face,.33),[(0,0,-.8,.98,.92),(0,0,-.16,.64,.75),
                         (0,0,.36,.57,.67),(0,0,.61,.59,.64)])
    # Folds suspended between shoulder clasps, with an embroidered hem.
    rows=[]
    for j in range(31):
        t=j/30
        row=[]
        for i in range(81):
            u=(i-40)/40
            r=1-u*u
            hem=.14*sin(25*t+3*u+u*u*4)+.057*sin(47*t+3*u*u)+.036*sin(27*u+8*t)
            row.append((u*(3.16-.85*t),-1.1-r*(2.18-1.71*t+hem)-.11*u,
                        -.55-r*(1.64-1.57*t+hem*.51)+.11*u))
        rows.append(row)
    skin(rows,lambda i,j:trim if j in (1,3) else tint(robe,.36+.29*sin(25*j/30+3*(i-40)/40)),False,True)
    for s in [-1,1]:
        sleeve(s)
    orb(trim,0,-3.35,-2.04,.24,.12,.37)
    orb(shadow,0,-3.44,-2.04,.18,.085,.29)
    rod(glow,(0,-3.53,-2.23),(0,-3.53,-1.9),.018,.013)
    for i in range(175):
        x=rng.uniform(-10,10)
        y=-4.1-rng.random()*1.35
        z=-3.68-.019*x*x+rng.uniform(-.77,.48)+.26*cos(1.53*x)+.34*sin(x*3)
        sanctuary(rng,x,y,z,rng.uniform(.047,.214))
    for center in [-4.85,4.73]:
        for i in range(-5,6):
            sanctuary(rng,center+i*.166,-4.14-abs(i)*.055,-2.61-.16*abs(i)-(.32 if center>0 else 0),
                      .21 if i==0 else .098)


shadow=(.009,.007,.02)
glow=(3,1.44,.42)
for name in ['Veil','Dawn']:
    dawn=name=='Dawn'
    trim=(.94,.53,.14) if dawn else (.32,.32,.42)
    robe=(.54,.45,.38) if dawn else (.018,.019,.044)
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
