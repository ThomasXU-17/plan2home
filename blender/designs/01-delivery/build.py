"""01 交付样板房。单位 m。新增尺寸为适配估计。
在根目录用 Blender 后台运行本脚本。人工编辑后请另存，本脚本默认拒绝覆盖。
"""
import bpy, math, sys, json
from math import pi, cos, sin, hypot, atan2
from mathutils import Vector
from pathlib import Path
HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[2]
revised='--sample-02' in sys.argv
design=HERE.parent/'02-delivery' if revised else HERE
SHELL=design/'shell.blend' if revised else ROOT/'blender/architecture/shell.blend'
OUT=design/'main.blend'
if OUT.exists() and '--rebuild' not in sys.argv: raise FileExistsError(OUT)
bpy.ops.wm.read_factory_settings(use_empty=True)
D=bpy.data
title='样板 02' if revised else '交付样板房'
S=bpy.context.scene;S.name='01  '+title+' · 揭顶'
I=D.scenes.new('02  '+title+' · 室内')
with bpy.data.libraries.load(str(SHELL),link=True) as (a,b):
    b.collections=[s for s in a.collections if s.startswith(('01_ARCHITECTURE','08 ','03_LIGHTING','04_CAMERAS','99_HELPERS'))]
def linked(prefix,libs=b.collections):
    return next(c for c in libs if c.name.startswith(prefix))
arch=linked('01_ARCHITECTURE');roof=linked('08 ')
layout=json.loads(arch['参数']) if revised else {}
for sc in (S,I):
    for c in (arch,linked('03_LIGHTING')):sc.collection.children.link(c)
    sc.unit_settings.system='METRIC';sc.unit_settings.scale_length=1
    sc.render.engine='CYCLES';sc.cycles.samples=40;sc.cycles.use_denoising=True
    sc.cycles.max_bounces=8;sc.cycles.diffuse_bounces=5;sc.cycles.transparent_max_bounces=16
    sc.cycles.sample_clamp_indirect=7;sc.cycles.adaptive_threshold=.023
    sc.world=D.worlds.new(sc.name)
    if sc.world.node_tree is None:
        sc.world.use_nodes = True
    bg=sc.world.node_tree.nodes['Background']
    bg.inputs[0].default_value=(.87,.925,1,1);bg.inputs[1].default_value=1.55 if sc==I else .84
    sc.render.resolution_x,sc.render.resolution_y=(1760,1100) if sc==I else (1860,1700)
    sc.render.resolution_percentage=100;sc.render.image_settings.file_format='PNG'
    sc.render.filepath='//../../../renders/previews/'+design.name+'/'+sc.name[:2]+'-'
    sc.view_settings.view_transform='AgX';sc.view_settings.look='AgX - Medium High Contrast'
    sc.view_settings.exposure= -.18 if sc==I else .25
    sc['依据']='REF-WH-001 · 画面适配，所有新增尺寸和材料为推估，非实测。'
    if revised:sc['依据']+=' 样板 02 按屋主标注修正，主卫北窗朝背阴天井。'
    sc['坐标']='公制 Z 向上，厅面基准 0，新增面层作显示薄层，X 向右，Y 向图上。'
S.collection.children.link(linked('99_HELPERS'));I.collection.children.link(roof)
def coll(n,*parents):
    c=D.collections.new(n)
    for p in parents:p.children.link(c)
    return c
interior=coll('02_INTERIOR  /  交付饰面及设备',S.collection,I.collection)
over=coll('03  吊顶和照明  /  仅室内',I.collection)
cams=coll('04  室内机位',I.collection)
bird=coll('04  全景机位',S.collection)
rooms={o['空间编号']:coll(o.name,interior) for o in arch.all_objects if o.get('空间编号')}
def group(i,n):return coll(n,rooms['R%02d'%i])
def mat(n,c,key='wall',rough=.48,metal=0,pattern='',light=0):
    m=D.materials.new(n)
    if m.node_tree is None:
        m.use_nodes = True
    m['web']=key
    m.diffuse_color=(*c,1)
    nt=m.node_tree;p=nt.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*c,1)
    p.inputs['Roughness'].default_value=rough;p.inputs['Metallic'].default_value=metal
    if light:
        p.inputs['Emission Color'].default_value=(*c,1);p.inputs['Emission Strength'].default_value=light
    if pattern:
        def node(k,x,y):
            a=nt.nodes.new('ShaderNode'+k);a.location=(x,y);return a
        tc=node('TexCoord',-1300,0);v=node('VectorMath',-1100,0);v.operation='MULTIPLY'
        nt.links.new(tc.outputs['Object'],v.inputs[0])
        scales={'wood':(1.3,31,1.5),'oak':(15,15,1.15),'silk':(6,6,4),'vein':(1.25,1.25,1.25),'band':(1.3,1.3,19),'tile':(1.1,1.1,2)}
        v.inputs[1].default_value=scales[pattern]
        noise=node('TexNoise',-880,0);noise.inputs['Scale'].default_value=2.6;noise.inputs['Detail'].default_value=6
        noise.inputs['Roughness'].default_value=.66;noise.inputs['Distortion'].default_value=.28
        nt.links.new(v.outputs[0],noise.inputs['Vector'])
        ramp=node('ValToRGB',-590,30);r=ramp.color_ramp
        k={'band':.42,'tile':.13,'wood':.13,'oak':.105,'silk':.09,'vein':.23}[pattern]
        for e,fac,pos in zip(r.elements,(1-k,1+k),(.30,.7)):
            e.position=pos;e.color=(*[t*fac for t in c],1)
        if pattern in ('tile','vein','band'):
            for pos,fac in [(.393,1-k*.64),(.407,1-1.3*k),(.425,1-k*.26),(.589,1+k*.38),(.60,1+1.8*k),(.61,1+.52*k)]:
                r.elements.new(pos).color=(*[t*fac for t in c],1)
        nt.links.new(noise.outputs['Fac'],ramp.inputs[0]);nt.links.new(ramp.outputs[0],p.inputs['Base Color'])
    return m
