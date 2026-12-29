"""本地整屋方案。输入为 01，唯一输出为同目录下的独立副本。"""
from math import *
from pathlib import Path
import bpy, json, random, sys
from mathutils import Euler, Vector
here=Path(__file__).resolve().parent
sys.path.insert(0,str(here))
dst=here/'main.blend'
assert Path(bpy.data.filepath).resolve()==here.parent/'01-quiet-luxury'/'main.blend'
if dst.exists() and '--rebuild' not in sys.argv:raise FileExistsError(dst)
D=bpy.data
bird,sc=sorted(D.scenes,key=lambda s:s.name)
bpy.context.window.scene=sc
bird.name='01  静奢auto · 全屋揭顶'
sc.name='02  静奢auto · 室内'
for s in (bird,sc):
    s['依据']='02 静奢auto | 沿用交付样板与 01 书房，家具、照明与软装为方案估算'
    s.render.filepath='//../../../renders/previews/02-quiet-luxury-auto/'+s.name[:2]+'-'
def folder(n,*parents):
    g=D.collections.new(n)
    for p in parents:p.children.link(g)
    return g
scheme=folder('02_INTERIOR / 02 静奢auto',bird.collection,sc.collection)
lights=folder('03_LIGHTING / 02 静奢auto',sc.collection)
# 在副本中拆除样板可选隔断和两圈吊顶中间的横档；不更改外窗、栏杆和结构。
def strip_group(prefix,expected):
    (old,)=[c for c in D.collections if c.name.startswith(prefix)]
    assert not old.library and len(old.objects)==expected
    for o in list(old.objects):
        assert o.type=='MESH' and not o.library
        D.objects.remove(o,do_unlink=True)
    D.collections.remove(old)
strip_group('K08 · 可选浅框玻璃隔断',32)
strip_group('临窗区 · 弧角灯槽',13)
# 原长边跨过推门位置，将窗侧圆角、灯槽和筒灯整体移至窗前。横截面不变。
cove=D.collections['客餐厅 · 弧角灯槽']
for o in cove.objects:
    if o.data.users>1:o.data=o.data.copy()
    if o.name.startswith('小筒灯'):
        if o.location.y<5:o.location.y-=1.848
    else:
        assert o.name.startswith('客餐厅 ')
        for v in o.data.vertices:
            v.co.y+=(-.924 if (o.matrix_world@v.co).y<5 else .924)
        o.location.y-=.924;o.data.update()
D.objects['客餐厅 柔光'].location.y=4.2505
D.objects['临窗区 柔光'].data.energy=29
sc['客厅']='已移除 K08 整组，窗前与起居区共用一圈弧角灯槽，外窗与护栏保持原样。'
limits=[]
rng=random.Random(422)
def mat(n,rgb,rough=.42,metal=0,style='plain',glow=0):
    m=D.materials.new('静奢auto / '+n)
    if m.node_tree is None:
        m.use_nodes = True
    rgb=tuple(((v/255+.055)/1.055)**2.4 for v in bytes.fromhex(rgb))
    m.diffuse_color=(*rgb,1);m['style']=style
    nt=m.node_tree; p=nt.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value=(*rgb,1)
    p.inputs['Roughness'].default_value=rough;p.inputs['Metallic'].default_value=metal
    if glow:
        p.inputs['Emission Color'].default_value=(*rgb,1);p.inputs['Emission Strength'].default_value=glow
    if style in ('wood','linen','stone','art','wool','grain'):
        def node(kind,x,y):
            q=nt.nodes.new('ShaderNode'+kind);q.location=(x,y);return q
        coord=node('TexCoord',-1280,0)
        v=node('VectorMath',-1030,0);v.operation='MULTIPLY'
        v.inputs[1].default_value={'wood':(12,28,1.35),'linen':(243,230,260),'stone':(2.1,2.9,4.8),'art':(24,42,9),'wool':(135,135,144),'grain':(2.2,26,23)}[style]
        nt.links.new(coord.outputs['Object'],v.inputs[0])
        noise=node('TexNoise',-805,0)
        for key,val in [('Scale',1.5),('Roughness',.61),('Detail',5),('Distortion',.7 if style=='stone' else .14)]:noise.inputs[key].default_value=val
        nt.links.new(v.outputs[0],noise.inputs['Vector'])
        r=node('ValToRGB',-530,42); ramp=r.color_ramp
        k={'wood':.43,'linen':.15,'stone':.32,'art':.48,'wool':.28,'grain':.37}[style]
        for e,a,u in zip(ramp.elements,[1-k,1+k],[.31,.69]):
            e.position=u;e.color=(*[v*a for v in rgb],1)
        if style in ['stone','wood','art','grain']:
            for pos,a in [(.401,1-k*.49),(.414,1-k*1.58),(.424,1-k*.53),(.517,1+k*.4),(.524,1+k*1.31),(.53,1+k*.16)]:
                ramp.elements.new(pos).color=(*[v*a for v in rgb],1)
        nt.links.new(noise.outputs['Fac'],r.inputs[0]);nt.links.new(r.outputs[0],p.inputs['Base Color'])
        b=node('Bump',-255,-225);b.inputs['Strength'].default_value=.28;b.inputs['Distance'].default_value=.0015 if style in ('wool','art') else .00042
        nt.links.new(noise.outputs['Fac'],b.inputs['Height']);nt.links.new(b.outputs[0],p.inputs['Normal'])
        if style in ('wool','linen'):p.inputs['Sheen Weight'].default_value=.14
    return m

