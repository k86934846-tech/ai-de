# Rebuild with Blender 4.3: blender -b -t 2 -P scripts/art.py -- hero chat db cup ...
import bpy as b, math as m, sys, os
from mathutils import Vector
pi=m.pi
def init():
    b.ops.wm.read_factory_settings(use_empty=True)
    s=b.context.scene
    s.render.engine='CYCLES'
    s.cycles.samples=25
    s.cycles.use_denoising=False
    s.cycles.max_bounces=5
    s.world=b.data.worlds.new("Sky")
    s.world.use_nodes=True
    s.world.node_tree.nodes['Background'].inputs[0].default_value=(.8,.86,1,1)
    s.world.node_tree.nodes['Background'].inputs[1].default_value=.88
    s.render.film_transparent=True
    s.view_settings.view_transform='Khronos PBR Neutral'
    s.view_settings.exposure=-.37
    for xyz,size,power,color in [((-4,-4,7),5,760,(1,.98,.97)),((5,-1,4),4,340,(.88,.94,1)),((3,4,5),3.5,850,(.8,.9,1)),((-3,-4,0),2,60,(.85,.93,1))]:
        b.ops.object.light_add(type='AREA',location=xyz)
        l=b.context.object
        l.data.energy=power
        l.data.shape='DISK'
        l.data.size=size
        l.data.color=color
        l.rotation_euler=Vector(xyz).to_track_quat('Z','Y').to_euler()
    return s
def mat(c):
    if type(c)!=str: return c
    if c in b.data.materials: return b.data.materials[c]
    a=b.data.materials.new(c)
    a.use_nodes=True
    bsd=a.node_tree.nodes.get('Principled BSDF')
    bsd.inputs['Base Color'].default_value=(*[(int(c[i:i+2],16)/255)**2.2 for i in (0,2,4)],1)
    bsd.inputs['Roughness'].default_value=.29 if len(c)==6 else .21
    bsd.inputs['Metallic'].default_value=.06 if len(c)==6 else .38
    bsd.inputs['Coat Weight'].default_value=.16
    return a
def gradient(c1,c2):
    a=mat(c1)
    n=a.node_tree.nodes
    link=a.node_tree.links.new
    tex=n.new('ShaderNodeTexCoord')
    xyz=n.new('ShaderNodeSeparateXYZ')
    link(tex.outputs['Generated'],xyz.inputs[0])
    ramp=n.new('ShaderNodeValToRGB')
    link(xyz.outputs['Z'],ramp.inputs[0])
    for i,c in enumerate((c1,c2)):
        ramp.color_ramp.elements[i].color=mat(c).node_tree.nodes['Principled BSDF'].inputs[0].default_value
    link(ramp.outputs[0],n['Principled BSDF'].inputs[0])
    return a
def finish(a,p,v,c,bevel=0,r=(0,0,0)):
    a.parent=p
    a.location=v
    a.rotation_euler=[m.radians(e) for e in r]
    if c:
        a.data.materials.append(mat(c))
        for face in a.data.polygons: face.use_smooth=True
        if bevel:
            f=a.modifiers.new('soft','BEVEL')
            f.segments=6; f.width=bevel; f.harden_normals=True
            a.modifiers.new('normals','WEIGHTED_NORMAL')
    return a
def group(p=None,v=(0,0,0),r=(0,0,0),scale=1):
    a=b.data.objects.new('group',None)
    b.context.collection.objects.link(a)
    a.scale=(scale,)*3
    return finish(a,p,v,None,0,r)
def box(p,v,d,c,be=.04,r=(0,0,0)):
    b.ops.mesh.primitive_cube_add(size=1)
    a=b.context.object
    a.dimensions=d
    b.ops.object.transform_apply(location=False,rotation=False,scale=True)
    return finish(a,p,v,c,be,r)
def cyl(p,v,rad,h,c,be=.04,r=(0,0,0)):
    b.ops.mesh.primitive_cylinder_add(vertices=96,radius=rad,depth=h)
    return finish(b.context.object,p,v,c,be,r)
def ball(p,v,d,c):
    b.ops.mesh.primitive_uv_sphere_add(segments=48,ring_count=24,radius=1)
    a=b.context.object
    a.scale=(d,d,d) if type(d) in [float,int] else d
    return finish(a,p,v,c)
def poly(p,v,pts,dep,c,be=.03,r=(0,0,0)):
    me=b.data.meshes.new('shape')
    l=len(pts)
    me.from_pydata([(x,y,z) for y in [-dep/2,dep/2] for x,z in pts],[],[tuple(range(l)),tuple(reversed(range(l,2*l)))]+[(i,i+l,(i+1)%l+l,(i+1)%l) for i in range(l)])
    me.update()
    a=b.data.objects.new('shape',me)
    b.context.collection.objects.link(a)
    b.context.view_layer.objects.active=a
    b.ops.object.mode_set(mode='EDIT')
    b.ops.mesh.select_all(action='SELECT')
    b.ops.mesh.normals_make_consistent(inside=False)
    b.ops.object.mode_set(mode='OBJECT')
    return finish(a,p,v,c,be,r)