paint=mat('云白 · 涂装',(.795,.76,.706),'wall',.78)
white=mat('瓷白',(.89,.88,.845),'cap',.18)
tile=mat('暖灰米石纹 · 亮面',(.495,.436,.372),'floor',.087,0,'tile')
tile.node_tree.nodes.get('Principled BSDF').inputs['Coat Weight'].default_value=.37
tile.node_tree.nodes.get('Principled BSDF').inputs['Coat Roughness'].default_value=.063
limestone=mat('米色哑面砖',(.63,.57,.47),'floor',.33,0,'tile')
stone=mat('横纹石 · 暖米',(.50,.392,.255),'sill',.26,0,'band')
jasper=mat('横纹石 · 灰褐',(.32,.276,.20),'wet',.29,0,'band')
quartz=mat('云纹浅台面',(.79,.746,.675),'cap',.22,0,'vein')
lightoak=mat('米杏平板',(.512,.417,.335),'sill',.44,0,'oak')
panel=mat('雾杏墙板',(.405,.311,.232),'sill',.52,0,'oak')
fabric=mat('浅米肌理',(.712,.656,.562),'wall',.69,0,'silk')
timber=[mat('浅木地板 '+str(i),(.517*q,.391*q,.268*q),'terrace',.42,0,'wood') for i,q in enumerate([1,.96,1.055,.92,1.03])]
mocha=mat('茶棕烤漆',(.158,.084,.056),'door',.115,0,'oak')
walnut=mat('咖棕细格栅',(.095,.044,.031),'door',.4,0,'oak')
bronze=mat('香槟金拉丝',(.38,.256,.15),'railing',.31,.59)
shadow=mat('暗缝',(.038,.027,.022),'frame',.38)
black=mat('深色烤漆',(.012,.014,.016),'seal',.2,.22)
steel=mat('拉丝钢',(.49,.506,.5),'steel',.21,.8)
mirror=mat('银镜',(.88,.9,.92),'steel',.018,1)
glow=mat('灯带', (1,.788,.54),'cap',.29,0,'',6.5)
glass=next(m for m in D.materials if m.name.startswith('无色玻璃'))
def mesh(n,verts,faces,m,g,bevel=0,center=None):
    me=D.meshes.new(n);c=Vector(center) if center else sum(map(Vector,verts),Vector())/len(verts)
    me.from_pydata([Vector(v)-c for v in verts],[],faces);me.update()
    o=D.objects.new(n,me);g.objects.link(o);o.location=c;me.materials.append(m)
    if bevel:
        md=o.modifiers.new('收边','BEVEL');md.width=bevel;md.segments=3;md.harden_normals=True
    if m==glass:o.visible_shadow=False;o.display_type='WIRE'
    return o
def slab(n,p,z,t,m,g,b=.001,center=None):
    assert t>z,n
    if sum(x*v-u*y for (x,y),(u,v) in zip(p,p[1:]+p[:1]))<0:p=p[::-1]
    N=len(p)
    return mesh(n,[(x,y,h) for h in [z,t] for x,y in p],[tuple(reversed(range(N))),tuple(range(N,2*N))]+[(i,(i+1)%N,N+(i+1)%N,N+i) for i in range(N)],m,g,b,center)
def rect(x,X,y,Y):return [(x,y),(X,y),(X,Y),(x,Y)]
def box(n,x,X,y,Y,z,t,m,g,b=.001,block=False):
    assert x<X and y<Y,(n,x,X,y,Y)
    o=slab(n,rect(x,X,y,Y),z,t,m,g,b)
    if block:o['碰撞']=True
    return o
def beam(n,a,b,w,z,t,m,g,edge=.001):
    x,y=a;u,v=b;d=hypot(u-x,v-y);dx=(y-v)*w/(2*d);dy=(u-x)*w/(2*d)
    return slab(n,[(x+dx,y+dy),(u+dx,v+dy),(u-dx,v-dy),(x-dx,y-dy)],z,t,m,g,edge)
def disc(n,x,y,r,z,t,m,g,sy=1,b=.002,N=28):
    return slab(n,[(x+r*cos(2*pi*i/N),y+sy*r*sin(2*pi*i/N)) for i in range(N)],z,t,m,g,b)