def mesh(g,n,v,f,m,b=0,c=None,smooth=False):
    d=D.meshes.new(n); o=D.objects.new(n,d);g.objects.link(o)
    c=Vector(c) if c is not None else sum((Vector(p) for p in v),Vector())/len(v)
    o.location=c;d.from_pydata([Vector(p)-c for p in v],[],f);d.update();d.materials.append(m)
    if smooth:
        for p in d.polygons:p.use_smooth=True
    if b:
        md=o.modifiers.new('圆润收口','BEVEL');md.width=b;md.segments=3;md.harden_normals=True
    return o
def slab(g,n,path,z,Z,m,b=0,c=None):
    k=len(path)
    return mesh(g,n,[(x,y,h) for h in [z,Z] for x,y in path],[tuple(reversed(range(k))),tuple(range(k,2*k))]+[(i,(i+1)%k,k+(i+1)%k,k+i) for i in range(k)],m,b,c)
def box(g,n,x,X,y,Y,z,Z,m,b=.001,c=None):
    assert min(X-x,Y-y,Z-z)>0,n
    return slab(g,n,[(x,y),(X,y),(X,Y),(x,Y)],z,Z,m,b,c)
def lathe(g,n,x,y,profile,m,N=48):
    v=[(x+r*cos(2*pi*i/N),y+r*sin(2*pi*i/N),z) for r,z in profile for i in range(N)]
    f=[(a*N+i,a*N+(i+1)%N,(a+1)*N+(i+1)%N,(a+1)*N+i) for a in range(len(profile)-1) for i in range(N)]
    o=mesh(g,n,v,f+[tuple(reversed(range(N))),tuple(range(len(v)-N,len(v)))],m,smooth=True)
    for p in list(o.data.polygons)[-2:]:p.use_smooth=False
    for e in o.data.edges:
        if all(j<N for j in e.vertices) or all(j>=len(v)-N for j in e.vertices):e.use_edge_sharp=True
    return o
def disc(g,n,x,y,r,z,t,m,N=40):return lathe(g,n,x,y,[(r,z),(r,t)],m,N)
def parent(g,n,pos,items,angle=0):
    o=D.objects.new(n,None);o.empty_display_size=.065;g.objects.link(o);o.location=pos
    for child in items:child.parent=o;child.location-=Vector(pos)
    o.rotation_euler.z=angle
    return o
def area(n,pos,aim,power,w,h,col=(1,.63,.32)):
    d=D.lights.new(n,'AREA');d.energy=power;d.shape='RECTANGLE';d.size=w;d.size_y=h;d.color=col
    o=D.objects.new(n,d);lights.objects.link(o);o.location=pos
    o.rotation_euler=(Vector(aim)-Vector(pos)).to_track_quat('-Z','Y').to_euler();o.visible_glossy=False
    return o

nut=mat('暖胡桃','62412d',.38,0,'wood')
elm=mat('榆木','b68a63',.45,0,'grain')
oak=mat('橡木','c5a27b',.43,0,'wood')
iron=mat('磨砂石墨','333033',.32,.56)
brass=mat('手工铜','b8986a',.29,.72)
gold=mat('浅铜','d4af70',.25,.78)
stone=mat('石灰华','dbc7aa',.36,0,'stone')
clay=mat('陶土','99603f',.56,0,'stone')
ink=mat('黑釉','373333',.21)
milk=mat('暖瓷','f4e7ce',.29)
ecru=mat('棉','ebdfca',.79,0,'linen')
flax=mat('窗帘','97816d',.78,0,'linen')
camel=mat('毛圈','b8825f',.79,0,'wool')
mint=mat('青瓷','8e9e8e',.51,0,'linen')
leaf=[mat('叶片'+str(i),c,.41) for i,c in enumerate(['475324','718343','94a250'])]
mirror=mat('银镜','faf3ef',.053,.99)
def rod(g,n,a,b,r,m,N=12):
    v=Vector(b)-Vector(a);o=disc(g,n,*a[:2],r,a[2],a[2]+v.length,m,N)
    o.location=(Vector(a)+Vector(b))*.5
    o.rotation_euler=v.to_track_quat('Z','Y').to_euler()
    return o
