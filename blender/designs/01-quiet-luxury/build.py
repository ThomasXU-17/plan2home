"""本机「静奢」可编辑方案。以交付样板的独立副本为底，沿用毛坯相对关联。"""
from math import pi,sin,cos,atan2,radians,sqrt
from pathlib import Path
import bpy, random, sys
from mathutils import Vector
here=Path(__file__).resolve().parent
sys.path.insert(0,str(here))
import chair, flora
dst=here/'main.blend'
assert Path(bpy.data.filepath).resolve()==here.parent/'01-delivery'/'main.blend'
if dst.exists() and '--rebuild' not in sys.argv:raise FileExistsError(dst)
D=bpy.data
bird,sc=sorted(D.scenes,key=lambda s:s.name)
bird.name='01  静奢 · 全屋揭顶'
sc.name='02  静奢 · 书房与室内'
bpy.context.window.scene=sc
for s in (bird,sc):
    s['依据']='装修 01 · 静奢 | R04 | REF-ST-001 | 家具、灯位及饰面为画面估算，待复核'
    s.render.filepath='//../../../renders/previews/01-quiet-luxury/'+s.name[:2]+'-'
def folder(n,*parents):
    g=D.collections.new(n)
    for p in parents:p.children.link(g)
    return g
scheme=folder('02_INTERIOR / 装修 01 · 静奢 / R04',bird.collection,sc.collection)
st=folder('01 · 胡桃木展柜',scheme)
art=folder('02 · 画作与藏书',scheme)
desk=folder('03 · 书桌和案头',scheme)
seat=folder('04 · 坐具',scheme)
textile=folder('05 · 地毯与窗帘',scheme)
lamp=folder('06 · 落地灯',scheme)
lights=folder('03_LIGHTING / 书房',sc.collection)
rng=random.Random(318)
def mat(n,rgb,rough=.42,metal=0,style='plain',glow=0):
    m=D.materials.new('静奢 / '+n)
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
nut=mat('烟熏胡桃','503421',.36,0,'wood')
nut2=mat('浅棕木皮','714729',.4,0,'wood')
edge=mat('横纹封边','684531',.28,0,'grain')
black=mat('黑橡木','2a211f',.31,.08,'wood')
iron=mat('黑钛','292223',.23,.54)
brass=mat('拉丝古铜','af7c46',.29,.75)
gold=mat('香槟金','d6a668',.22,.76)
linen=mat('亚麻硬包','ad9983',.83,0,'linen')
ivory=mat('象牙白','f5e6cc',.49)
leather=mat('鞍革','986039',.49,0,'linen')
stone=mat('浅洞石','c5ad95',.32,0,'stone')
marble=mat('香槟石材','d5bda0',.18,0,'stone')
taupe=mat('奶咖门板','a78d75',.33)
led=mat('线性灯','ffcb82',.35,0,'strip',9.6)
shade=mat('暖亚麻灯罩','ffcd91',.62,0,'lamp',2.3)
paper=mat('书页','ead8b9',.72)
ink=[mat('颜料 '+str(i),c,.7,0,'art') for i,c in enumerate(['3c2c27','70442d','a96e38','d39851','efba70','ac8052','614333','332722','cfad86','e2cdb2','997458'])]
covers=[black,ivory,leather,nut,linen,brass,paper,taupe]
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
def limit(o,key):
    o['占地']=key
    return o
def book(g,x,y,z,w,d,t,cover,a=0):
    items=[box(g,'内页',x-w/2+.003,x+w/2-.003,y-d/2+.003,y+d/2-.003,z+.002,z+t-.002,paper,.0006)]
    for h in (z,z+t-.002):items.append(box(g,'硬封',x-w/2,x+w/2,y-d/2,y+d/2,h,h+.002,cover,.0006))
    items.append(box(g,'书脊',x-w/2,x+w/2,y-d/2,y-d/2+.005,z,z+t,cover,.0018))
    for p in (-.39,-.34,.35):
        items.append(box(g,'烫金',x+w*p,x+w*p+.002,y-d/2-.0004,y-d/2,z+.003,z+t-.003,gold,0))
    return parent(g,'画册',(x,y,z),items,a)