def light(n,pos,power,size,aim=None,col=(1,.928,.85),g=over,spot=False):
    d=D.lights.new(n,'SPOT' if spot else 'AREA');d.energy=power;d.color=col;d.specular_factor=0.016
    if spot:d.spot_size=.93;d.spot_blend=.72;d.shadow_soft_size=.023
    else:d.shape='DISK';d.size=size;d.spread=2.6
    o=D.objects.new(n,d);g.objects.link(o);o.location=pos;o.visible_glossy=False
    if aim:o.rotation_euler=(Vector(aim)-Vector(pos)).to_track_quat('-Z','Y').to_euler()
    return o
def rounded(x,X,y,Y,r):
    return [(a+r*cos((k+j/10)*pi/2),b+r*sin((k+j/10)*pi/2)) for k,(a,b) in enumerate(((X-r,Y-r),(x+r,Y-r),(x+r,y+r),(X-r,y+r))) for j in range(11)]
def ring(n,outer,inner,z,t,m,g):
    N=len(outer);fs=[]
    for j in range(4):
        for i in range(N):
            a=j*N+i;b=j*N+(i+1)%N;c=(j+1)%4*N+i;d=(j+1)%4*N+(i+1)%N
            fs.append((a,b,d,c))
    return mesh(n,[(x,y,h) for p,h in ((outer,z),(outer,t),(inner,t),(inner,z)) for x,y in p],fs,m,g,.002)
def cove(n,x,X,y,Y,power,margin=.21):
    g=coll(n+' · 弧角灯槽',over)
    def path(d,r):return rounded(x+d,X-d,y+d,Y-d,r)
    ring(n+' 周边下吊',path(0,.003),path(margin,.224),2.545,2.65,paint,g)
    ring(n+' 灯槽侧唇',path(margin-.026,.25),path(margin,.224),2.648,2.69,paint,g)
    ring(n+' 线光',path(margin-.069,.293),path(margin-.03,.254),2.65,2.657,glow,g)
    ring(n+' 反射边光',path(margin+.056,.193),path(margin+.088,.161),2.785,2.796,glow,g)
    slab(n+' 内顶',path(margin+.132,.135),2.749,2.798,paint,g)
    for dx in [x+margin+.31,X-margin-.31]:
        for dy in [y+margin+.32,Y-margin-.32]:
            disc('小筒灯暗圈',dx,dy,.036,2.738,2.749,shadow,g)
            disc('小筒灯灯芯',dx,dy,.022,2.737,2.738,glow,g)
    light(n+' 柔光',((x+X)/2,(y+Y)/2,2.70),power,min(X-x,Y-y)*.68)
def vent(x,X,y,z=2.54):
    box('风口阴影',x,X,y,y+.124,z-.002,z,shadow,over)
    for j in range(7):box('线形风口',x,X,y+j*.019,y+j*.019+.01,z-.009,z-.002,paint,over)
def ceiling(n,x,X,y,Y,h,w):
    box(n+' 平吊顶',x,X,y,Y,h,2.797,paint,over)
    for p in [.26,.74]:
        for q in [.36,.64]:
            a=x+(X-x)*q;b=y+(Y-y)*p
            disc(n+' 嵌灯',a,b,.038,h-.01,h,shadow,over);disc('灯芯',a,b,.023,h-.012,h-.01,glow,over)
    light(n,((x+X)/2,(y+Y)/2,h-.045),w,min(X-x,Y-y)*.68)
cove('客餐厅',3.852,8.798,1.951,8.398,195,.315)
cove('临窗区',3.852,8.798,.103,1.947,58,.16)
cove('下侧次卧',.104,3.295,1.504,4.496,82)
cove('主卧',9.005,12.595,.713,4.196,106)
cove('书房',6.403,8.797,8.505,11.443,72)
if layout.get('openStudy'):box('书房吊顶收口',6.4,8.8,8.398,8.505,2.545,2.65,paint,over,0)
cove('上侧次卧',9.004,11.796,8.504-.3,11.443,78)
vent(4.45,7.97,8.153);vent(9.42,11.50,4.03)
for a in [('入户',2.152,3.748,4.705,6.198,2.55,32),('厨房',3.704,6.196,8.605,11.448,2.526,88),('主卫',10.303,12.596,4.304,6.196,2.515,65),('客卫',10.055,11.797,6.405,8.098,2.51,44),('洗漱区',8.905,9.946,6.405,8.098,2.51,29),('过道',9.006,10.196,4.205,6.192,2.535,25)]:
    ceiling(*a)
for y in (2.35,2.93):
    light('客厅双洗墙',(8.54,y,2.533),32,0,(8.86,y,1.52),spot=True)
    disc('射灯',8.54,y,.027,2.538,2.545,shadow,over)
if layout.get('lobby'):
    for x,y,h in layout['lobby']['lights']:
        disc('门厅嵌灯',x,y,.067,h+.004,2.8,shadow,over)
        disc('门厅灯芯',x,y,.054,h,h+.004,glow,over)
        light('门厅照明',(x,y,h-.04),54,.65)

def bounds(o):
    p=[o.matrix_world@Vector(q) for q in o.bound_box]
    return tuple(round(f(v[i] for v in p),4) for i in range(3) for f in (min,max))