def plate(g,x,y,z,r,m):
    lathe(g,'浅盘',x,y,[(.61*r,z),(.75*r,z+.003),(r,z+.021),(r,z+.025),(.96*r,z+.025),(.72*r,z+.008)],m,28)
def cup(g,x,y,z,m):
    lathe(g,'口杯',x,y,[(.029,z),(.037,z+.008),(.041,z+.083),(.037,z+.085),(.033,z+.014)],m,24)
    for i in range(9):
        p=lambda a:(x+.036+.024*sin(pi*a/9),y,z+.045+.025*cos(pi*a/9))
        rod(g,'耳把',p(i),p(i+1),.0045,m,7)
def pot(g,x,y,z,r,m,h=1):
    lathe(g,'手作瓶',x,y,[(r*a,z+r*k*h) for a,k in [(.58,0),(.87,.12),(1,.67),(.98,1.02),(.84,1.24),(.51,1.47),(.4,1.59),(.4,1.85),(.34,1.86),(.32,1.36)]],m,28)
def sprig(g,x,y,z,l,count=5,small=False):
    for j in range(count):
        a=j*2.4+rng.random()
        u=Vector((cos(a),sin(a),0));v=Vector((-sin(a),cos(a),0));w=Vector((0,0,1))
        start=Vector((x,y,z));p=start
        q=l*rng.uniform(.54,1.14)
        for i in range(1,6):
            t=i/5
            tip=start+q*(u*(.12*t+.37*t*t)+w*(t-.26*t*t))
            rod(g,'枝',p,tip,.0015 if small else .0035,leaf[0],6);p=tip
            if i<2:continue
            direction=u*.41+v*((-1)**i)*.86+w*(.75-t*.54)
            long=l*(.175 if small else .34)*(1.2-t*.48)
            coords=[]
            for k in range(6):
                h=k/5
                c=tip+long*(direction*h+w*(.16*sin(h*pi)-.085*h))
                width=(sin(h*pi)**.75+.009)*long*.24
                coords.extend([c-u*width,c+w*width*.43,c+u*width])
            mesh(g,'纤叶',coords,[(i,i+1,i+4,i+3) for i in range(15) if i%3<2],rng.choice(leaf),smooth=True)
def tray(g,x,y,z,a,b,m):
    box(g,'托盘',x-a,x+a,y-b,y+b,z,z+.012,m,.005)
    for d in [-1,1]:
        box(g,'短沿',x-a,x+a,y+d*b-.003,y+d*b+.003,z,z+.028,m)
        box(g,'长沿',x+d*a-.003,x+d*a+.003,y-b,y+b,z,z+.028,m)
# 玄关
g=folder('R01 · 归家',scheme)
for x,r,m in [(2.186,.247,brass),(2.198,.236,mirror)]:
    path=[(r*cos(i*pi/24),r*sin(i*pi/24)+.582) for i in range(25)]+[(r*cos(i*pi/24),r*sin(i*pi/24)-.582) for i in range(24,49)]
    o=slab(g,'拱镜' if m==mirror else '镜框',path,-.009,.009,m,.002,(0,0,0));o.rotation_euler=(pi/2,0,pi/2);o.location=(x,5.63,1.286)
for z in [1.37,1.61]:
    rod(g,'挂钩',(2.173,5.229,z),(2.223,5.229,z+.02),.008,brass)
    rod(g,'挂钩端部',(2.22,5.229,z+.02),(2.23,5.229,z+.024),.019,nut)
box(g,'玄关织毯',2.39,3.32,5.29,5.925,.0043,.011,flax,.003)
for i in [0,1,2,3]:
    x=2.425+.018*i
    for a in [x,5.71-x]:box(g,'织带',a-.005,a+.005,5.298,5.917,.011,.0116,ecru,0)
plate(g,3.416,4.934,.846,.118,brass)
for i in range(2):
    a=box(g,'钥匙',3.37,3.451,4.925,4.94,.854+.006*i,.86+.006*i,iron);a.rotation_euler.z=i-.52
pot(g,3.413,4.925,1.319,.079,ink,1.23)
sprig(g,3.413,4.925,1.49,.265,3,True)
# 客厅窗端与餐边
g=folder('R02 · 窗前与茶水',scheme)
def curtain(x,X,y,h,d,m):
    v=[];N=h*10
    for i in range(N+1):
        for j in range(8):
            t=i/N;f=j/7
            a=t*h*2*pi+.28*cos(t*27+f*3)
            v.append((x+(X-x)*t+.007*cos(a+f*2),y+d*(sin(a)+.11*cos(2*a))*(1-.16*f),.027+f*2.503+.006*sin(2*a)*(1-f)))
    mesh(g,'落地帘',v,[(i,i+8,i+9,i+1) for i in range(8*N) if i%8!=7],m,smooth=True)