def rr(p,v,w,h,d,rad,c,be=.035,r=(0,0,0)):
    pts=[]
    for i in range(4):
        for j in range(13):
            t=(i+j/12)*pi/2
            pts.append(((1 if i==0 or i==3 else -1)*(w/2-rad)+rad*m.cos(t),(1 if i<2 else -1)*(h/2-rad)+rad*m.sin(t)))
    return poly(p,v,pts,d,c,be,r)
def star(p,v,a,c='FFAF08+',r=12,n=4):
    pts=[]
    for i in range(n):
        for j in range(13):
            t=(i+j/12)*2*pi/n
            d=a*(.38+.62*(abs(j-6)/6)**2) if n==4 else a*(.42+.58*abs(j-6)/6)
            pts.append((d*m.cos(t+pi/2),d*m.sin(t+pi/2)))
    return poly(p,v,pts,a*.47,c,.068*a,(-12,r,17))
white='F5F7FF'
blue='1554F8'
def chat(p,c,reverse=False,lines=False):
    rr(p,(0,0,0),2.4,1.72,.59,.55,c,.21)
    sign=-1 if reverse else 1
    poly(p,(0,-.005,0),[(sign*x,z) for x,z in [(-.84,-.57),(-.78,-.93),(-.86,-1.21),(-.59,-1.12),(-.02,-.68)]],.31,c,.068)
    if not lines:
        for x in [-.61,0,.61]: ball(p,(x,-.285,0),(.178,.103,.178),white)
    else:
        for i in range(2): rr(p,(-.22*i,-.3,.21-.42*i),1.33-.44*i,.205,.13,.098,white,.058)
def db(p,c='00AB92'):
    for i in range(3):
        cyl(p,(0,0,(i-1)*.67),1.13,.58,c,.115)
        if i<2:cyl(p,(0,0,(i-1)*.67+.33),.979,.2,'D7FFF8',.02)
        for a in [-.55,-.33]:
            ball(p,(1.12*m.sin(a),-1.12*m.cos(a),(i-1)*.67),.071,'ECFFFF')
def code(p,v,k):
    q=group(p,v,scale=k)
    pts=[(-.51,.53),(-.37,.335),(-.79,0),(-.37,-.335),(-.51,-.53),(-1.12,-.08),(-1.12,.08)]
    for i in [1,-1]:poly(q,(0,0,0),[(x*i,z) for x,z in pts],.14,'FFFFFF',.047)
    rr(q,(0,0,0),.24,1.34,.14,.11,'FFFFFF',.044,(0,16,0))
def laptop():
    base=group(None,(-.07,-.14,-.96),(5,-4,-26))
    silver='ADBFFF+'
    rr(base,(0,0,0),4.64,2.98,.246,.234,silver,.091,(-90,0,0))
    rr(base,(0,0,.116),4.63,2.975,.065,.23,'D7E4FF',.028,(-90,0,0))
    rr(base,(0,-.975,.151),1.63,.829,.021,.083,'A5BDF5',.009,(-90,0,0))
    rr(base,(0,-.975,.165),1.58,.78,.01,.078,'C7DAFF',.004,(-90,0,0))
    rr(base,(0,.405,.159),4.13,1.71,.021,.11,'819ADE',.008,(-90,0,0))
    for j in range(5):
        for i in range(-6,7):
            if j==0 and 0<abs(i)<3: continue
            box(base,(i*.312,.405+(j-2)*.321,.207),(1.53 if j==0 and i==0 else .278,.261,.083),'546DC8',.033)
    for y in [.5,.94]:
        rr(base,(-2.32,y,0),.257,.08,.012,.04,'465591',.005,(0,0,-90))
    top=group(base,(0,1.34,.15),(-13,0,0))
    rr(top,(0,0,1.448),4.64,2.95,.232,.234,'A6BAFA+',.088)
    rr(top,(0,-.096,1.448),4.61,2.917,.102,.228,'E2EDFF',.049)
    rr(top,(0,-.149,1.49),4.322,2.57,.034,.133,gradient('0F39DC','2879FF'),.015)
    ball(top,(0,-.149,2.847),.034,'687FC1')
    code(top,(0,-.21,1.49),.953)