bpy.context.view_layer.update()
walls=[bounds(o) for o in arch.all_objects if o.get('墙厚依据')]
def ribs(n,x,X,y,Y,z,t,m,g,alongX=True,pitch=.026):
    a,b=(x,X) if alongX else (y,Y)
    N=max(1,round((b-a)/pitch));s=(b-a)/N
    for j in range(N):
        u=a+s*(j+.09);v=u+s*.71
        box(n,*((u,v,y,Y) if alongX else (x,X,u,v)),z,t,m,g,min(.004,s*.17))
def decorate(i,p,h,g):
    # 只在墙段与空间实际相接的位置加完成面，避开洞口与飘窗。
    for (x,y),(X,Y) in zip(p,p[1:]+p[:1]):
        horiz=y==Y;u=y if horiz else x;a,b=sorted((x,X) if horiz else (y,Y))
        for l,r,f,k,z,t in walls:
            lo,hi,d,e=(l,r,f,k) if horiz else (f,k,l,r)
            if not (u in (d,e) and hi>a and b>lo):continue
            q=max(a,lo);v=min(b,hi);side=1 if u==e else -1
            if v-q<.008:continue
            def span(ds,de):
                j,jj=sorted((u+ds*side,u+de*side))
                return (q,v,j,jj) if horiz else (j,jj,q,v)
            m=limestone if i in [3,8,9] else paint
            if max(z,h+.005)<t:box('墙面',*span(.0003,.003),max(z,h+.005),t,m,g,0)
            if z>h+.01 or t<.17 or i==7 and y==.1:continue
            wood=i in [4,5,6,7];h1=.86 if i==8 else .148 if i==9 else .136
            box('墙裙' if i==8 else '踢脚',*span(.003,.012),h+.005,h1,jasper if i in (8,9) else panel if wood else stone,g)
            if wood:ribs('竖纹脚线',*span(.012,.017),h+.005,h1,lightoak,g,horiz,.032)
for o in arch.all_objects:
    if o.get('空间编号'):
        i=int(o['空间编号'][1:])
        if i in (12,13):continue
        f=max(o.data.polygons,key=lambda f:f.normal.z)
        pts=[o.matrix_world@o.data.vertices[k].co for k in f.vertices]
        p=[(round(v.x,4),round(v.y,4)) for v in pts];h=round(pts[0].z,4)
        g=group(i,'饰面 · '+o['空间编号']);wood=i in (4,5,6,7)
        slab('面层 · 示意厚度',p,h+.0001,h+.004,timber[0] if wood else tile if i in (1,2,10) else limestone,g,0)
        decorate(i,p,h,g)
        if wood:
            x,X,y,Y,_,_=bounds(o)
            if i==6:X=3.30;Y=4.50
            if i==7:Y=4.20;y=.71
            row=0
            while y<Y-.004:
                u=x;col=0
                while u<X-.005:
                    v=min(X,u+([.56,.96,1.34][row%3] if col==0 else 1.34))
                    box('木地板',u+.0006,v-.0006,y+.0006,min(y+.185,Y)-.0006,.004,.006,timber[(row*3+col*4)%5],g,.00035)
                    col+=1;u=v
                row+=1;y+=.185
    elif '门口地面' in o.name:
        x,X,y,Y,_,_=bounds(o);box(o.name[:3]+' 收口石',x,X,y,Y,.0001,.005,tile,interior)
g=rooms['R02']
if layout.get('openStudy'):box('书房入口面层',6.4,8.8,8.4,8.5,.0001,.004,tile,g,0)
for j in range(5):
    end=8.5 if layout.get('openStudy') and 4.54+j*.985>6.4 else 8.39
    box('石纹拼缝',4.54+j*.985,4.5414+j*.985,.105,end,.004,.00435,jasper,g,0)
for j in range(5):box('石纹拼缝',3.85,8.8,1.26+j*1.57,1.2615+j*1.57,.004,.00437,jasper,g,0)
# 正面方向统一用本地横向 u、进深 v（由墙至人）描述
def face(g,side,back):
    def piece(n,a,b,d,D,z,t,m,bv=.002,block=False):
        j,k=sorted((back+d*side[1],back+D*side[1]))
        return box(n,*((a,b,j,k) if side[0]=='y' else (j,k,a,b)),z,t,m,g,bv,block)
    return piece
N=('y',1);W=('x',-1);E=('x',1);B=('y',-1)
def cabinet(F,n,a,b,d,z,t,count,finish,handles=False,base=.014):
    F(n+' 箱体',a,b,base,d-.023,z,t,walnut if finish==mocha else panel,.004,True)
    for j in range(count):
        s=a+j*(b-a)/count;u=a+(j+1)*(b-a)/count
        o=F(n+' 门板',s+.002,u-.002,d-.022,d,z+.004,t-.004,finish,.003)
        axis=0 if o.dimensions.x>o.dimensions.y else 1
        off=Vector((0,0,0));off[axis]=(-1 if j%2==0 else 1)*(u-s-.005)/2
        o.location+=off
        for pt in o.data.vertices:pt.co-=off
        o['门轴']='沿局部 Z 旋转，方向及开启角度待复核'
        if handles:
            p=u-.047 if j%2==0 else s+.047
            h=F('内嵌拉手',p-.009,p+.009,d,d+.016,.935,1.178,shadow,.004)
            h.location-=o.location;h.parent=o