for x,X in [(4.39,4.966),(8.162,8.68)]:
    curtain(x+.04 if x>5 else x,X if x>5 else X-.04,.385,8,.054,flax)
    curtain(x-.24 if x>5 else x,X if x>5 else X+.24,.266,11,.036,ecru)
    limits.append(('客厅侧帘'+str(x),x-.25 if x>5 else x-.01,X+.25 if x<5 else X+.01,.221,.453))
tray(g,4.094,6.835,.866,.155,.301,nut)
for i in range(3):
    y=6.65+.178*i;plate(g,4.13,y,.878,.08,stone);cup(g,4.13,y,.886,milk)
pot(g,4.028,7.98,.866,.122,clay)
sprig(g,4.028,7.98,1.075,.308,5,True)
for j in range(4):plate(g,4.064,7.52,1.406+j*.016,.144,milk)
for i in range(2):pot(g,4.043,6.758+.253*i,1.926,.104-.028*i,[ink,stone][i],1.61)
# 窗边单株退到左帘外侧，起居中心直达窗前。
x,y=4.917,1.004
lathe(g,'窗边 · 暖陶',x,y,[(.151,.004),(.196,.022),(.212,.19),(.203,.312),(.182,.373),(.166,.376),(.161,.317)],clay,36)
disc(g,'陶盆土面',x,y,.171,.312,.33,nut,28)
for i in range(3):
    a=i*2.094
    u=x+.17*cos(a);v=y+.17*sin(a);h=.838+.131*sin(a)
    rod(g,'枝干',(x+.063*cos(a),y+.063*sin(a),.316),(u,v,h),.009,nut)
    sprig(g,u,v,h,.596+.081*i,6)
limits.append(('临窗陶盆',4.697,5.137,.784,1.224))
# 厨房
g=folder('R03 · 备餐',scheme)
for i,(y,Y,z,Z) in enumerate([(8.66,9.102,.144,1.984),(9.109,9.55,.144,1.984)]):
    for bottom,top in [(z,.754),(.762,Z)]:
        box(g,'冷藏区分缝',5.608,5.629,y,Y,bottom,top,iron,.005)
        yy=Y-.04 if not i else y+.04
        box(g,'暗拉手',5.587,5.612,yy-.007,yy+.007,bottom+.061,min(bottom+.48,top-.04),brass,.005)
for i,(r,h) in enumerate([(.067,.203),(.061,.157),(.059,.19)]):
    y=10.24+.155*i
    lathe(g,'储物罐',3.842,y,[(r*.87,.87),(r,.886),(r,.87+h),(r*.9,.88+h)],milk,24)
    disc(g,'木盖',3.842,y,r*.94,.88+h,.894+h,nut,24)
box(g,'案板',3.946,4.229,10.152,10.608,.867,.892,oak,.01)
box(g,'案板手柄',4.048,4.133,10.596,10.718,.871,.89,oak,.009)
plate(g,4.075,10.384,.893,.114,stone)
lathe(g,'炖锅',3.978,9.677,[(.098,.93),(.124,.958),(.126,1.057),(.13,1.065),(.125,1.078),(.06,1.094),(.022,1.096)],clay,36)
disc(g,'提钮',3.978,9.677,.024,1.096,1.128,brass)
for d in [-1,1]:box(g,'锅耳',3.943,4.013,9.677+d*.142-.026,9.677+d*.142+.026,1.028,1.046,clay,.008)

# 五金、织物与洗护
def pump(g,x,y,z,m):
    lathe(g,'按压瓶',x,y,[(.027,z),(.033,z+.005),(.033,z+.112),(.03,z+.12),(.015,z+.13),(.015,z+.136)],m,24)
    disc(g,'泵头',x,y,.014,z+.136,z+.156,brass,16)
    box(g,'出液口',x-.043,x+.009,y-.006,y+.006,z+.156,z+.164,brass,.002)