def stack(g,x,y,z,num,k=0,s=1,rot=0):
    for i in range(num):
        w=rng.uniform(.19,.247)*s;t=rng.uniform(.019,.04)*s
        book(g,x,y,z,w,w*.75,t,covers[(k+i)%len(covers)],rot+rng.uniform(-.13,.13))
        z+=t
    return z

# 西墙，低柜中央改为滑门，避免书桌和椅腿挡住平开门。
a,b=8.557,11.176
limit(box(st,'内退底座',6.421,6.70,a+.02,b-.02,.006,.083,black,.004),'书柜')
box(st,'矮柜',6.42,6.73,a,b,.082,.572,nut,.004)
box(st,'墨色台面',6.42,6.761,a-.004,b+.004,.572,.613,black,.008)
for j in range(6):
    l=a+j*(b-a)/6;r=a+(j+1)*(b-a)/6
    o=box(st,'移门 '+str(j+1),6.731+(j%2)*.012,6.742+(j%2)*.012,l+.001,r-.001,.089,.565,stone if j in (1,4) else taupe,.003)
    o['操作']='局部 Y 向相邻双轨滑移，五金待定'
for x in [6.717,6.748]:box(st,'金属收口',x,x+.006,a,b,.56,.569,brass)
for j,y in enumerate([a,9.181,10.515,b-.029]):
    box(st,'胡桃木立板',6.422,6.696,y,y+.029,.613,2.53,nut,.003)
    box(st,'古铜细边',6.695,6.7,y+.003,y+.026,.616,2.526,brass,.001)
box(st,'天板',6.421,6.7,a,b,2.49,2.534,nut,.004)
box(st,'天板压线',6.696,6.706,a,b,2.497,2.508,iron)
for l,r in [(a+.029,9.181),(10.544,b-.029)]:
    box(st,'柜内衬板',6.42,6.445,l,r,.613,2.49,nut2)
    for k,z in enumerate([1.002,1.342,1.707,2.079,2.49]):
        if k<4:
            box(st,'悬挑搁板',6.445,6.695,l,r,z,z+.025,edge,.003)
            box(st,'层板镶边',6.691,6.697,l,r,z+.004,z+.009,gold)
        box(st,'嵌入灯带',6.65,6.67,l+.012,r-.012,z-.004,z,led)
        area('书格洗墙',(6.626,(l+r)/2,z-.013),(6.47,(l+r)/2,z-.28),.64,r-l-.034,.028)
    for k,z in enumerate([.613,1.027,1.367,1.732,2.104]):
        if (k==1 and l<9) or (k==0 and l>10):
            y=(l+r)/2
            box(art,'小版画',6.51,6.53,y-.16,y+.16,z,z+.245,black,.003)
            box(art,'卡纸',6.53,6.532,y-.148,y+.148,z+.012,z+.231,ivory)
            box(art,'风景',6.532,6.534,y-.096,y+.096,z+.059,z+.183,ink[5])
            for j in range(5):
                box(art,'山影',6.534,6.536,y-.09+j*.036,y-.055+j*.036,z+.063,z+.08+sin(j*.72)*.046,ink[j%2],0)
        elif (k==3 and l<9) or (k==1 and l>10):
            stack(art,6.552,l+.18,z,4,k,.92,pi/2)
            lathe(art,'陶壶',6.567,r-.119,[(.043,z),(.074,z+.037),(.075,z+.071),(.037,z+.133),(.023,z+.14),(.022,z+.187)],ivory,24)
        elif (k==4 and l>10) or (k==0 and l<9):
            y=r-.18
            box(art,'古铜摆件底托',6.5,6.64,y-.097,y+.097,z,z+.024,black)
            for j in range(5):
                lathe(art,'叠石',6.57,y+.013*sin(j),[(.039,z+.024+j*.036),(.062,z+.04+j*.036),(.04,z+.06+j*.036)],brass,20)
            stack(art,6.561,l+.154,z,2,k,.86,pi/2)
        else:
            yy=l+.036 if k%2 else l+.19
            for j in range(7):
                w=rng.uniform(.023,.047);h=rng.uniform(.185,.28)
                col=covers[(j+k*2)%len(covers)]
                box(art,'立书',6.474,6.637,yy,yy+w,z,z+h,col,.002)
                for dh in (.036,h-.025):
                    box(art,'书标',6.636,6.638,yy+.005,yy+w-.005,z+dh,z+dh+.004,gold if j%3 else ink[1],0)
                yy+=w+.003
            if k%2:stack(art,6.56,r-.131,z,3,k,.85,pi/2)