def switch(F,x,h=.97,w=.17,d=.005):
    F('开关面板',x-w/2,x+w/2,d,d+.01,h-.04,h+.04,shadow,.004)
    for j in range(2):
        q=x+w*(j-1)/2
        F('按键',q+.004,q+w/2-.004,d+.01,d+.013,h-.037,h+.037,black if j else steel,.002)
g=group(1,'K03–05 · 玄关柜')
F=face(g,N,4.70)
cabinet(F,'玄关双门高柜',2.17,3.229,.368,.012,2.54,2,lightoak,True)
F('开放格背石',3.229,3.599,.018,.055,.2,2.54,stone)
F('开放格端板',3.599,3.624,.014,.368,.006,2.54,lightoak,.003,True)
cabinet(F,'悬空小柜',3.23,3.599,.354,.183,.812,1,lightoak)
for z in [.812,1.285,1.728,2.173,2.502]:
    F('石纹搁板',3.23,3.599,.054,.367,z,z+.034,stone,.009)
    F('层板灯',3.25,3.58,.308,.335,z-.005,z,glow)
F('小柜扣手',3.346,3.48,.355,.359,.785,.811,shadow)
ribs('玄关木格栅',2.155,2.17,5.08,6.18,.14,2.545,lightoak,g,False)
g=group(2,'K06–09 · 客厅分缝墙面')
F=face(g,W,8.80)
panels=[(.123,3.15)] if layout.get('openLounge') else [(.123,1.92),(1.96,3.15)]
for u,v in panels+[(3.15,3.97),(3.97,4.58),(5.516,6.195)]:
    if u>=3.97:F('木饰面',u+.002,v-.002,.004,.025,.136,2.54,panel)
    else:
        for z,t in [(.136,.78),(.78,1.43),(1.43,2.08),(2.08,2.54)]:F('浅色硬包分格',u+.001,v-.001,.004,.022,z+.001,t-.001,fabric,.002)
switch(F,4.24,1.15,.09,.025)
box('横纹石侧墙',3.405,3.437,1.31,3.18,.138,2.58,stone,g)
if not layout.get('openLounge'):
    g=group(2,'K08 · 可选浅框玻璃隔断 [位置暂估]')
    # 五扇居中叠开一格，保持窗前可达；玻璃横带
    for j in range(5):
        x=3.46+j*1.059 if j!=2 else 3.46+3*1.059
        y=1.908 if j!=2 else 1.968
        for a in (x,x+1.025):box('浅框竖梃',a,a+.033,y-.022,y+.022,.01,2.544,lightoak,g)
        for z in (.007,2.511):box('水平框',x+.033,x+1.025,y-.02,y+.02,z,z+.033,lightoak,g)
        box('通透玻璃',x+.033,x+1.025,y-.005,y+.005,.04,2.511,glass,g,0,True)
        box('浅色提示横带',x+.033,x+1.025,y+.005,y+.006,1.02,1.098,white,g,0)
    box('上轨',3.452,8.775,1.876,1.995,2.54,2.564,lightoak,g)
    box('下轨',3.452,8.775,1.876,1.995,.005,.009,bronze,g)
def rail(i,x,X,y,z,t):
    g=group(i,'窗内黑色护栏 · 暂估')
    for h in [z,t-.026]:box('栏杆横档',x,X,y,y+.031,h,h+.026,black,g,.004)
    n=round((X-x)/.128)
    for j in range(n+1):
        a=x+.01+(X-x-.02)*j/n;w=.014 if j%8==0 else .007
        box('护栏',a-w,a+w,y+.005,y+.024,z+.026,t-.026,black,g,.002)
rail(2,4.465,8.76,.153,.432,1.145);rail(7,9.025,12.565,.155,.47,1.14)
if layout.get('fullBalcony'):rail(11,.52,3.18,.153,.432,1.145)
else:rail(11,.52,3.18,.16,.46,1.12)
if not layout.get('bedroomSlider'):rail(5,9.02,11.28,11.362,.89,1.155)
g=group(2,'K15–18 · 餐边柜及竖槽墙')
F=face(g,E,3.85)
cabinet(F,'餐边下柜',6.418,8.33,.427,.062,.825,5,lightoak)
F('餐边台面',6.413,8.34,.013,.445,.825,.866,stone,.006)
F('背板',6.416,8.335,.004,.024,.866,2.54,walnut)
ribs('棕色细肋',3.874,3.885,6.416,8.335,.866,2.54,walnut,g,False,.019)
for y in [6.395,8.335]:F('餐边侧封板',y,y+.021,.012,.445,.005,2.54,panel)
for z in (1.375,1.895,2.465):
    F('搁板',6.42,8.334,.037,.318,z,z+.031,walnut,.004)
    F('板下灯条',6.44,8.32,.258,.275,z-.005,z,glow)
    light('柜内光',(4.075,7.38,z-.018),5,.4,(3.856,7.38,z-.25),(1,.697,.441),g)