def towel(g,x,y,z,w,h,rot,m):
    objs=[]
    for i in [-1,1]:
        a=x+i*(w/2+.048);objs.append(rod(g,'毛巾架脚',(a,y,z),(a,y+.085,z),.009,brass))
    objs.append(rod(g,'横杆',(x-w/2-.065,y+.085,z),(x+w/2+.065,y+.085,z),.011,brass))
    v=[];f=[];path=[(.069,-h*.73),(.069,0),(.072,.012),(.085,.017),(.098,.012),(.102,0),(.102,-h*.53),(.102,-h+.05),(.102,-h+.033),(.102,-h)]
    for i in range(33):
        t=i/32
        for j,(a,b) in enumerate(path):
            v.append((x+w*(t-.5),y+a+.011*sin(8*pi*t)*(.35-2*b),z+b+.006*sin(6*pi*t)*b))
            if i and j:
                k=len(v)-1;f.append((k-11,k-10,k,k-1))
    o=mesh(g,'手巾',v,f,m,smooth=True);o.data.materials.append(ecru)
    for p in o.data.polygons:
        if p.index%9==7:p.material_index=1
    objs.append(o);parent(g,'毛巾架',(x,y,z),objs,rot)
g=folder('R08 · 主卫',scheme)
tray(g,12.291,4.431,.883,.127,.059,stone)
pump(g,12.235,4.428,.895,ink);pump(g,12.342,4.428,.895,milk)
towel(g,11.61,4.312,1.242,.41,.535,0,camel)
box(g,'棉垫',11.358,12.012,4.527,5.04,-.0055,.003,flax,.004)
limits.append(('主卫挂巾',11.33,11.89,4.312,4.439))
g=folder('R09 · 客卫',scheme)
box(g,'壁挂皂架',11.658,11.794,6.77,7.096,1.181,1.206,brass,.005)
for i,m in enumerate([ink,milk,clay]):pump(g,11.718,6.844+i*.095,1.206,m)
rod(g,'纸架',(10.055,6.929,.662),(10.153,6.929,.662),.012,brass)
rod(g,'纸卷轴',(10.153,6.929,.662),(10.153,6.745,.662),.012,brass)
rod(g,'卷纸',(10.153,6.905,.662),(10.153,6.789,.662),.059,milk,24)
box(g,'垂纸',10.209,10.212,6.789,6.905,.559,.666,milk)
g=folder('R10 · 客用干区',scheme)
tray(g,9.782,6.661,.883,.066,.132,stone)
pump(g,9.78,6.718,.895,milk);cup(g,9.78,6.604,.895,mint)
towel(g,9.937,6.912,1.353,.245,.348,pi/2,mint)
limits.append(('干区手巾',9.817,9.937,6.724,7.1))
# 家务阳台
g=folder('R11 · 家务',scheme)
for x in (.198,.514):
    for y in (.385,1.108):disc(g,'防潮脚',x,y,.024,-.006,.076,iron,12)
box(g,'家务柜',.13,.559,.335,1.17,.076,.796,elm,.009)
for y in (.55,.962):
    box(g,'柜门',.559,.582,y-.204,y+.204,.08,.786,ecru,.005)
    box(g,'拉手',.582,.609,y-.067,y+.067,.708,.72,nut,.004)
box(g,'家务板',.126,.6,.32,1.186,.795,.825,stone,.007)
for j in range(3):box(g,'浴巾',.201,.49,.433,.887,.825+.056*j,.881+.056*j,[ecru,flax,mint][j],.026)
limits.append(('干式收纳',.126,.61,.32,1.186))
x,y=.975,.61
lathe(g,'编篮',x,y,[(.162,-.006),(.216,.436),(.216,.45),(.195,.45),(.158,.032)],oak,40)
for i in range(32):
    a=pi*i/16
    rod(g,'编篮竖条',(x+.16*cos(a),y+.16*sin(a),.003),(x+.216*cos(a),y+.216*sin(a),.441),.0037,elm,6)
for i in range(16):
    z=i*.027+.013;r=.162+.125*z;disc(g,'编篮环纹',x,y,r+.002,z,z+.004,nut,32) if i<12 else None
lathe(g,'布衬',x,y,[(.187,.349),(.223,.365),(.223,.45),(.211,.467),(.189,.465),(.18,.402),(.166,.352)],ecru,32)
limits.append(('布篮',.752,1.198,.387,.833))
rod(g,'可拆杆',(.166,.854,2.112),(1.537,.854,2.112),.012,brass)
for a in [.225,1.478]:rod(g,'悬索',(a,.854,2.112),(a,.854,2.54),.004,iron)
for j in range(3):
    a=.85+.185*j
    for b,c in [((.85,2.111),(.85,2.016)),((.85,2.016),(.643,1.924)),((.85,2.016),(1.057,1.924)),((.643,1.924),(1.057,1.924))]:
        rod(g,'木衣撑',(a,*b),(a,*c),.009,oak)