def cup():
    p=group(None,(0,0,.06),(0,10,-16))
    gold='FFA209+'
    for x in [-1,1]:
        b.ops.mesh.primitive_torus_add(major_radius=.52,minor_radius=.112,major_segments=64,minor_segments=24)
        a=finish(b.context.object,p,(x*.92,0,.55),gold,0,(90,0,0))
        a.scale.z=.89;a.scale.y=1.13
    cyl(p,(0,0,-.59),.185,.87,gold,.071)
    cyl(p,(0,0,-.942),.413,.194,gold,.085)
    cyl(p,(0,0,-1.196),.746,.38,'DA6E12+',.09)
    cyl(p,(0,0,-1.052),.749,.127,gold,.056)
    bowl=ball(p,(0,0,.75),(1.012,1.012,1.14),gold)
    for v in bowl.data.vertices: v.co.z=min(v.co.z,.314)
    cyl(p,(0,0,.983),1.015,.71,gold,.098)
    cyl(p,(0,0,1.311),1.07,.193,'FFAF0B+',.082)
    cyl(p,(0,0,1.404),.925,.04,'CB6C03+',.02)
    star(p,(0,-1,.791),.523,'FFE383+',-5,5)
def terminal(p):
    rr(p,(0,0,0),3.36,2.55,.43,.45,'3B75F8',.142)
    rr(p,(0,-.224,-.183),2.99,1.82,.091,.264,'192F8D',.04)
    for i in range(3):ball(p,(-1.146+i*.264,-.217,1),.078,white)
    code(p,(0,-.299,-.19),.846)
def art(name):
    s=init()
    hero=name=='hero'
    b.ops.object.camera_add(location=(0,-16,6.83 if hero else 5.8))
    cam=b.context.object
    cam.rotation_euler=Vector(cam.location).to_track_quat('Z','Y').to_euler()
    cam.data.type='ORTHO'
    cam.data.ortho_scale=10.9 if hero else 5.15
    if hero: cam.location.z+=.44
    s.camera=cam
    s.render.resolution_x,s.render.resolution_y=(1460,766) if hero else (600,540)
    if hero:
        laptop()
        chat(group(None,(-2.846,.255,1.253),(-12,-10,-12),.625),'8558FB')
        db(group(None,(3.19,-.72,-.36),(3,9,5),.68),'00ABA6')
        star(None,(3.19,.22,1.607),.421)
        star(None,(-3.95,0,.414),.233,'FFB10C+')
        ball(None,(-3.09,-.49,-.473),.14,'5084FF+')
        ball(None,(4.035,.04,.812),.122,'7956FB')
    if name=='chat':
        chat(group(None,(.83,.5,.4),(-5,10,-12),.99),'A78BFF',True,True)
        chat(group(None,(-.49,-.432,-.194),(-5,-8,19),1.057),'7845F7')
        star(None,(-1.75,.44,1.17),.319,'9762FF+')
        ball(None,(1.67,-.1,-.93),.141,'A474FF')
    if name=='db':
        db(group(None,(0,0,0),(4,-9,-1),1.168))
        star(None,(1.589,-.51,.973),.325,'08C1A0+')
        ball(None,(-1.731,0,-.588),.156,'34D9BC')
    if name=='cup':
        cup()
        star(None,(-1.73,0,.496),.303,'FFA900+')
        star(None,(1.758,0,-.519),.232,'FFAC07+')
        ball(None,(1.323,0,1.408),.113,'FF8419')
    if name=='code':
        terminal(group(None,(0,0,0),(-4,-8,23)))
        star(None,(1.58,0,1.108),.36,'5D89FF+')
    if name=='book':
        p=group(None,(0,0,0),(0,0,-26))
        for i,c in enumerate(['FF6D67','F94472','FF9F40']):
            q=group(p,(0,0,-.68+.68*i),(0,0,18*i-15))
            box(q,(0,0,0),(2.83,1.905,.472),'FFF6E5',.11)
            for z in [-.254,.254]:box(q,(0,0,z),(3,2,.128),c,.061)
            box(q,(-1.423,0,0),(.27,2,.631),c,.13)
        star(None,(-1.828,0,.86),.329,'FF7267+')
    if name=='goal':
        q=group(None,(0,0,0),(-8,0,-21))
        for i in range(5): cyl(q,(0,-.08*i,0),1.54-.293*i,.43,'FF4E68' if i%2==0 else white,.097,(90,0,0))
        p=group(q,(0,-.58,0),(42,0,-56))
        cyl(p,(0,-1,0),.097,2.025,blue,.025,(90,0,0))
        for i in [-1,1]: box(p,(0,-1.79,.196*i),(.15,.67,.297),blue,.066,(-23*i,0,0))
    s.render.filepath=os.path.abspath('public/art/'+name+'.png')
    b.ops.render.render(write_still=True)
for name in sys.argv[sys.argv.index('--')+1:]:art(name)