switch(F,8.07,1.16,.152,.04)
panel_end=6.4 if layout.get('openStudy') else 7.642
box('格栅底',5.495,panel_end,8.371,8.396,.136,2.542,panel,g)
ribs('格栅竖纹',5.495,panel_end,8.356,8.371,.136,2.542,lightoak,g,True,.023)
g=group(6,'K10–12 · 次卧通顶柜')
cabinet(face(g,B,5.2),'次卧柜',.12,1.934,.639,.006,2.266,4,lightoak,True)
box('柜顶暗槽',.12,1.934,4.59,5.18,2.266,2.575,shadow,g)
ribs('柜顶格栅',.12,1.934,4.56,4.59,2.266,2.575,lightoak,g,True,.036)
g=group(7,'K27–28 · 主卧柜与背景')
cabinet(face(g,B,4.2),'主卧衣柜',10.247,12.545,.575,.006,2.54,5,lightoak,True)
F=face(g,W,12.6)
for u,v in [(.73,1.224),(1.224,3.119),(3.119,3.61)]:
    F('框线底板',u,v,.005,.036,.009,2.545,bronze)
    F('浅色肌理墙板',u+.024,v-.024,.036,.052,.028,2.522,fabric,.004)
for y in (.97,3.355):
    switch(F,y,.75,.21,.053);switch(F,y,.292,.09,.053)
box('飘窗石台面',9.009,12.731,.109,.708,.45,.466,quartz,g,.006)
for i,x,y in [(4,6.40,10.37),(5,11.8,10.38),(6,.10,2.058),(7,9,2.15)]:
    F=face(rooms['R%02d'%i],E if i in (4,6,7) else W,x)
    switch(F,y,.785);switch(F,y+.527,.286,.09)

# 门套与处于开启状态的门扇。下侧次卧门靠上，主卧门靠上。
for o in arch.all_objects:
    if not (o.name[:3] in ['D0'+str(i) for i in range(2,9)] and '洞口上方' in o.name):continue
    i=int(o.name[1:3]);x,X,y,Y,top,_=bounds(o)
    g=group({2:3,3:4,4:5,5:6,6:7,7:8,8:9}[i],o.name[:3]+' 门套与五金')
    m=stone if i==2 else lightoak;hor=i<5
    a,b,u,v=(x,X,y,Y) if hor else (y,Y,x,X)
    def part(n,l,r,f,k,z,t,m,bl=False):
        return box(n,*((l,r,f,k) if hor else (f,k,l,r)),z,t,m,g,.003,bl)
    for q in [a,b-.026]:
        part('门套侧板',q,q+.026,u-.026,v+.026,.005,top,m,True)
        for d in [u-.04,v+.026]:
            part('门套线',max(a-.046,q-.035),min(q+.061,b+.046),d,d+.014,.005,top+.044,m)
    part('门楣',a+.026,b-.026,u-.025,v+.025,top-.032,top,m)
    part('门楣线',a-.035,b+.035,u-.04,u-.026,top,top+.044,m)
    if i not in (3,4,5,6,8):continue
    sign=-1 if i==5 else 1
    hinge=1 if i in (3,5,6,8) else -1
    q=b-.061 if hinge==1 else a+.061
    h=(v+.052) if sign==1 else u-.052
    width=b-a-.058
    def leaf(n,l,r,s,d,z,t,m,block=False):
        f,k=sorted((h+s*sign,h+d*sign));return part(n,q+l,q+r,f,k,z,t,m,block)
    door=leaf('开启门扇',-.021,.021,0,width,.013,2.067,lightoak,True)
    origin=Vector((q,h,0) if hor else (h,q,0))
    delta=origin-door.location;door.location=origin
    for pt in door.data.vertices:pt.co-=delta
    door['轴位']='绕 Z 轴，开启示意'
    def child(o):
        o.location-=door.location;o.parent=door
    for j in range(29):
        d=.006+j*(width-.012)/29
        child(leaf('门下竖纹',-.024,.024,d,d+.013,.016,.14,panel))
    child(leaf('锁座',-.035,.035,width-.109,width-.048,.938,1.002,steel))
    for r in (-.083,.071):child(leaf('把手',r,r+.012,width-.213,width-.066,.964,.984,steel))
    for z in [.2,1,1.86]:child(leaf('铰链',-.024,.024,-.033,.016,z,z+.105,shadow))
# 厨房
g=group(3,'K16–17 · U 形柜与设备')
FL=face(g,E,3.70);FR=face(g,W,6.20);FT=face(g,B,11.45)
cabinet(FL,'左侧地柜',8.625,11.432,.565,.094,.831,5,mocha)
cabinet(FL,'左侧吊柜',8.634,10.93,.327,1.605,2.518,5,mocha)
cabinet(FT,'窗下地柜',4.281,5.62,.57,.091,.831,3,mocha)
cabinet(FR,'通高柜',8.524,10.27,.571,.08,2.52,3,mocha)
cabinet(FR,'设备柜',10.27,10.875,.57,.08,2.519,1,mocha)
cabinet(FR,'转角地柜',10.876,11.43,.57,.09,.831,1,mocha)
FL('操作台',8.611,11.44,.012,.59,.831,.867,quartz,.005)
FL('防溅板',8.612,11.432,.004,.025,.867,1.604,quartz)
FL('吊柜底灯',8.695,10.895,.274,.297,1.598,1.605,glow)
FL('油烟机底面',9.025,9.898,.028,.402,1.543,1.598,steel)
FL('灶面',9.105,9.86,.098,.526,.867,.883,black,.007)
for y in (9.29,9.677):
    disc('灶圈',3.978,y,.113,.883,.899,steel,g)
    disc('炉头',3.978,y,.083,.899,.92,black,g)
    for j in range(4):
        a=pi/2*j;beam('炉架',(3.978+.078*cos(a),y+.078*sin(a)),(3.978+.139*cos(a),y+.139*sin(a)),.012,.884,.93,black,g)
    disc('旋钮',4.178,y,.024,.883,.922,steel,g)