# 上侧休憩
g=folder('R12 · 清晨',scheme)
for i,(x,y,r,h) in enumerate([(4.326,12.19,.202,.799),(4.755,12.113,.154,.457),(5.133,12.128,.181,.628)]):
    z=-.009
    lathe(g,'移动陶盆',x,y,[(.69*r,z),(.94*r,r*1.5),(r,r*1.54),(r,r*1.7),(.845*r,r*1.7),(.82*r,r*1.34)],[stone,clay,ink][i],32)
    disc(g,'土面',x,y,.85*r,r*1.37,r*1.465,nut,24)
    sprig(g,x,y,r*1.412,h,7)
    limits.append(('绿植'+str(i),x-r,x+r,y-r,y+r))

def hanging_chair(balcony,x,y):
    # 椅篮局部正面朝 -Y，绕吊环转向书房出口。顶板与五金仅作示意。
    chair=folder('R12 · 藤编吊椅',balcony)
    cane=mat('蜜色藤','b37a48',.51,0,'wood')
    reed=mat('浅藤','d5ac78',.58,0,'grain')
    sage=mat('鼠尾草绿','73836a',.83,0,'linen')
    def strands(name,paths,r,m,closed=False):
        curve=D.curves.new(name,'CURVE')
        curve.dimensions='3D';curve.bevel_depth=r
        curve.bevel_resolution=2 if r>.012 else 1
        curve.use_fill_caps=not closed
        for path in paths:
            line=curve.splines.new('POLY')
            line.points.add(len(path)-1)
            for p,co in zip(line.points,path):p.co=(*co,1)
            line.use_cyclic_u=closed
        curve.materials.append(m)
        chair.objects.link(D.objects.new(name,curve))

    # t 从座框到收口，u 从左侧开口绕过椅背到右侧开口。
    def shell(t,u,offset=0):
        a=t*pi/2
        s=sin(a);scale=cos(a)+.05*s**8
        turn=u*(pi-1.7*s*(1.78-.78*s))
        w=.361*(1+.56*s)*scale
        d=.322*(1+.46*s)*scale
        return ((w+offset)*sin(turn),(d+offset)*cos(turn),.34+1.28*s*s)
    for u,r,m in [(1,.019,cane),(.953,.008,reed)]:
        strands('双藤包边',[[shell(i/48,side*u) for i in range(49)] for side in (-1,1)],r,m)
    wraps=[]
    for side in (-1,1):
        for t in (.14,.35,.63,.86):
            p=Vector(shell(t,side))
            tangent=Vector(shell(t+.001,side))-Vector(shell(t-.001,side))
            frame=tangent.to_track_quat('Z','Y')
            for j in range(-2,3):
                wraps.append([p+frame@Vector((.019*cos(a),.019*sin(a),j*.006))
                              for a in [i*tau/14 for i in range(14)]])
    strands('藤框绑扎',wraps,.003,reed,True)
    strands('靠背弯骨',[[shell(i/36,j/5,-.012) for i in range(37)] for j in range(-4,5)],.009,cane)
    # 两组斜藤在交点交替起伏，边缘收在粗藤框内。
    for sign,m in [(-1,cane),(1,reed)]:
        paths=[]
        for start in range(-40,41,2):
            path=[shell(j/24,(start+sign*j)/16,sign*(-1)**j*.0045)
                  for j in range(25) if abs(start+sign*j)<=16]
            if len(path)>1:paths.append(path)
        strands('菱格编藤',paths,.0048,m)
    rings=[(.242,.251),(.273,.261),(.304,.274),(.33,.292),(.349,.314),(.361,.34)]
    strands('座底藤圈',[[(r*cos(i*tau/48),r*.892*sin(i*tau/48),z) for i in range(48)]
                        for r,z in rings],.013,cane,True)
    profile=[(-r,z) for r,z in reversed(rings)]+rings
    strands('座底托条',[[(r*cos(a),r*.892*sin(a),z) for r,z in profile]
                        for a in [i*pi/12 for i in range(12)]],.0095,nut)

    def cushion(name,pos,radii,tilt,twist,m,edge,bend=0):
        # 靠垫两翼向前包覆，顶部内收，滚边沿同一轮廓走线。
        rotation=Euler((radians(tilt),0,radians(twist))).to_matrix()
        def power(v,e):return copysign(abs(v)**e,v)
        def point(a,b):
            e=.8 if tilt else 1
            u=power(cos(a)*cos(b),e)
            v=power(sin(a)*cos(b),e)
            w=power(sin(b),.62)
            if tilt:
                v*=1-.21*exp(-7*(u*u+w*w))
                w*=.93+.07*u*u
            p=Vector(pos)+rotation@Vector((u*radii[0],v*radii[1],w*radii[2]))
            p.y-=bend*(u*u+.22*max(w,0)**2)
            return p
        n=40
        verts=[point(i*tau/n,(j/16-.5)*pi) for j in range(1,16) for i in range(n)]
        faces=[(j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i) for j in range(14) for i in range(n)]
        faces.extend([tuple(reversed(range(n))),tuple(range(14*n,15*n))])
        mesh(chair,name,verts,faces,m,smooth=True)
        if tilt:
            seam=[point(a,side*(i/32-.5)*pi) for a,side in [(0,1),(pi,-1)] for i in range(32)]
        else:
            seam=[point(i*tau/64,0) for i in range(64)]
        strands(name+'滚边',[seam],.0035,edge,True)
    cushion('燕麦坐垫',(0,0,.364),(.345,.302,.105),0,0,ecru,flax)
    cushion('弧背软垫',(0,.174,.74),(.31,.098,.324),-10,0,ecru,flax,.14)
    cushion('雾绿腰枕',(.036,-.056,.577),(.217,.086,.142),-15,6,sage,mint)

    # 束口、绳套与顶板下的吊环从下往上相接。
    lathe(chair,'吊篮束口',0,0,[(.041,1.595),(.043,1.61),(.027,1.648),(.024,1.66)],brass,28)
    for h in (1.68,2.719):
        strands('黄铜吊环',[[(.031*cos(i*tau/28),0,h+.041*sin(i*tau/28)) for i in range(28)]],.008,brass,True)
    for h,side in [(1.736,1),(2.663,-1)]:
        strands('吊绳绳眼',[[(0,.025*cos(i*tau/24),h+.032*sin(i*tau/24)) for i in range(24)]],.009,reed,True)
        disc(chair,'束绳皮套',0,0,.021,min(h+side*.022,h+side*.09),max(h+side*.022,h+side*.09),nut,20)
        for k in (.027,.083):disc(chair,'细铜箍',0,0,.022,h+side*k-.003,h+side*k+.003,brass,20)
    strands('三股吊绳',[[(.007*cos(a+i*pi/5),.007*sin(a+i*pi/5),1.81+i*.0078) for i in range(101)]
                         for a in (0,tau/3,2*tau/3)],.0085,reed)
    pivot=parent(chair,'R12 · 藤编吊椅',(0,0,2.719),list(chair.objects),radians(122))
    pivot.location=(x,y,2.719)
    lathe(balcony,'吊椅顶盖',x,y,[(.021,2.748),(.026,2.765),(.072,2.784),(.072,2.8)],brass,32)
    limits.append(('藤编吊椅',x-.40,x+.40,y-.425,y+.425))