for l,r in [(9.21,9.857),(9.86,10.515)]:
    box(st,'亚麻背景',6.42,6.471,l,r,.613,2.49,linen,.004)
box(st,'画槽灯带',6.656,6.673,9.23,10.50,2.482,2.49,led)
area('主画漫射',(6.666,9.85,2.467),(6.45,9.85,1.42),3.2,.99,.024)
# 构成画以实际色块与留白装裱，未用照片贴片。
def frame(x,y,z,w,h,side,outer,inside):
    def rect(name,u,v,l,r,d,t,m,b=.0006):
        return box(art,name,*sorted((x+side*d,x+side*t)),y+w*u,y+w*v,z+h*l,z+h*r,m,b)
    rect('画框',-.5,.5,-.5,.5,0,.035,outer,.005)
    rect('内衬',-.478,.478,-.48,.48,.035,.038,inside)
    for a in [-.5,.479]:rect('竖框',a,a+.021,-.5,.5,.035,.062,outer,.002)
    for a in [-.5,.48]:rect('横框',-.48,.48,a,a+.02,.035,.062,outer,.002)
    return rect
panel=frame(6.472,9.862,1.553,1.056,1.224,1,ivory,paper)
panel('浮装画芯',-.368,.368,-.386,.386,.038,.066,ink[0])
for i,x0,x1 in [(0,-.345,-.204),(1,-.187,-.055),(2,-.034,.319)]:
    for j,(u,v) in enumerate([(-.221,-.099),(-.083,.045),(.058,.198),(.213,.336)]):
        panel('赭石 · 窗格',x0,x1,u,v,.066,.068,ink[[2,5,3,4,10][(i*2+j)%5]])
        panel('金色反光',x0+.008,x1-.012,v-.014,v-.009,.068,.069,ink[3 if j<2 else 5],0)
for j in range(18):
    p=-.364+j*.04
    panel('暗部木纹',p,p+.039,-.38,-.257,.066,.068,ink[rng.choice([1,6,6,7])],0)
panel('深色横梁',-.366,.366,-.259,-.231,.067,.07,ink[7])
# 右墙竖幅，采用剪纸式几何色块。
panel=frame(8.791,10.109,1.156,1.13,1.98,-1,black,ink[9])
panel('驼色底',-.452,.452,-.457,.457,.038,.04,ink[8])
def cut(points,m,d):
    # 画面朝向 -X
    vv=[(8.791-d,10.109+y*1.13,1.156+z*1.98) for y,z in points]
    if sum(a*t-b*c for (a,b),(c,t) in zip(points,points[1:]+points[:1]))>0:vv.reverse()
    mesh(art,'折影',vv,[tuple(range(len(vv)))],m)
cut([(-.452,-.457),(.452,-.457),(.452,.28),(-.452,-.16)],ink[1],.041)
cut([(-.452,.09),(.452,.31),(.452,.415),(-.452,.34)],ink[6],.042)
cut([(-.452,-.29),(.25,.167),(.10,-.35)],ink[9],.043)
cut([(.08,-.457),(.452,-.457),(.452,-.05),(.21,-.13)],ink[0],.044)
cut([(-.452,-.457),(-.452,-.11),(-.07,-.457)],ink[3],.045)

# 书桌 · 圆角石材，锥形底座
cx,cy=7.267,9.823
def rounded(w,d,r):
    return [(cx+u+r*cos((i+j/8)*pi/2),cy+v+r*sin((i+j/8)*pi/2)) for i,(u,v) in enumerate(((w/2-r,d/2-r),(-w/2+r,d/2-r),(-w/2+r,-d/2+r),(w/2-r,-d/2+r))) for j in range(9)]
