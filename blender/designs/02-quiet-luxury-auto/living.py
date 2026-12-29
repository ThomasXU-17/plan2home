"""R02 · 02 静奢auto。独立家具以局部坐标建模，落在交付石纹面 z=0.004。"""
from math import cos, sin, pi, tau, radians, exp, sqrt
from mathutils import Vector
import bpy

def build(parent):
    d = bpy.data
    floor=.004
    walk=[]
    def group(label):
        c=d.collections.new('R02 · '+label);parent.children.link(c)
        return c
    def root(g,n,pos,rz=0):
        o=d.objects.new(n,None);g.objects.link(o);o.location=pos;o.rotation_euler.z=rz
        o.empty_display_size=.09
        return o
    def mat(n,c,style='plain',r=.46,metal=0):
        m=d.materials.new('拾光 / '+n)
        if m.node_tree is None:
            m.use_nodes = True
        m['style']=style
        rgb=tuple(((v/255+.055)/1.055)**2.4 for v in bytes.fromhex(c))
        m.diffuse_color=(*rgb,1)
        nt=m.node_tree;b=next(n for n in nt.nodes if n.type=='BSDF_PRINCIPLED')
        b.inputs['Base Color'].default_value=m.diffuse_color
        b.inputs['Roughness'].default_value=r;b.inputs['Metallic'].default_value=metal
        if style=='lamp':
            b.inputs['Emission Color'].default_value=(1,.72,.46,1)
            b.inputs['Emission Strength'].default_value=1.12
        if style in ('wood','grain','wool','linen','art','stone'):
            def node(n,x,y=50):
                q=nt.nodes.new('ShaderNode'+n);q.location=(x,y);return q
            def link(a,i,c,j):nt.links.new(a.outputs[i],c.inputs[j])
            scales={'wood':(28,24,1.8),'grain':(1.3,27,23),'wool':(175,165,168),'linen':(215,190,220),'art':(15,35,7),'stone':(2.1,3.5,4.5)}
            tc=node('TexCoord',-1240);mult=node('VectorMath',-1040);mult.operation='MULTIPLY'
            mult.inputs[1].default_value=scales[style];link(tc,'Object',mult,0)
            noise=node('TexNoise',-828);link(mult,0,noise,0)
            for k,v in [('Scale',1.86),('Detail',4),('Distortion',.51 if style=='stone' else .17)]:noise.inputs[k].default_value=v
            fac={'wood':.4,'grain':.35,'linen':.17,'wool':.22,'art':.23,'stone':.24}[style]
            cr=node('ValToRGB',-563);link(noise,'Fac',cr,0)
            for elem,q,pos in zip(cr.color_ramp.elements,(1-fac,1+fac),(.28,.72)):
                elem.position=pos;elem.color=(*[v*q for v in rgb],1)
            if style=='stone':
                for t,q in [(.32,.79),(.385,.71),(.398,.58),(.402,1),(.54,1.25),(.55,.97)]:
                    cr.color_ramp.elements.new(t).color=(*[v*q for v in rgb],1)
            link(cr,0,b,'Base Color')
            if style in ('wool','linen'):b.inputs['Sheen Weight'].default_value=.23
            bump=node('Bump',-265,-270);bump.inputs['Distance'].default_value=.0012 if style in ('wool','linen') else .00031
            bump.inputs['Strength'].default_value=.36;link(noise,'Fac',bump,'Height');link(bump,'Normal',b,'Normal')
        return m
    oak=mat('烟熏胡桃木','543224','wood',.35)
    oak2=mat('焦糖木','875438','wood',.32)
    nut=mat('深横纹','4b3228','grain',.38)
    cream=mat('羊圈绒','efe0ca','wool',.78)
    piping=mat('包边','cfb99c','linen',.76)
    white=mat('象牙白','f5ebdd','linen',.8)
    brown=mat('赭褐','ae633c','linen',.65)
    sage=mat('橄榄','6b7053','linen',.67)
    camel=mat('烟草棉麻','bc9a79','linen',.74)
    brass=mat('缎面铜','c19960','plain',.31,.78)
    dark=mat('烟黑金属','322c28','plain',.28,.58)
    rubber=mat('硅胶','211f20','plain',.67)
    steel=mat('拉丝铝','827a6f','plain',.21,.71)
    screen=mat('反射屏','15191d','plain',.135,.26)
    lamp=mat('琥珀绢','ffeac5','lamp',.65)
    canvas=mat('纸本','efe2cb','art',.73)
    umber=mat('焦茶','4e392d','art',.82)
    terracotta=mat('赤陶','ae6e4d','art',.74)
    moss=mat('苔灰','92947c','art',.80)
    beige=mat('砂岩','cab597','art',.83)
    trav=mat('洞石','dbc9ae','stone',.28)
    rug=mat('奶白织毯','d6c1a5','wool',.88)
    border=mat('茶褐线','96755a','wool',.8)
    ceramic=mat('骨瓷','f6e9d3','plain',.16)
    yellow=mat('金梨','d99838','plain',.35)
    def mesh(n,v,f,m,smooth=False,b=0,origin=None):
        p=Vector(origin) if origin is not None else sum(map(Vector,v),Vector())/len(v)
        data=d.meshes.new(n);data.from_pydata([Vector(a)-p for a in v],[],f);data.update()
        data.materials.append(m);ob=d.objects.new(n,data)
        g.objects.link(ob);ob.parent=par;ob.location=p
        if smooth:
            for face in data.polygons:face.use_smooth=True
        if b:
            mod=ob.modifiers.new('细边','BEVEL');mod.width=b;mod.segments=3;mod.harden_normals=True
        return ob
    def circles(n,rings,m,closed=True,smooth=True,b=0):
        N=len(rings[0]);k=(len(rings)-1)*N
        faces=[(i+j,i+(j+1)%N,i+N+(j+1)%N,i+N+j) for i in range(0,k,N) for j in range(N)]
        if closed:faces.extend([tuple(reversed(range(N))),tuple(range(k,k+N))])
        o=mesh(n,[p for ring in rings for p in ring],faces,m,smooth,b)
        if closed and smooth:
            for face in list(o.data.polygons)[-2:]:face.use_smooth=False
            for e in o.data.edges:
                if all(t<N for t in e.vertices) or all(t>=k for t in e.vertices):e.use_edge_sharp=True
        return o
    def box(n,x,X,y,Y,z,Z,m,b=.001):
        return circles(n,[[(x,y,h),(X,y,h),(X,Y,h),(x,Y,h)] for h in (z,Z)],m,True,False,b)
    def turn(n,x,y,profile,m,sy=1,N=36):
        return circles(n,[[(x+r*cos(i*tau/N),y+r*sy*sin(i*tau/N),z) for i in range(N)] for r,z in profile],m)
    def tube(n,points,r,m,N=10,loop=False):
        pts=list(map(Vector,points));l=len(pts);rings=[]
        radius=r if isinstance(r,(list,tuple)) else [r]*l
        for i,p in enumerate(pts):
            t=((pts[(i+1)%l] if loop or i<l-1 else p)-(pts[i-1] if loop or i else p)).normalized()
            if not i:up=Vector((0,0,1)) if abs(t.z)<.95 else Vector((1,0,0))
            u=t.cross(up).normalized();up=u.cross(t).normalized()
            rings.append([p+radius[i]*(cos(j*tau/N)*up+sin(j*tau/N)*u) for j in range(N)])
        return circles(n,rings+[rings[0]] if loop else rings,m,not loop)
    def rod(n,a,b,r,m,N=12):return tube(n,[a,b],r,m,N)
    def smoothpath(points,count=4,closed=True):
        pts=list(map(Vector,points));l=len(pts)
        def at(i):return pts[i%l if closed else min(l-1,max(i,0))]
        out=[]
        for k in range(l if closed else l-1):
            a,b,c,h=at(k-1),at(k),at(k+1),at(k+2)
            for i in range(count):
                t=i/count
                out.append(b+.5*t*(c-a+t*(2*a-5*b+4*c-h+t*(3*(b-c)-a+h))))
        if not closed:out.append(pts[-1])
        return out
    def lp(x,p):return (1 if x>=0 else -1)*abs(x)**p
    def soft(n,x,y,z,rx,ry,rz,m,e=.65,N=26,nz=12):
        rings=[]
        for j in range(nz+1):
            t=(j/nz-.5)*(pi-.008)
            rings.append([(x+rx*lp(cos(i*tau/N)*cos(t),e),y+ry*lp(sin(i*tau/N)*cos(t),e),z+rz*lp(sin(t),e)) for i in range(N)])
        return circles(n,rings,m)

    # 拆门后的临窗长榻。胡桃木底座分两段，窗侧加深，可卧读。
    g=group('临窗长榻')
    par=root(g,'燕麦 · 组合长榻',(7.74,2.796,.015))
    oat=mat('米灰亚麻','cbb79e','linen',.82)
    green=mat('橄榄绒','60654e','wool',.61)
    deep=mat('咖啡木','3c281f','wood',.4)
    boucle=mat('亚麻白','f6ead9','wool',.85)
    gold=mat('黄铜细线','ae8047','plain',.38,.65)
    silk=mat('灯芯暖光','ffd599','strip',.39)
    shader=silk.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Emission Color'].default_value=(1,.59,.28,1);shader.inputs['Emission Strength'].default_value=5.
    def contour(x,y,a,b,e,h,N=64):
        return [(x+a*lp(cos(i*tau/N),e),y+b*lp(sin(i*tau/N),e),h) for i in range(N)]
    def pad(n,x,y,a,b,z,h,m,e=.39):
        def band(q,v):return contour(x,y,a-q,b-q,e,z+v*h)
        circles(n,[band(q*f,v) for q,v in [(.086,0),(.046,.035),(.012,.135),(.002,.335),(0,.594),(.009,.806),(.027,.918),(.07,.978),(.105,1)] for f in [min(1,min(a,b)*5)]],m)
        tube(n+' · 缝边',band(.007,.774),.0025,piping,6,True)
    # 坐高 447 mm，腿部与墙板留清扫距离。
    for j,(x,y,a,b) in enumerate([(-.097,-.753,.796,.581),(.158,.525,.541,.691)]):
        for u in [x-a+.14,x+a-.14]:
            for v in [y-b+.139,y+b-.139]:
                turn('黄铜脚',u,v,[(.037,0),(.038,.016),(.043,.081),(.049,.086)],brass,N=18)
        circles('悬挑木围',[contour(x,y,a-q,b-q,.336,z) for q,z in [(.087,.081),(.032,.113),(.031,.157),(.066,.168)]],nut)
        pad('下围',x,y,a-.013,b-.014,.156,.107,oat)
        pad(['临窗躺位','起居坐位'][j],x,y,a,b-.005,.245,.187,cream,.415)
    pad('细长木靠',.618,-.019,.098,1.212,.195,.476,nut,.28)
    pad('圆端扶手',.126,1.205,.532,.127,.196,.389,cream,.57)
    for i,(y,w,rot) in enumerate([(-.851,.407,-2.5),(-.073,.409,2),(.707,.414,2.5)]):
        o=soft('大靠垫',.408,y,.656,.18,w,.322,boucle,.469,40,18)
        o.rotation_euler=(radians(rot),radians(13),radians(.8*rot))
        for v in o.data.vertices:
            h=v.co.z/.322;t=v.co.y/w
            v.co.x*=1+.036*sin(13*t+5*h)*h*h-.06*exp(-5*(h*h+t*t))
            v.co.z*=.95+.07*t*t
    def pillow(x,y,z,ry,rz,m,twist,tip):
        o=soft('抱枕',x,y,z,.118,ry,rz,m,.52,32,18)
        for v in o.data.vertices:
            u,w=v.co.y/ry,v.co.z/rz
            v.co.y*=.897+.108*w*w;v.co.z*=.878+.129*u*u
            v.co.x*=1+.086*sin(11*w+7*u)*(w**6+u**6)-.21*exp(-8*(w*w+u*u))
        o.rotation_euler=(radians(6*sin(x*10)),radians(tip),radians(twist))
        seam=[]
        for k in range(52):
            u=lp(cos(k*tau/52),.52);w=lp(sin(k*tau/52),.52)
            seam.append(Vector((x,y,z))+o.rotation_euler.to_matrix()@Vector((0,ry*u*(.899+.108*w*w),rz*w*(.882+.129*u*u))))
        tube('锁边',seam,.0033,m,6,True)
    pillow(.119,-.959,.611,.245,.225,green,-24,16)
    pillow(.085,-.478,.558,.289,.155,camel,5,11)
    pillow(.142,.88,.634,.23,.243,brown,25,14)
    pillow(.098,.512,.546,.226,.127,oat,8,19)
    # 织毯从躺位前端自然下垂，双色条纹和短穗。
    def fall(u,v,eps=0):
        a=v*1.12
        y=-1.039+u*.444+.019*sin(a*6+u)
        d=.022*sin(u*15+a*3)+.009*cos(u*33-a*6)
        x=-.101-min(a,.694)
        h=.469+d
        if a>.694:
            t=min(pi/2,(a-.694)*pi/.318)
            x=-.795-(.125+d*.56+eps)*sin(t)
            h=.347+(.122+d)*cos(t)-max(0,a-.853)
        return (x-eps,y,h+eps)
    def plaid(u,U,eps,m,N):
        v=[fall(u+(U-u)*i/N,j/34,eps) for i in range(N+1) for j in range(35)]
        mesh('沙发搭毯',v,[(i,i+1,i+36,i+35) for i in range(N*35) if i%35!=34],m,True)
    plaid(0,1,0,camel,48)
    for t in (.045,.079,.854,.944):plaid(t,t+.014,.003,white,2)
    for j in range(31):
        x,y,z=fall(j/30,1)
        rod('流苏',(x,y,z),(x-.012+.009*cos(j),y+.006*sin(j),z-.044-.012*cos(j*4)),.0034,camel,6)
    walk.extend([('长榻 · 躺位',6.770,8.466,1.452,2.63),('长榻 · 坐位',7.318,8.466,2.63,4.14)])
    # 大幅面地毯，两种纱线，不跨越电视推行带。
    par=root(g,'茶线织毯',(7.039,2.766,floor))
    dune=mat('暖石灰绒','bca893','wool',.83)
    def weave(i,z):return contour(0,0,1.599-i,1.66-i,.428,z,96)
    circles('织毯底',[weave(.009,.0002),weave(0,.004),weave(.003,.011)],dune)
    for i,r,m in [(.016,.0031,cream),(.029,.0027,piping),(.085,.0046,border),(.119,.0025,cream),(.132,.0026,cream)]:tube('锁边',weave(i,.0107),r,m,6,True)
    for j in range(8):
        trace=[(-1.251+j*.043+.38*sin(t*3.86)+t*1.12,-1.298+2.589*t,.0114) for t in [i/58 for i in range(59)]]
        tube('曲线织纹',trace,.0029 if j%3==0 else .0019,piping if j%3 else beige,5)
    # 低几由一张不规则石板和斜向木托组成
    par=root(g,'随手几 · 石与木',(6.532,3.245,.015),radians(-14))
    for x,y,rx,ry in [(-.076,-.155,.152,.17),(.082,.243,.109,.17)]:
        circles('椭圆木脚',[contour(x,y,rx*f,ry*f,.72,z,36) for f,z in [(.939,0),(1,.021),(1,.289),(.89,.318)]],oak)
        for a in range(24):
            f=a*tau/24
            u=x+rx*lp(cos(f),.72);v=y+ry*lp(sin(f),.72)
            rod('半圆木条',(u,v,.025),(u,v,.292),.005,oak2,6)
    edge=smoothpath([(-.339,-.213),(-.228,-.437),(.06,-.535),(.302,-.447),(.367,-.229),(.298,.072),(.235,.377),(.048,.529),(-.248,.468),(-.371,.21)],6)
    circles('圆角石几面',[[(p.x*f,p.y*f,h) for p in edge]for f,h in [(.936,.312),(.992,.324),(1,.336),(1,.363),(.993,.369),(.972,.374)]],trav)
    for i,m in enumerate([deep,canvas]):
        z=.374+.023*i
        o=box('画册',-.174,.081,.076,.395,z,z+.023,m,.002);o.rotation_euler.z=.22-i*.29
        box('书芯',-.17,.078,.073,.398,z+.003,z+.019,beige,.001).rotation_euler.z=o.rotation_euler.z
    turn('木碟',.109,-.213,[(.09,.374),(.114,.383),(.113,.392),(.076,.386)],nut)
    turn('陶杯',.109,-.213,[(.032,.386),(.042,.394),(.049,.461),(.046,.465),(.041,.458),(.035,.407)],ceramic)
    turn('茶汤',.109,-.213,[(.04,.439),(.043,.45)],umber)
    tube('杯耳',[(.151+.026*sin(i*pi/14),-.213,.429+.022*cos(i*pi/14)) for i in range(15)],.005,ceramic)
    walk.append(('洞石低几',6.108,6.958,2.698,3.823))
    # 一段窄书格和连续胡桃木墙，保留靠近入户侧的面板。
    g=group('胡桃木阅读墙')
    par=root(g,'阅读墙',(0,0,0))
    for j,(a,b) in enumerate([(1.336,1.808),(1.812,2.539),(2.543,3.269),(3.273,3.961)]):
        box('烟熏木板',8.711,8.775,a,b,.139,2.542,oak if j!=0 else deep,.0022)
    for j in range(22):
        y=1.349+j*.0206
        box('细格栅',8.694,8.715,y,y+.011,.146,2.536,oak2,.002)
    box('金属收边',8.698,8.712,3.945,3.958,.145,2.534,gold)
    box('金属收边',8.698,8.712,1.808,1.813,.145,2.534,gold)
    for y in (.532,1.301):
        box('高柜侧板',8.406,8.768,y,y+.031,.005,2.54,nut,.003)
    box('木背板',8.745,8.769,.561,1.301,.009,2.54,deep)
    box('踢脚',8.446,8.765,.563,1.3,.004,.442,nut)
    box('无把手门板',8.41,8.445,.57,1.291,.053,.434,oak)
    for z in [.436,.804,1.3,1.861,2.434]:
        box('厚搁板',8.415,8.749,.564,1.30,z,z+.03,nut,.003)
        box('铜包口',8.413,8.417,.565,1.299,z+.011,z+.017,brass,.001)
        if z>.5:box('层板灯',8.45,8.48,.569,1.289,z-.006,z,silk,.001)
    box('上封板',8.414,8.768,.564,1.3,2.464,2.54,nut,.002)
    for j in range(2):
        y=.617 if j else .832
        for k in range(9):
            m=[canvas,nut,cream,camel,umber,white,sage,terracotta][(k+3*j)%8]
            z=.466 if j==0 else 1.33
            h=.205+.066*(.5+.5*sin(k*8+3*j))
            w=.029+.012*(k%3)
            box('藏书',8.504,8.701,y,y+w,z,z+h,m)
            for t in [.034,.046]:box('烫金书线',8.502,8.505,y+.001,y+w-.001,z+t,z+t+.0024,gold,.0002)
            y+=w+.004
    for j in range(4):box('叠册',8.485,8.717,.86,1.222,.834+j*.025,.859+j*.025,[sage,canvas,nut,cream][j],.003)
    for x,y,z,r,m in [(8.577,.716,.834,.097,terracotta),(8.586,1.111,1.33,.094,ceramic),(8.58,.955,1.891,.151,trav)]:
        turn('手捏陶器',x,y,[(r*q,z+r*h) for q,h in [(.55,0),(.62,.034),(.973,.537),(1,.826),(.76,1.183),(.31,1.404),(.28,1.647),(.22,1.648),(.22,1.389)]],m)
    walk.extend([('开放书格',8.406,8.769,.532,1.333),('阅读木墙',8.644,8.775,1.336,3.962)])
    # 石色长幅。叠山轮廓用程序手工绘制，起伏边缘与稀疏金线呼应地毯。
    par=root(g,'日暮 · 山线',(8.709,2.834,1.573))
    box('装裱',-.041,0,-.896,.896,-.46,.46,deep,.002)
    box('麻布',-.049,-.04,-.879,.879,-.443,.443,canvas,.003)
    for side in [-1,1]:
        box('窄铜框',-.054,-.041,.882*side-.004,.882*side+.004,-.451,.451,brass,.001)
        box('窄铜框',-.054,-.041,-.88,.88,.446*side-.003,.446*side+.003,brass,.001)
    def art(n,points,m,idx):
        pts=[(-.05-idx*.00056,-u,v) for u,v in points]
        if sum(p[1]*q[2]-p[2]*q[1] for p,q in zip(pts,pts[1:]+pts[:1]))>0:pts.reverse()
        mesh(n,pts,[tuple(range(len(pts)))],m)
    art('日轮',[(.305+.105*cos(i*tau/54),.158+.105*sin(i*tau/54)) for i in range(54)],terracotta,1)
    def ridge(u,i):
        return .067-.087*i+(.143-i*.017)*sin(4.3*u+.61+i*.981)+.034*cos(13*u+.76*i)+.019*sin(u*27+4*i)+.009*sin(91*u)+.009*sin(u*161+i*.88)
    for j,m in enumerate([beige,moss,umber,deep]):
        art('山影',[(-.808,-.378),(.808,-.378)]+[(u,max(-.37,ridge(u,j)))for u in [.808-1.616*i/235 for i in range(236)]],m,j+2)
    for j in range(3):
        tube('金箔线',[(-.056,-u,-.145+.089*sin(4*u-.3)+.037*cos(9*u+1)+.011*j)for u in [-.797+1.587*i/102 for i in range(103)]],.00138,gold,6)
    # 窗边落地阅读灯。锥形绢罩、铜骨与重底。
    par=root(g,'窗边落地灯',(7.69,.876,floor))
    turn('深木灯座',0,0,[(.16,0),(.174,.003),(.176,.017),(.149,.031),(.095,.04),(.043,.066),(.035,.152),(.028,.17)],nut)
    turn('黄铜灯柱',0,0,[(.019,.15),(.015,.199),(.012,1.219),(.033,1.288),(.033,1.371)],brass)
    turn('木节',0,0,[(.031,.157),(.038,.191),(.042,.264),(.026,.331),(.017,.358)],oak)
    circles('丝绢灯罩',[contour(0,0,r,r,1,z,64) for r,z in [(.243,1.316),(.245,1.322),(.169,1.637),(.166,1.643)]],lamp,False)
    for r,z in [(.244,1.318),(.166,1.64)]:tube('灯罩铜圈',contour(0,0,r,r,1,z,56),.0036,brass,7,True)
    for i in range(3):
        a=i*tau/3;rod('灯架',(0,0,1.373),(.241*cos(a),.241*sin(a),1.321),.0028,gold)
    turn('玻璃灯泡',0,0,[(.023,1.364),(.054,1.421),(.047,1.473),(.016,1.496)],silk)
    walk.append(('窗边落地灯',7.441,7.939,.627,1.125))
    # 移动架可整体沿 X 轴推回西墙停靠位。
    g=group('可移动影音')
    par=root(g,'R02 · 移动电视',(4.475,2.59,floor))
    par['park_x']=3.725;par['view_x']=4.475;par['park_y']=par['view_y']=2.59
    par['停靠位置']='X 3.725 m，Y 2.59 m，推回前整理线缆'
    for sy in (-1,1):
        y=sy*.318
        box('横脚',-.225,.225,y-.024,y+.024,.093,.128,dark,.011)
        for sx in (-1,1):
            x=sx*.185
            rod('脚轮轴套',(x,y,.073),(x,y,.101),.021,steel,18)
            for hand in (-1,1):
                yy=y+.016*hand
                box('轮叉',x-.022,x+.022,yy-.002,yy+.002,.035,.083,dark,.002)
                rod('铜轴盖',(x,y+hand*.018,.037),(x,y+hand*.022,.037),.011,brass,16)
            rod('脚轮',(x,y-.014,.037),(x,y+.014,.037),.0368,rubber,24)
            rod('轮芯',(x,y-.015,.037),(x,y+.015,.037),.023,steel,24)
            brake=box('制动踏板',x-.024,x+.024,y+.025*sy-.011,y+.025*sy+.011,.062,.072,steel,.003)
            brake.rotation_euler.y=sx*.28
            rod('刹车连杆',(x,y,.067),(x,y+.025*sy,.067),.005,dark)
    box('底架横梁',-.085,.012,-.333,.333,.104,.154,dark,.01)
    box('立柱',-.075,-.007,-.046,.046,.145,.995,dark,.015)
    box('伸缩套',-.078,-.004,-.049,.049,.69,.709,brass,.005)
    box('内柱',-.067,-.015,-.036,.036,.702,1.334,steel,.01)
    box('挂板',-.019,.022,-.164,.164,1.036,1.286,dark,.006)
    for s in (-1,1):
        box('安装臂',.016,.034,.126*s-.013,.126*s+.013,.99,1.33,steel,.005)
        for z in (1.008,1.31):
            rod('固定件',(.008,.126*s,z),(.017,.126*s,z),.006,dark)
    box('机身',.027,.062,-.395,.395,.875,1.259,dark,.017)
    box('窄边框',.053,.073,-.539,.539,.851,1.461,rubber,.007)
    box('熄屏玻璃',.072,.074,-.533,.533,.86,1.455,screen,.0008)
    box('下边压条',.073,.075,-.535,.535,.853,.858,steel)
    rod('待机灯',(.074,-.504,.855),(.076,-.504,.855),.0014,lamp)
    tube('束线',smoothpath([(.031,-.204,1.1),(-.036,-.183,1.02),(-.066,-.13,.9),(-.067,-.058,.851),(-.044,-.034,.841)],6,False),.004,rubber)
    for z in (.32,.5):
        box('背部绕线钩',-.112,-.071,-.013,.013,z,z+.014,steel,.005)
        box('防脱挡片',-.114,-.106,-.018,.018,z-.015,z+.033,dark,.003)
    for x in (-.086,-.095,-.103):
        tube('电源线收纳',[(x,.041*lp(cos(i*tau/32),.66),.415+.124*lp(sin(i*tau/32),.66)) for i in range(32)],.004,rubber,7,True)
    walk.append(('移动电视',4.22,4.73,2.05,3.13))

    g=group('日常餐桌')
    par=root(g,'石面单柱餐桌',(6.545,6.75,floor))
    turn('橄榄底盘',0,0,[(.297,0),(.305,.009),(.305,.019),(.296,.025),(.265,.028)],dark,.63,56)
    turn('收分台座',0,0,[(.257,.023),(.253,.058),(.224,.275),(.223,.429),(.256,.683),(.292,.699)],oak,.612,60)
    for i in range(44):
        a=i*tau/44
        tube('弧面木肋',[(r*cos(a),.612*r*sin(a),z) for r,z in [(.255,.035),(.225,.275),(.224,.429),(.257,.683)]],.0105,oak2,8)
    turn('台座铜脚',0,0,[(.268,.026),(.268,.042)],brass,.628,64)
    turn('承托',0,0,[(.29,.68),(.416,.699),(.416,.709)],nut,.595,54)
    turn('石面下嵌线',0,0,[(.676,.709),(.705,.719),(.705,.728)],brass,.564,72)
    turn('浅洞石椭圆桌面',0,0,[(.701,.717),(.721,.728),(.725,.735),(.725,.744),(.721,.748),(.709,.75)],trav,.41/.725,96)
    turn('高足果盘',0,0,[(.069,.75),(.064,.757),(.034,.774),(.036,.783),(.115,.801),(.151,.828),(.158,.839),(.151,.842),(.122,.823),(.057,.8)],ceramic,1,42)
    for j,(x,y,z) in enumerate([(-.06,-.033,.865),(.018,.061,.868),(.064,-.028,.86),(-.037,.025,.937)]):
        fruit=turn('鲜梨',x,y,[(.015,z-.047),(.044,z-.038),(.053,z-.016),(.051,z+.014),(.03,z+.04),(.021,z+.066),(.012,z+.069)],yellow if j!=1 else sage,1,18)
        rod('果柄',(x,y,z+.065),(x+.014,y+.006,z+.089),.0025,oak,7)
    walk.append(('椭圆餐桌',5.82,7.27,6.34,7.16))

    for north in (False,True):
        for ix,cx in enumerate((6.18,6.93)):
            cy=7.44 if north else 6.06
            idx=1+int(north)*2+ix
            par=root(g,'曲木餐椅 '+str(idx),(cx,cy,floor),pi if north else 0)
            for s in (-1,1):
                for f in (-1,1):
                    rod('外撇椅脚',(.205*s,.201*f,.007),(.165*s,.152*f,.389),[.013,.021],oak2,12)
                    rod('软脚垫',(.205*s,.201*f,.0),(.205*s,.201*f,.011),.013,rubber,12)
                rod('扶手前托',(.182*s,.11,.375),(.218*s,.123,.608),[.018,.015],oak2)
                rod('弧背外撑',(.16*s,-.151,.341),(.194*s,-.185,.704),[.017,.014],oak2)
            soft('底承木框',0,0,.39,.218,.207,.034,nut,.51,24,9)
            soft('软垫',0,0,.435,.216,.213,.046,piping,.563,32,12)
            tube('坐垫滚边',[(.214*lp(cos(i*tau/40),.56),.211*lp(sin(i*tau/40),.56),.441) for i in range(40)],.0027,cream,5,True)
            backpath=smoothpath([(-.218,.148,.603),(-.223,.021,.623),(-.219,-.112,.675),(-.172,-.191,.733),(0,-.223,.754),(.172,-.191,.733),(.219,-.112,.675),(.223,.021,.623),(.218,.148,.603)],5,False)
            def bentwood(pad):
                rings=[]
                for i,p in enumerate(backpath):
                    t=(backpath[min(i+1,len(backpath)-1)]-backpath[max(i-1,0)]).to_2d().normalized()
                    inward=Vector((-t.y,t.x,0))
                    w=exp(-((i-20)/7.6)**4);h=.018+w*.062
                    if pad and abs(i-20)>8:continue
                    f=min(1,(8.24-abs(i-20))*.55) if pad else min(1,(20.55-abs(i-20))*.65)
                    center=p+inward*(.022 if pad else 0)
                    rings.append([center+inward*(.017*f*lp(cos(j*tau/16),.73))+Vector((0,0,(h-.008*pad)*lp(sin(j*tau/16),.61)*f)) for j in range(16)])
                circles('软包靠背' if pad else '一体曲木靠背扶手',rings,piping if pad else oak2)
            bentwood(False);bentwood(True)
            walk.append(('餐椅'+str(idx),cx-.246,cx+.246,cy-.26,cy+.26))

    par=root(g,'浅绢吊灯',(6.545,6.75,0))
    turn('吸顶盘',0,0,[(.067,2.688),(.075,2.696),(.075,2.739)],dark)
    rod('吊杆',(0,0,1.789),(0,0,2.702),.005,dark)
    turn('灯冠',0,0,[(.058,1.796),(.049,1.824),(.019,1.836),(.014,1.873)],brass,1,32)
    turn('柔光片',0,0,[(.111,1.623),(.204,1.629),(.284,1.66),(.31,1.701),(.292,1.74),(.223,1.78),(.082,1.809)],lamp,.85,64)
    profile=[(.106,1.624),(.211,1.631),(.293,1.663),(.319,1.701),(.298,1.747),(.227,1.786),(.102,1.812),(.047,1.813)]
    circles('绢绸褶罩',[[(r*(1+.014*(i%2))*cos(i*tau/144),.85*r*(1+.014*(i%2))*sin(i*tau/144),z) for i in range(144)] for r,z in profile],lamp,False,False)
    for r,z in ((.111,1.623),(.323,1.702),(.053,1.813)):
        tube('灯罩压条',[(r*cos(i*tau/64),.85*r*sin(i*tau/64),z) for i in range(64)],.003,brass,7,True)
    return walk