hanging_chair(g,5.975,12.12)
for x in (9.472,10.497):
    for y in (11.813,12.184):box(g,'凳脚',x-.039,x+.039,y-.028,y+.028,-.009,.381,nut,.005)
    box(g,'凳横撑',x-.046,x+.046,11.77,12.224,.327,.385,nut,.006)
for i in range(6):
    y=11.762+i*.083
    box(g,'户外排木',9.315,10.698,y-.037,y+.037,.385,.423,elm,.007)
box(g,'素坐垫',9.408,10.17,11.757,12.187,.423,.479,ecru,.028)
box(g,'晨读画册',10.293,10.564,11.824,12.104,.423,.449,nut,.005).rotation_euler.z=.131
limits.append(('短凳',9.314,10.699,11.725,12.214))
lathe(g,'小几',11.064,12.061,[(.163,-.009),(.172,.018),(.11,.085),(.064,.351),(.185,.464),(.222,.467),(.224,.498),(.22,.507)],stone,40)
plate(g,11.053,12.07,.507,.09,clay);cup(g,11.052,12.07,.515,milk)
limits.append(('清晨边几',10.84,11.288,11.837,12.285))
# 照明
area('窗前',(6.36,.532,1.498),(6.225,4.3,.91),214,3.49,1.85,(1,.93,.83))
area('餐灯下照',(6.545,6.75,1.59),(6.545,6.75,.71),19,.81,.3,(1,.667,.38))
area('主卧日光',(10.86,.821,1.61),(11.6,2.857,.915),108,2.61,1.759,(1,.912,.79))
area('上卧日光',(10.35,11.151,1.77),(10.685,9.085,.976),79,1.98,1.422,(1,.938,.865))
area('下卧日光',(1.97,1.698,1.483),(1.548,3.484,.92),104,2.01,1.975,(1,.935,.855))
for y in (1.01,3.055):area('床头下照',(12.359,y,1.035),(12.209,y,.442),3,.157,.157,(1,.617,.303))
for n,p in [('客餐厅 柔光',98),('下侧次卧 柔光',42),('主卧 柔光',46),('上侧次卧 柔光',48)]:D.objects[n].data.energy=p