limit(slab(desk,'圆角石材书桌',rounded(.982,.596,.118),.737,.762,marble,.01),'书桌')
slab(desk,'桌沿黑钛',rounded(.978,.593,.118),.728,.738,iron,.004)
slab(desk,'桌沿铜线',rounded(.951,.57,.114),.724,.729,gold,.002)
lathe(desk,'锥形桌脚',7.39,cy,[(.192,.024),(.192,.044),(.12,.58),(.114,.692),(.117,.705),(.159,.721),(.16,.724)],black,72)
disc(desk,'桌脚压盘',7.39,cy,.214,.013,.024,iron,64)
disc(desk,'桌脚嵌线',7.39,cy,.194,.024,.029,brass,64)
vas=flora.bouquet(desk);vas.location=(7.267,9.978,.762);vas.rotation_euler.z=.57;vas.scale=(1.215,1.118,1.127)
stack(desk,7.557,9.991,.762,3,2,.96)
h=stack(desk,7.035,9.66,.762,2,7,1.04)
disc(desk,'香氛瓶',7.035,9.66,.043,h,h+.081,brass)
for i in range(24):
    a=pi*i/12
    disc(desk,'竖棱',7.035+.043*cos(a),9.66+.043*sin(a),.003,h+.002,h+.079,gold,7)
for i in [-1,0,1]:
    reed=disc(desk,'香薰藤条',7.035,9.66,.0015,h+.079,h+.226,black,7)
    reed.rotation_euler.y=i*.42;reed.location.x+=i*.031
# 书摊开后内侧微卷
for side in [-1,1]:
    vv=[];ff=[]
    for i in range(13):
        t=i/12
        for j in [0,1]:
            vv.append((7.344+t*.136*side,9.572+.183*j,.775+.013*sin(pi*t)+.005*t))
        if i:
            face=(2*i-2,2*i,2*i+1,2*i-1)
            ff.append(face if side==1 else face[::-1])
    mesh(desk,'摊开书页',vv,ff,ivory,smooth=True)
    box(desk,'书页块',*sorted([7.344,7.344+side*.136]),9.572,9.755,.762,.775,paper,.003)
for j in range(9):
    y=9.61+j*.013
    mesh(desk,'墨行',[(x,y+dy,.776+.013*sin(pi*t)+.005*t) for t in [.17,.38,.58,.83] for x in [7.344+.136*t] for dy in [0,.0018]],[(i,i+2,i+3,i+1) for i in [0,2,4]],ink[5])
disc(desk,'咖啡杯碟',7.638,9.687,.071,.762,.771,brass)
lathe(desk,'咖啡杯',7.638,9.687,[(.028,.771),(.036,.777),(.04,.831),(.036,.832),(.035,.782)],gold)
disc(desk,'咖啡',7.638,9.687,.036,.809,.818,black)
for j in range(3):
    box(desk,'方耳',7.675+(.019 if j==2 else 0),7.7,9.683,9.691,[.783,.822,.783][j],[.789,.828,.828][j],gold,.002)
for ob in desk.objects:
    if not ob.parent:ob.location.y-=.112
# 休闲角与圆凳
for fun,name,pos,a0 in [(chair.director,'导演椅',(7.21,9.14,.012),2.79),(chair.lounge,'休闲椅',(8.391,10.773,.006),-.724)]:
    o=limit(fun(seat),name);o.location=pos;o.rotation_euler.z=a0
x,y=7.329,10.458
pouf=mat('米色绒凳','e2cdb4',.73,0,'linen')
disc(seat,'脚凳黑木底',x,y,.133,.012,.103,black)
for j in range(32):
    t=pi*j/16
    disc(seat,'凳脚竖棱',x+.132*cos(t),y+.132*sin(t),.008,.015,.102,black,8)