for z in [.435,1.068]:
    FR('嵌入式电器面板',10.28,10.866,.572,.587,z,z+.62,black)
    FR('金属细拉手',10.324,10.819,.59,.625,z+.473,z+.497,steel)
    FR('面板分缝',10.289,10.851,.587,.591,z+.523,z+.528,steel)
for a,b,d,e in [(4.29,4.638,.014,.598),(5.335,5.62,.014,.598),(4.638,5.335,.014,.105),(4.638,5.335,.498,.598),(5.62,6.18,.014,.57)]:
    FT('窗下台面',a,b,d,e,.83,.867,quartz,.002)
FT('水槽底',4.638,5.335,.105,.498,.831,.836,black)
for a,b,d,e in [(4.63,4.65,.097,.508),(5.323,5.345,.097,.508),(4.65,5.323,.097,.115),(4.65,5.323,.49,.508)]:FT('槽边',a,b,d,e,.836,.873,steel)
def tap(x,y,dx,dy,z,g,m=steel,H=.267):
    disc('龙头立管',x,y,.018,z,z+H,m,g)
    beam('横管',(x,y),(x+dx,y+dy),.027,z+H-.029,z+H,m,g,.009)
    disc('出水嘴',x+dx,y+dy,.015,z+H-.057,z+H,m,g)
    disc('调节柄',x+.04,y,.01,z,z+.1,m,g)
tap(5.003,11.376,0,-.213,.867,g,black)
for a in (8.69,10.625):switch(FL,a,1.149,.114,.026)
# 卫浴
def vanity(i,side,back,a,b,finish):
    g=group(i,'镜柜 · 一体盆');F=face(g,side,back);p=(a+b)/2
    cabinet(F,'悬空浴柜',a,b,.478,.192,.782,2,finish)
    F('台盆厚边',a,b,.018,.51,.783,.856,stone,.007)
    for u,v,d,e in [(a,p-.267,.018,.51),(p+.267,b,.018,.51),(p-.267,p+.267,.018,.122),(p-.267,p+.267,.435,.51)]:
        F('石纹台面',u,v,d,e,.856,.883,stone,.002)
    F('白瓷盆',p-.267,p+.267,.122,.435,.856,.865,white,.005)
    F('镜箱',a,b,.015,.146,1.144,2.223,panel)
    for j in range(3):
        u=a+(b-a)*j/3
        F('镜面门',u+.002,u+(b-a)/3-.002,.146,.156,1.147,2.22,mirror,.001)
    F('镜下灯',a+.018,b-.018,.113,.142,1.134,1.144,glow)
    if side==W:tap(back-.081,p,-.195,0,.883,g,H=.176);pos=(back-.208,p,1.127)
    else:tap(p,back+.081,0,.196,.883,g,H=.176);pos=(p,back+.2,1.127)
    light('镜下灯',pos,6,.45,g=g)
vanity(8,W,12.60,4.343,5.209,mocha)
vanity(10,N,6.4,8.925,9.917,lightoak)
for i,x,y,sign in [(8,10.984,6.17,-1),(9,10.645,6.435,1)]:
    g=group(i,'坐便器')
    def oval(n,dx,a,b,z,t,m,bev):
        return disc(n,x,y+sign*dx,a,z,t,m,g,b/a,bev,44)
    o=oval('座体',.29,.16,.268,-.005,.317,white,.045);o['碰撞']=True
    oval('釉面',.338,.194,.341,.204,.405,white,.059)
    oval('暗缝',.338,.183,.329,.401,.418,shadow,.007)
    oval('盖板',.338,.187,.333,.416,.457,white,.02)
    a,b=sorted((y,y+.215*sign));box('后盖',x-.185,x+.185,a,b,.294,.493,white,g,.036)
    a,b=sorted((y+.215*sign,y+.243*sign));box('装饰线',x-.184,x+.184,a,b,.415,.46,bronze,g,.007)