area('工位柔光',(1.414,.294,1.957),(.415,.775,.835),42,1.64,.963,(1,.936,.835))
area('露台晨光',(8.058,13.552,2.16),(8.521,11.732,.524),290,5.31,1.273,(1,.889,.751))
# 日光从窗侧掠过，使用轻微扩散。仅作为室内氛围预设。
area('窗前斜光',(6.248,.677,2.32),(7.758,3.26,.371),132,.533,.478,(1,.788,.51)).data.spread=1.396
area('主卧斜光',(10.51,.88,2.379),(11.782,2.279,.609),64,.467,.396,(1,.857,.646)).data.spread=1.542
area('小卧斜光',(1.627,1.726,2.233),(.948,3.393,.296),48,.453,.372,(1,.878,.697)).data.spread=1.56
nt=sc.world.node_tree;bg=nt.nodes['Background']
light=nt.nodes.new('ShaderNodeLightPath');light.location=(-804,-201)
math=nt.nodes.new('ShaderNodeMath');math.operation='MULTIPLY_ADD';math.inputs[1].default_value=3.62;math.inputs[2].default_value=.99;math.location=(-523,-150)
nt.links.new(light.outputs['Is Camera Ray'],math.inputs[0]);nt.links.new(math.outputs[0],bg.inputs[1])
sc.view_settings.look='AgX - Medium High Contrast'
area('阅读灯下照',(7.69,.876,1.308),(7.489,1.889,.514),9,.28,.24,(1,.681,.4))
area('阅读灯上照',(7.69,.876,1.698),(7.733,1.531,2.54),5.8,.224,.21,(1,.678,.39))
for z in [.755,1.25,1.811,2.384]:
    area('窗边书格',(8.474,.914,z),(8.737,.914,z-.236),1.75,.321,.081,(1,.68,.369))
# 室内取景。保留机位编号、作为参考的书房远景和入门近景。
def camera(i,title,v,t,l):
    marker=next(m for m in sc.timeline_markers if m.frame==i);marker.name=title
    o=marker.camera;o.data.lens=l;o.data.clip_start=.018
    o.location=v;o.rotation_euler=(Vector(t)-Vector(v)).to_track_quat('-Z','Y').to_euler()
    o.name='CAM_IN_%02d  '%i+title
    return o
cam=camera(1,'客厅 · 日常观影',(5.628,5.597,1.356),(6.422,2.183,1.012),15.16)
camera(2,'餐厅 · 灯下用餐',(5.368,4.311,1.39),(6.099,6.823,1.046),17)
camera(4,'主卧 · 飘窗与床侧',(9.291,3.49,1.339),(11.397,1.894,.911),17.22)
camera(6,'上侧阳台 · 吊椅',(8.71,12.986,1.26),(5.952,12.594,.97),16)
camera(7,'厨房 · 备餐',(4.952,8.32,1.452),(4.968,10.92,1.169),15)
camera(8,'上侧次卧 · 留白',(10.087,8.585,1.364),(10.77,10.588,1.093),15.8)
camera(9,'下侧次卧 · 低床与游戏',(3.255,3.745,1.427),(1.291,2.559,.762),16.66)
camera(10,'主卫 · 盥洗',(10.408,4.827,1.369),(11.916,5.371,1.094),14.2)
camera(11,'洗漱区看客卫',(8.435,7.824,1.376),(9.643,6.906,1.184),14.5)
camera(12,'下侧阳台 · 家务',(3.316,.523,1.418),(.765,.773,1.078),19)
camera(13,'玄关 · 归家',(3.451,5.937,1.448),(2.832,5.103,1.251),12.5)
camera(14,'客厅 · 临窗躺读',(4.866,3.895,1.275),(7.726,2.61,.994),18.56)
camera(15,'餐边柜与厨房',(5.625,5.304,1.463),(4.49,7.638,1.294),18)
camera(16,'下侧次卧衣柜',(2.958,1.811,1.251),(1.105,3.96,.97),16.12)
camera(18,'主卧 · 床头与阅读',(9.255,1.981,1.231),(12.5,2.098,.896),17.766)
sc.frame_set(1);sc.camera=cam
sc.view_settings.exposure=-.73
sc.render.resolution_x=1620;sc.render.resolution_y=1080
if '--partial' not in sys.argv:
    import living, bedrooms
    for module in [living,bedrooms]:limits.extend(module.build(scheme))
    sc['新增占地']=json.dumps(limits,ensure_ascii=False)
else:dst=here/'partial.blend'
for screen in D.screens:
    for ar in screen.areas:
        if ar.type=='VIEW_3D':
            v=ar.spaces.active;v.camera=cam;v.region_3d.view_perspective='CAMERA'
            v.region_3d.view_camera_zoom=0;v.shading.color_type='MATERIAL';v.overlay.show_overlays=False
bpy.context.view_layer.update()
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(dst),relative_remap=True)
print(sc.name,sc.camera.name,len(scheme.all_objects),[l.filepath for l in D.libraries])