lathe(seat,'凳围',x,y,[(.155,.098),(.172,.109),(.173,.125),(.173,.208),(.17,.221)],leather)
limit(lathe(seat,'软包圆凳',x,y,[(.162,.21),(.176,.222),(.178,.237),(.178,.364),(.176,.391),(.165,.406),(.15,.413),(.092,.42),(.02,.421)],pouf),'脚凳')
disc(seat,'包边',x,y,.179,.372,.376,leather)
# 暖光落地灯、书摞
x,y=8.539,10.076
limit(disc(lamp,'方圆灯座',x,y,.152,.006,.024,iron),'落地灯')
disc(lamp,'压盘',x,y,.118,.024,.037,brass)
disc(lamp,'灯杆',x,y,.013,.037,1.493,brass)
lathe(lamp,'包皮灯柱',x,y,[(.023,.167),(.018,.19),(.018,1.265),(.032,1.271),(.032,1.294),(.013,1.37)],nut,28)
for z in [.15,1.273,1.285,1.312]:disc(lamp,'黄铜线圈',x,y,.033,z,z+.006,gold)
for z,r in [(1.388,.186),(1.665,.136)]:
    disc(lamp,'灯罩铜圈',x,y,r,z,z+.003,brass,64)
v=[(x+r*cos(i*pi/42),y+r*sin(i*pi/42),z) for z,r in [(1.39,.186),(1.666,.136)] for i in range(84)]
mesh(lamp,'梯形麻布灯罩',v,[(i,(i+1)%84,84+(i+1)%84,84+i) for i in range(84)],shade,smooth=True)
area('下照',(x,y,1.38),(x-.15,y,.1),12,.21,.21)
area('上照',(x,y,1.675),(x,y,2.52),8,.15,.15)
area('画作反光',(x+.168,y,1.505),(8.789,y,1.25),1.8,.14,.37)
stack(lamp,8.528,9.745,.006,9,2,1.06,.18)
for obj in lamp.objects:
    if obj.name.startswith(('方圆灯座','压盘','灯杆','包皮灯柱','黄铜线圈','灯罩铜圈','梯形麻布')):
        obj.scale.z=.939
        obj.location.z*=.939
for obj in lights.objects:
    if obj.name in ('下照','上照','画作反光'):obj.location.z*=.939
# 织物、环形回纹地毯
rug=mat('羊绒底','decbb0',.92,0,'wool');sand=mat('驼色纱','b49876',.88,0,'wool')
dark=mat('咖色毯边','4f3930',.78,0,'wool');wheat=mat('麦色羊毛','c8ad90',.91,0,'wool')
x,y=7.62,9.726
disc(textile,'圆地毯',x,y,.854,.0062,.0115,rug,128)
def annulus(r,R,h,m):
    vs=[(x+u*cos(i*pi/72),y+u*sin(i*pi/72),h) for u in [r,R] for i in range(144)]
    mesh(textile,'织边',vs,[(i,144+i,144+(i+1)%144,(i+1)%144) for i in range(144)],m)
for r,R,m in [(.821,.854,dark),(.808,.814,sand),(.781,.801,wheat),(.128,.15,sand),(.152,.156,wheat),(.32,.324,wheat)]:
    annulus(r,R,.012,m)
for radius,count,L in [(.235,12,.089),(.429,18,.132),(.654,24,.163)]:
    vs=[];fs=[]
    for i in range(count):
        t=2*pi*(i+.25)/count;u,v=cos(t),sin(t)
        def P(a,b):return (x+u*(radius+a*L)-v*b*L,y+v*(radius+a*L)+u*b*L,.0121)
        for h in [.4,.245,.09]:
            for side in [-1,1]:
                path=[(-h*side,.47*side),(-h*side,-h*side),(h*side,-h*side)]
                for (q,r),(s,t0) in zip(path,path[1:]):
                    dx=.05*side if q==s else 0;dy=.05*side if r==t0 else 0
                    j=len(vs);vs.extend([P(q,r),P(s,t0),P(s+dx,t0+dy),P(q+dx,r+dy)]);fs.append((j,j+1,j+2,j+3))
    mesh(textile,'回纹手簇',vs,fs,wheat if count!=24 else sand)