def shower(i,outline,pairs,x,y,k):
    g=group(i,'淋浴间与花洒')
    slab('淋浴底盘',outline,-.006,.014,limestone,g,.003)
    for a,b,handle in pairs:
        beam('挡水条',a,b,.067,.014,.057,stone,g)
        beam('顶部细框',a,b,.028,2.128,2.15,shadow,g)
        o=beam('隔水玻璃',a,b,.012,.057,2.128,glass,g);o['碰撞']=True
        for u,v in [a,b]:disc('竖框',u,v,.01,.057,2.14,bronze,g)
        if handle:
            u=.79*a[0]+.21*b[0];v=.79*a[1]+.21*b[1]
            disc('玻璃长拉手',u-.036,v-.025,.012,.449,1.45,bronze,g)
            for h in [.495,1.405]:beam('拉手座',(u,v),(u-.036,v-.025),.014,h,h+.02,bronze,g)
    disc('升降杆',x,y,.014,.96,2.045,steel,g)
    beam('花洒悬臂',(x,y),(x,y+.321*k),.024,2.023,2.05,steel,g)
    disc('顶喷',x,y+.321*k,.117,1.995,2.025,steel,g)
    disc('手持喷头',x+.076,y,.034,1.426,1.68,steel,g)
    box('混水阀',x-.103,x+.103,y-.046,y+.046,.905,.999,steel,g,.014)
    disc('地漏',x,y+.206*k,.048,.014,.016,steel,g)
shower(8,[(11.506,6.18),(11.506,5.69),(11.918,5.242),(12.58,5.242),(12.58,6.18)],
       [((11.506,6.18),(11.506,5.69),0),((11.506,5.69),(11.918,5.242),1),((11.918,5.242),(12.58,5.242),0)],12.1,6.134,-1)
shower(9,rect(11.087,11.78,6.423,8.08),[((11.087,7.297),(11.087,6.425),1),((11.102,7.297),(11.102,8.08),0)],11.463,6.487,1)
# 原有 12 室内机位大部分沿用，避让柜体和隔断，增加近景
walk=[('餐厅看客厅',(4.86,7.696,1.58),(6.72,.41,1.31),20),
      ('客厅看餐厅',(8.05,2.32,1.58),(5.675,7.71,1.28),19),
      ('玄关向内',(2.54,5.82,1.56),(6.82,4.79,1.4),18),
      ('主卧看飘窗',(9.39,3.93,1.56),(10.95,.5,1.27),18),
      ('书房看阳台',(8.185,8.772,1.56),(7.46,11.41,1.37),18),
      ('上侧阳台看折角',(11.42,12.8,1.56),(3.8,12.16,1.32),21),
      ('厨房',(4.952,8.32,1.54),(5.00,11.26,1.195),17),
      ('上侧次卧',(11.49,8.54,1.56),(10.05,11.1,1.32),17),
      ('下侧次卧',(3.17,3.91,1.56),(1.43,1.52,1.2),17),
      ('主卫',(10.515,4.685,1.55),(12.21,5.59,1.22),16),
      ('洗漱区看客卫',(8.59,7.73,1.55),(10.66,7.153,1.23),18),
      ('下侧阳台',(3.43,.43,1.55),(.5,.84,1.27),17),
      ('玄关柜',(3.13,6.015,1.48),(2.96,4.75,1.305),12),
      ('客厅看落地窗' if layout.get('openLounge') else '客厅看窗前隔断',(5.276,5.016,1.55),(6.011,1.065,1.314),18),
      ('餐边柜与厨房',(5.82,5.422,1.54),(4.794,8.279,1.385),18),
      ('下侧次卧衣柜',(2.805,1.894,1.53),(1.17,4.798,1.333),18),
      ('主卧入口看主卫',(9.361,4.88,1.54),(12.49,4.972,1.28),18),
      ('主卧背景墙',(9.292,1.987,1.56),(12.54,2.076,1.36),19)]
if layout.get('lobby'):walk.extend(layout['lobby']['views'])
def bind(sc,o,i,name):
    sc.timeline_markers.new(name,frame=i).camera=o;sc.frame_end=i
    if i==1:sc.camera=o
for j,o in enumerate(sorted(linked('04_CAMERAS  /  全屋').objects,key=lambda o:o.name),1):
    bird.objects.link(o);bind(S,o,j,['揭顶全屋','反向鸟瞰','正俯视'][j-1])
for j,(n,p,q,lens) in enumerate(walk,1):
    cam=D.cameras.new(n);cam.lens=lens;cam.clip_start=.02;cam.display_size=.12
    o=D.objects.new('CAM_IN_%02d  '%j+n,cam);cams.objects.link(o)
    o.location=p;o.rotation_euler=(Vector(q)-Vector(p)).to_track_quat('-Z','Y').to_euler()
    bind(I,o,j,n)
for sc in (S,I):
    bpy.context.window.scene=sc;sc.frame_start=1;sc.frame_set(1)
bpy.context.window.scene=S
for screen in D.screens:
    for area in screen.areas:
        if area.type!='VIEW_3D':continue
        a=area.spaces.active;a.overlay.show_overlays=False;a.shading.color_type='MATERIAL';a.shading.show_cavity=True
        a.shading.cavity_type='BOTH';a.clip_start=.015;a.camera=S.camera;a.use_local_camera=False
        a.region_3d.view_perspective='CAMERA';a.region_3d.view_camera_zoom=-3
        a.region_3d.view_location=(6.425,6.6,.95);a.region_3d.view_distance=12.5
bpy.context.preferences.filepaths.save_version=0
D.libraries[0].filepath='//shell.blend' if revised else '//../../architecture/shell.blend'
bpy.ops.wm.save_as_mainfile(filepath=str(OUT),relative_remap=False)
print(len(I.objects),'个室内对象，关联',[(l.filepath,l.is_missing) for l in D.libraries])