# 开合两层帘，白纱在靠推拉扇处收拢，另一侧留净开口。
drape=mat('咖色亚麻','58483e',.81,0,'linen')
sheer=mat('日光纱','fff3de',.86,0,'sheer')
nt=sheer.node_tree;p=nt.nodes.get('Principled BSDF')
tr=nt.nodes.new('ShaderNodeBsdfTransparent');tr.location=(-360,-220)
mix=nt.nodes.new('ShaderNodeMixShader');mix.location=(300,110);mix.inputs[0].default_value=.19
nt.links.new(p.outputs[0],mix.inputs[1]);nt.links.new(tr.outputs[0],mix.inputs[2])
nt.links.new(mix.outputs[0],nt.nodes.get('Material Output').inputs[0])
p.inputs['Emission Color'].default_value=(1,.88,.76,1);p.inputs['Emission Strength'].default_value =2.05
def curtain(n,l,r,base,folds,depth,m):
    rows,cols=17,folds*10
    vs=[];fs=[]
    for i in range(rows+1):
        f=i/rows
        for j in range(cols+1):
            t=j/cols;u=t*folds*pi*2+.45*sin(t*14)+.32*f*sin(t*17)
            x=l+(r-l)*t+.014*(t-.5)*(1-f)
            y=base+depth*(sin(u)+.17*sin(2*u+.9))+.005*sin(t*21+4*f)
            vs.append((x,y,.021+2.441*f+.005*(1-f)*cos(u+.51)))
            if i*j:
                k=len(vs)-1;fs.append((k-cols-2,k-cols-1,k,k-1))
    o=mesh(textile,n,vs,fs,m,smooth=True)
    if m==sheer:o.visible_shadow=False
    return o
box(textile,'帘盒',6.42,8.777,11.19,11.436,2.413,2.54,linen,.004)
for obj,start,end,anchor in [(curtain('纱帘 · 西',6.514,7.578,11.372,15,.043,sheer),7.578,8.015,6.514),
                             (curtain('纱帘 · 东',8.44,8.716,11.372,8,.033,sheer),8.44,8.014,8.716)]:
    obj.shape_key_add(name='留出通道')
    key=obj.shape_key_add(name='合拢')
    for p in key.data:
        x=p.co.x+obj.location.x
        p.co.x+=(x-anchor)/(start-anchor)*(end-start)
    key.value=1.
    obj['帘布']='形态键“合拢”设 0 可通行，设 1 为静奢展示。'

curtain('侧帘 · 西',6.441,6.723,11.267,5,.048,drape)
curtain('侧帘 · 东',8.487,8.751,11.267,5,.048,drape)
area('窗纱漫射',(7.541,11.447,1.34),(7.108,9.0,.75),125,1.935,1.94,(1,.93,.83))
D.objects['书房 柔光'].data.energy=18
D.objects['书房 柔光'].data.color=(1,.837,.68)
area('斜照 · 展示用补光',(8.06,11.179,2.22),(6.552,9.92,.836),91,.19,.34,(1,.83,.59)).data.spread=1.47
# 视线与镜头，5 号用于同位对比，19 号为入门近景。
sc.frame_set(5)
cam=D.cameras.new('静奢 · 入门');cam.lens=14.06;cam.clip_start=.02;cam.display_size=.085
o=D.objects.new('CAM_IN_19  静奢',cam)
next(g for g in sc.collection.children if g.name.startswith('04 ')).objects.link(o)
o.location=(8.112,8.532,1.173)
o.rotation_euler=(Vector((7.322,10.16,1.018))-o.location).to_track_quat('-Z','Y').to_euler()
sc.timeline_markers.new('静奢 · 入门',frame=19).camera=o;sc.frame_end=19;sc.frame_set(19);sc.camera=o
sc.render.resolution_x=1620;sc.render.resolution_y=1080;sc.render.resolution_percentage=100
sc.world.node_tree.nodes['Background'].inputs[1].default_value=1.08
sc.view_settings.exposure=-1.49
sc.cycles.samples=64;sc.cycles.adaptive_threshold=.016
for screen in D.screens:
    for ar in screen.areas:
        if ar.type=='VIEW_3D':
            space=ar.spaces.active;space.camera=o;space.region_3d.view_perspective='CAMERA'
            space.region_3d.view_camera_zoom=0;space.shading.color_type='MATERIAL';space.overlay.show_overlays=False
bpy.context.view_layer.update()
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(dst),relative_remap=True)
print(sc.name,sc.camera.name,len(scheme.all_objects),[l.filepath for l in D.libraries])
