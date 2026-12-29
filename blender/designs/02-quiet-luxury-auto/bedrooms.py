"""02 静奢auto · 卧室软装。以米为单位，沿用交付方案的原柜、墙体、面板和窗。"""
import bpy
from math import cos,sin,pi,tau,exp,copysign,radians
from mathutils import Vector

def build(parent):
    D=bpy.data
    collisions=[]
    def block(name,x,X,y,Y):
        collisions.append((name,x,X,y,Y))
    def section(n,root=parent):
        c=D.collections.new(n)
        root.children.link(c)
        return c
    def mesh(name,v,f,m,bevel=0,smooth=False,origin=None):
        data=D.meshes.new(name)
        obj=D.objects.new(name,data)
        collection.objects.link(obj)
        center=Vector(origin) if origin is not None else sum(map(Vector,v),Vector())/len(v)
        data.from_pydata([Vector(p)-center for p in v],[],f)
        data.materials.append(m);data.update()
        obj.location=center
        if smooth:
            for poly in data.polygons:poly.use_smooth=True
        if bevel:
            mod=obj.modifiers.new('温润收边','BEVEL');mod.width=bevel
            mod.segments=3;mod.harden_normals=True
        return obj
    def box(n,x,X,y,Y,z,Z,m,b=.0015):
        assert x<X and y<Y and z<Z,n
        v=[(u,w,h) for h in (z,Z) for u,w in ((x,y),(X,y),(X,Y),(x,Y))]
        return mesh(n,v,[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],m,b)
    def prism(n,ring,z,Z,m,b=0):
        v=[(x,y,h) for h in (z,Z) for x,y in ring];k=len(ring)
        return mesh(n,v,[tuple(reversed(range(k))),tuple(range(k,2*k))]+
                    [(j,(j+1)%k,k+(j+1)%k,k+j) for j in range(k)],m,b)
    def rounded(n,x,X,y,Y,z,Z,r,m,b=.003):
        ring=[(u+r*cos(i*pi/2+j*pi/12),w+r*sin(i*pi/2+j*pi/12)) for i,(u,w) in
              enumerate(((X-r,Y-r),(x+r,Y-r),(x+r,y+r),(X-r,y+r))) for j in range(7)]
        return prism(n,ring,z,Z,m,b)
    def lathe(n,x,y,profile,m,N=30):
        v=[(x+r*cos(tau*i/N),y+r*sin(tau*i/N),z) for r,z in profile for i in range(N)]
        k=len(v)
        f=[(j+i,j+(i+1)%N,j+N+(i+1)%N,j+N+i) for j in range(0,k-N,N) for i in range(N)]
        o=mesh(n,v,f+[tuple(reversed(range(N))),tuple(range(k-N,k))],m,smooth=True)
        for p in list(o.data.polygons)[-2:]:p.use_smooth=False
        for e in o.data.edges:
            if max(e.vertices)<N or min(e.vertices)>=k-N:e.use_edge_sharp=True
        return o
    def disc(n,x,y,r,z,Z,m,N=32):
        return lathe(n,x,y,[(r,z),(r,Z)],m,N)
    def tone(n,color,style='plain',rough=.48,metal=0,glow=0):
        rgb=tuple(((c/255.+.055)/1.055)**2.4 for c in bytes.fromhex(color))
        m=D.materials.new('卧室 · '+n);m.diffuse_color=(*rgb,1);m['style']=style
        if m.node_tree is None:
            m.use_nodes = True
        nt=m.node_tree
        p=next(q for q in nt.nodes if q.type=='BSDF_PRINCIPLED')
        p.inputs['Base Color'].default_value=m.diffuse_color
        p.inputs['Roughness'].default_value=rough
        p.inputs['Metallic'].default_value=metal
        if glow:
            p.inputs['Emission Color'].default_value=m.diffuse_color
            p.inputs['Emission Strength'].default_value=glow
        if style in ('wool','linen','wood','grain','art'):
            def node(t,x,y):
                nd=nt.nodes.new('ShaderNode'+t);nd.location=(x,y);return nd
            tex=node('TexCoord',-1150,0);vec=node('VectorMath',-950,0);vec.operation='MULTIPLY'
            nt.links.new(tex.outputs['Object'],vec.inputs[0])
            isWood=style in ('wood','grain')
            vec.inputs[1].default_value={'wool':(156,156,155),'linen':(242,242,235),'grain':(2.3,38,32),
                     'wood':(36,38,1.9),'art':(23,22,19)}[style]
            noise=node('TexNoise',-732,0);nt.links.new(vec.outputs[0],noise.inputs['Vector'])
            noise.inputs['Scale'].default_value=1.27;noise.inputs['Roughness'].default_value=.57
            noise.inputs['Detail'].default_value=4
            if isWood:noise.inputs['Distortion'].default_value=.28
            ramp=node('ValToRGB',-496,18)
            amp=.35 if isWood else (.27 if style=='art' else .14)
            for e,h,a in zip(ramp.color_ramp.elements,[.33,.67],[1-amp,1+amp]):
                e.position=h;e.color=(*[min(1,t*a) for t in rgb],1)
            nt.links.new(noise.outputs['Fac'],ramp.inputs[0])
            nt.links.new(ramp.outputs[0],p.inputs['Base Color'])
            bump=node('Bump',-242,-231)
            bump.inputs['Strength'].default_value=.27;bump.inputs['Distance'].default_value=.002 if style=='wool' else .00059
            nt.links.new(noise.outputs['Fac'],bump.inputs['Height']);nt.links.new(bump.outputs[0],p.inputs['Normal'])
            if style in ('linen','wool'):
                p.inputs['Sheen Weight'].default_value=.16
        return m
    mist=tone('浅烟橡木','937760','wood',.41)
    mocha=tone('胡桃木','694632','grain',.37)
    oak=tone('蜂蜜浅橡','cfab7e','grain',.42)
    oak_vertical=tone('蜂蜜竖纹','cfab7e','wood',.42)
    milk=tone('奶釉','f0e4ce','plain',.33)
    shadow=tone('青铜','443125','plain',.32,.58)
    brass=tone('拉丝金','bb8f57','plain',.29,.72)
    glow=tone('暖色阅读灯','ffc47e','lamp',.41,0,3.2)
    snow=tone('柔白水洗棉','faf5eb','linen',.8)
    oatmeal=tone('燕麦原织','d6bd9e','linen',.8)
    linen=tone('亚麻帘','b29f8d','linen',.82)
    smoke=tone('烟杏灯芯绒','aa8f76','wool',.8)
    blue=tone('青灰','6d8181','linen',.8)
    deep=tone('石青','435250','linen',.8)
    clay=tone('赭石','a15f3f','wool',.81)
    orange=tone('杏子果酱','e9a267','wool',.78)
    sage=tone('雾绿色','aac2a7','linen',.79)
    leaf=tone('蕨绿','688670','art',.78)
    paper=tone('米色纸','ece0c8','art',.74)
    tan=tone('干草褐','b28867','art',.74)
    def sgn(t,e):return copysign(abs(t)**e,t)
    def puff(n,pos,dim,m,rot=(0.,0.,0.),e=.46,crush=.01,N=28,M=14):
        # 近侧边的细褶，枕面有松弛，避免将所有软包简化成圆角硬块。
        v=[];f=[];A,B,C=(d/2 for d in dim)
        for j in range(1,M):
            phi=pi*(j/M-.5)
            for i in range(N):
                theta=i*tau/N
                u=sgn(cos(theta)*cos(phi),e);w=sgn(sin(theta)*cos(phi),e)
                h=sgn(sin(phi),e)
                fold=crush*(.56*sin(15*w+8*u)+.33*sin(18*u-5*w)+.2*sin(37*w))*max(abs(w),abs(u))**2
                v.append((u*A,w*B,h*C+fold))
                if j>1:
                    a=(j-2)*N
                    f.append((a+i,a+(i+1)%N,a+(i+1)%N+N,a+i+N))
        k=len(v);v.extend([(0,0,-C),(0,0,C)])
        for i in range(N):
            f.append((k,(i+1)%N,i));f.append((k+1,k-N+i,k-N+(i+1)%N))
        o=mesh(n,v,f,m,smooth=True,origin=(0,0,0))
        o.location=pos;o.rotation_euler=tuple(radians(q) for q in rot)
        return o
    def canvas(n,x,y,z,W,H,d,child=False):
        # 居中，贴于 x 平面的装裱画，d 取法向。
        def rect(n,y0,y1,z0,z1,t,T,m,b=.001):
            return box(n,*sorted((x+d*t,x+d*T)),y+y0*W,y+y1*W,z+z0*H,z+z1*H,m,b)
        def patch(n,pts,m,depth):
            if sum(a*b0-a0*b for (a,b),(a0,b0) in zip(pts,pts[1:]+pts[:1]))*d<0:pts=pts[::-1]
            return mesh(n,[(x+d*depth,y+a*W,z+b*H) for a,b in pts],[tuple(range(len(pts)))],m)
        def sun(a,b,r,t,m):
            patch('日轮',[(a+cos(k*tau/42)*r*H/W,b+sin(k*tau/42)*r) for k in range(42)],m,t)
        rect(n,-.5,.5,-.5,.5,0,.025,oak if child else mocha,.004)
        rect('装裱纸',-.481,.481,-.47,.47,.025,.027,milk)
        rect('细纹画芯',-.43,.43,-.396,.396,.027,.029,paper)
        if not child:
            if W<.6:
                sun(0,.074,.224,.031,tan)
                patch('陶罐剪影',[(-.21,-.31),(-.27,-.155),(-.193,-.039),(-.07,.013),(-.07,.114),(.07,.114),(.07,.013),(.193,-.039),(.27,-.155),(.21,-.31)],deep,.032)
                return
            # 横幅纸本 · 夜渡。水色的宽窄与漂浮感，避免重复客厅的拼贴。
            for j,(color,top) in enumerate([(tan,.104),(blue,-.061),(deep,-.218)]):
                pts=[(-.43,-.394),(.43,-.394)]
                pts+=[(.43-k*.86/67,top+.062*sin(k*.085+j*.68)+.047*cos(k*.17+j)+.006*sin(k*2.14)) for k in range(68)]
                patch('纸本水痕',pts,color,.031+.001*j)
            for k in range(11):
                a=.048+.06*cos(k*4.54);b=.015+.021*sin(k*1.328)
                u=.192-.061*cos(k*5.172);v=-.082-.021*k
                patch('水光',[(u-a,v),(u+a,v+.002),(u+a*.58,v+.005),(u-.48*a,v+.006)],milk,.035+.0001*k)
            patch('一叶舟',[(-.283,.023),(-.134,.042),(-.162,-.015),(-.244,-.019)],mocha,.036)
            patch('帆',[(-.217,.047),(-.223,.311),(-.144,.055)],milk,.037)
            patch('帆影',[(-.224,.045),(-.227,.265),(-.274,.052)],clay,.037)
            return
        sun(.206,.132,.151,.031,orange if child else clay)
        for j,(color,top) in enumerate([(sage if child else tan,.043),(leaf if child else blue,-.101),(orange if child else deep,-.188)]):
            pts=[(-.43,-.394),(.43,-.394)]
            pts+=[(.43-k*.86/39,top+.084*sin(k*.123+j*1.81)+.035*cos(k*.23+j)) for k in range(40)]
            patch('叠山',pts,color,.032+.001*j)
        for i in range(3):
            u=-.16+.073*i;w=.105+.053*(i%2)+.03*i
            patch('飞鸟',[(u-.024,w),(u,w-.038),(u+.023,w+.012),(u,w-.017)],deep,.036)
    def curtain(n,x,X,y,z,Z,folds,depth,m):
        v=[];f=[];N=folds*8;M=9
        for j in range(M+1):
            t=j/M
            for i in range(N+1):
                q=i/N
                a=q*folds*tau+.26*sin(12*q+2*t)+.16*cos(17*q+4*t)
                v.append((x+(X-x)*q,y+depth*(sin(a)+.12*sin(2*a)),z+t*(Z-z)+.007*(1-t)*sin(a+1)))
                if i and j:
                    s=len(v)-1;f.append((s-N-2,s-N-1,s,s-1))
        return mesh(n,v,f,m,smooth=True)
    def book(n,x,y,z,w,d,h,m,twist=0):
        a=box(n,x-w/2,x+w/2,y-d/2,y+d/2,z,z+h,m,.0018)
        a.rotation_euler.z=twist
        return a
    def blanket(n,foot,sign,y,width,length,height,drape,base,turn,accent,master):
        # 以床尾到枕头为经向；左右边与床尾通过四分之一圆弧自然垂下。
        def roll(q,r=.067):
            if q>=0:return q,0.
            a=min(pi*.5,-q/r)
            return -r*sin(a),r*(1-cos(a))+max(0.,-q-r*pi*.5)
        def point(s,t,extra=0.,offset=0.):
            along,dropX=roll(s)
            w=width*.5
            side,dropY=roll(w-abs(t))
            h=height-max(dropX,dropY)-.2*min(dropX,dropY)
            edge=max(dropY,dropX)
            d=.016*sin(s*5.2+.7*t)+.012*cos(s*9.1-2.5*t)+.009*sin(t*11+s*1.4)
            d+=.006*sin(s*17+t*14)+.004*sin(t*22-11*s*s)
            d+=.016*cos(t*14.-s*8.)*exp(-((s-.87)/.28)**2)
            ruffle=.007*sin(22*s+21*t)+.012*cos(19*t-4*s)
            return (foot+sign*(along+dropX*ruffle*5+offset),
                    y+copysign(w-side+dropY*(ruffle+.3*d)*5,t),h+d+extra)
        def grid(name,fn,U,V,m):
            vv=[fn(i/U,j/V) for i in range(U+1) for j in range(V+1)]
            ff=[]
            for i in range(U):
                for j in range(V):
                    a=i*(V+1)+j
                    face=(a,a+V+1,a+V+2,a+1)
                    ff.append(face if sign>0 else face[::-1])
            return mesh(name,vv,ff,m,smooth=True)
        w=width/2
        def fold(u,v):
            t=(v*2-1)*(w+drape)
            s=-drape*1.12+u*(length+drape*1.12)+.024*sin(8*t+1)*u
            return point(s,t)
        quilt=grid(n,fold,53,80,base)
        thick=quilt.modifiers.new('棉被蓬松度','SOLIDIFY');thick.thickness=.028;thick.offset=-1
        def edge(u,v):
            t=(v*2-1)*(w+drape-.008)
            s=length-.236+.247*u+.02*sin(8*t+1)
            return point(s,t,.013+.011*sin(pi*u))
        q=grid('被头翻边',edge,7,42,turn)
        thick=q.modifiers.new('反折','SOLIDIFY');thick.thickness=.023;thick.offset=-1
        # 床尾毯向一侧轻斜。滚边与长短间隔流苏叠置。
        a=.14 if master else .09
        b=.53 if master else .4
        def runner(u,v,up=0.):
            t=(v*2-1)*(w+drape+.059)
            s=a+u*(b-a)+.054*sin(2*t)-.024*cos(4*t)
            # 在圆弧处让搭毯随表面法向偏移，避免下垂段穿入棉被。
            gap=.022+up+.004*sin(22*u+2*t)+.002*cos(11*t+1.5*u)
            bend=min(pi*.5,max(0.,(abs(t)-w)/.067))
            X,Y,Z=point(s,t,gap*cos(bend))
            return X,Y+copysign(gap*sin(bend),t),Z
        q=grid('斜铺床尾针织毯',runner,25,116,accent)
        thick=q.modifiers.new('毯边','SOLIDIFY');thick.thickness=.015;thick.offset=-1
        for k in (.036,.078,.906,.952):
            grid('撞色细纹',lambda u,v:runner(k+.012*u,v,.0028),1,116,oatmeal if master else snow)
        vv=[];ff=[]
        for j in range(44):
            for side in [0,1]:
                a0=.012+.0222*j
                for t in [0,1]:
                    for s in [0,1]:
                        x0,y0,z0=runner(a0+.008*s,side)
                        vv.append((x0+.004*t*sin(j),y0+(side-.5)*.013*t,z0-(.035+.006*cos(j))*t))
                k=len(vv);ff.append((k-4,k-3,k-1,k-2))
        mesh('短流苏',vv,ff,accent)


    def reading_lamp(y):
        # 纤细灯臂和乳白锥形灯罩，下口有独立的扩散片。
        box('青铜壁座',12.513,12.546,y-.036,y+.036,1.105,1.252,shadow,.006)
        box('横臂',12.35,12.514,y-.009,y+.009,1.198,1.215,brass,.004)
        disc('铜接头',12.357,y,.023,1.17,1.225,shadow,18)
        lathe('阅读灯罩',12.357,y,[(.077,1.09),(.079,1.093),(.048,1.172),(.042,1.18)],milk)
        disc('窄金边',12.357,y,.077,1.086,1.09,brass)
        disc('独立柔光',12.357,y,.069,1.083,1.086,glow)
    collection=section('R07 主卧 · 烟木与青灰')
    block('主卧床',10.39,12.51,1.26,2.92)
    rounded('内收基座',10.528,12.46,1.369,2.811,.006,.173,.052,mocha)
    rounded('烟木外框',10.39,12.51,1.26,2.92,.162,.311,.062,mist,.012)
    rounded('床垫包边',10.429,12.397,1.289,2.891,.305,.497,.066,snow,.026)
    box('靠背内衬',12.46,12.51,1.278,2.902,.31,.946,mist,.024)
    for side in [-1,1]:
        y=2.09+side*.406
        puff('低矮织物靠背',(12.435,y,.643),(.133,.805,.71),smoke,e=.25,crush=.001)
        puff('亚麻大枕',(12.251,y,.709),(.193,.732,.515),oatmeal,(1.,13.,-4*side),.55,.018)
        puff('棉枕',(12.08,y,.644),(.289,.713,.391),snow,(-5*side,24.,2*side),.59,.017)
    puff('青灰腰枕',(11.84,2.137,.696),(.225,.837,.281),blue,(-1,14,-5),.55,.009)
    puff('绒面小靠枕',(11.76,1.717,.71),(.179,.336,.348),deep,(11,19,3),.57,.009)
    blanket('自然垂落的水洗棉被',10.472,1,2.09,1.513,1.445,.552,.175,snow,oatmeal,clay,True)
    canvas('《暮山》',12.54,2.09,1.677,1.287,.592,-1)
    for y,Y in [(.85,1.205),(2.97,3.15)]:
        rounded('悬挑托板',12.274,12.545,y,Y,.496,.532,.026,mocha)
        box('壁挂支座',12.483,12.545,y+.05,Y-.05,.445,.496,shadow,.004)
        reading_lamp((y+Y)/2)
        block('主卧窗侧托板' if y<2 else '主卧柜侧托板',12.274,12.545,y,Y)
    book('床头书',12.404,1.035,.532,.158,.227,.026,tan,.083)
    book('床头书',12.408,1.035,.558,.155,.208,.019,paper,-.049)
    disc('杯垫',12.382,3.063,.059,.532,.538,brass)
    lathe('水杯',12.382,3.063,[(.029,.538),(.036,.543),(.041,.633),(.038,.6335),(.035,.55)],milk)
    for x,X in [(9.103,9.588),(12.023,12.461)]:
        curtain('烟杏遮光帘',x,X,.379,.488,2.526,7,.064,linen)
        curtain('棉白纱帘',x,X+.342 if x<10 else X,.25,.483,2.519,9,.037,snow)
    curtain('棉白纱帘',11.744,12.023,.25,.483,2.519,4,.037,snow)
    box('双轨',9.086,12.501,.221,.405,2.518,2.544,milk)
    puff('飘窗薄坐垫',(10.77,.494,.50714),(1.794,.387,.081),oatmeal,e=.26,crush=.002)
    puff('小软靠',(10.176,.4,.67),(.437,.173,.381),blue,(12,-5,-11),.52,.012)

    collection=section('R06 下侧次卧 · 雾绿与杏色')
    block('儿童低床',.16,2.18,2.30,3.34)
    rounded('低床内收底座',.276,2.091,2.35,3.29,.006,.114,.035,mist)
    rounded('蜂蜜色橡木床围',.16,2.18,2.30,3.34,.109,.211,.05,oak,.011)
    rounded('棉白床垫',.228,2.146,2.326,3.314,.208,.336,.038,snow,.011)
    # 低床背后留出插座所需间隙，拱板两侧向下延伸固定。
    for y in [2.336,3.304]:
        box('拱背立柱',.162,.209,y-.021,y+.021,.207,.517,oak,.008)
    arch=[(2.307,.397),(3.333,.397),(3.333,.52)]+[
        (2.82+.513*cos(i*pi/38),.52+.282*sin(i*pi/38)) for i in range(1,39)]
    arc=prism('轻拱床背',arch,.161,.208,oak,.009)
    def orient(o):
        # 将局部 XY 截面旋入 YZ 平面。
        c=o.location.copy();o.location=(c.z,c.x,c.y);o.rotation_euler=(pi/2,0,pi/2)
    orient(arc)
    puff('晨雾靠枕',(.365,2.841,.495),(.23,.746,.403),sage,(0,-17,-4),.54,.012)
    puff('棉枕',(.559,2.811,.453),(.282,.632,.245),snow,(3,-12,1),.57,.014)
    puff('圆形抱枕',(.69,3.028,.513),(.15,.285,.285),orange,(6,-16,-9),.91,.004)
    blanket('小床棉被',2.106,-1,2.82,.892,1.355,.395,.136,snow,sage,orange,False)
    canvas('《迎着太阳》',.104,2.819,1.348,.675,.51,1,True)


    # 书箱位于 D10 左侧实墙内，书脊朝向地垫。右侧推拉扇留空。
    block('儿童绘本箱',.18,.78,1.57,1.94)
    box('低书箱底板',.18,.78,1.57,1.94,.058,.088,oak,.006)
    for x in [.186,.738]:
        box('圆边书箱侧板',x,x+.036,1.577,1.935,.007,.398,oak_vertical,.009)
    box('书箱靠背',.221,.739,1.57,1.597,.085,.392,oak,.006)
    box('前挡',.222,.738,1.909,1.934,.088,.167,sage,.007)
    box('分隔',.222,.738,1.746,1.765,.088,.259,oak,.007)
    box('后排搁板',.222,.738,1.597,1.746,.196,.218,oak)
    for j,(y,z) in enumerate([(1.671,.218),(1.835,.089)]):
        x=.24 if j else .226
        for i,m in enumerate([sage,orange,paper,leaf,milk,tan,deep,orange,paper,sage,leaf,blue]):
            w=.02+.023*abs(sin(4*i+j))
            h=.171+.092*abs(cos(13*i+j))
            book('绘本书脊',x+w/2,y,z,w,.135,h,m)
            if i%3!=0:
                box('烫金书签',x+.003,x+w-.003,y+.0675,y+.0685,z+h-.041,z+h-.036,milk,0)
            x+=w+.003
    disc('杏边游戏垫',1.457,1.941,.35,.006,.016,orange,52)
    disc('棉麻坐席',1.457,1.941,.331,.016,.019,oatmeal,52)
    block('儿童软坐垫',1.358,1.882,1.628,2.152)
    lathe('圆形雾绿地垫',1.62,1.89,[(.183,.019),(.238,.026),(.258,.045),(.262,.076),
         (.256,.108),(.222,.127),(.161,.134),(.054,.134),(.026,.127)],sage,48)
    disc('杏色包扣',1.62,1.89,.026,.126,.134,orange,18)
    disc('米白滚边',1.62,1.89,.263,.072,.078,milk,48)
    curtain('棉麻开帘',.811,1.123,1.572,.033,2.527,6,.04,oatmeal)
    curtain('棉麻开帘',3.205,3.279,1.563,.033,2.527,3,.034,oatmeal)
    box('帘轨',.807,3.288,1.551,1.592,2.523,2.544,milk)

    collection=section('R05 上侧次卧 · 素墙留空')
    block('活动矮柜',11.36,11.76,9.,10.08)
    for x in (11.435,11.687):
        for y in (9.077,10.003):
            lathe('橡木柜脚',x,y,[(.021,.006),(.03,.124)],mist,16)
    box('矮柜箱体',11.393,11.755,9.008,10.072,.119,.66,mist,.006)
    box('矮柜台面',11.36,11.76,9.,10.08,.66,.691,oak,.008)
    for y in [9.01,9.541]:
        box('浅橡门板',11.367,11.393,y,y+.528,.126,.653,oak_vertical,.005)
        Y=y+.489 if y<9.5 else y+.039
        box('内嵌拉手',11.361,11.369,Y-.004,Y+.004,.36,.544,mocha,.002)
    canvas('搁置画框',11.729,9.391,.905,.419,.428,-1)
    book('画册',11.526,9.354,.691,.17,.258,.035,sage,.04)
    book('画册',11.526,9.358,.726,.161,.213,.021,paper,-.047)
    lathe('哑光陶瓶',11.529,9.837,[(.062,.691),(.085,.709),(.09,.747),(.079,.786),(.041,.827),
          (.034,.868),(.033,.909),(.028,.909),(.027,.841)],milk)
    for x,X in [(9.032,9.437),(11.023,11.521)]:
        curtain('基础布帘',x,X,11.204,.032,2.531,7,.05,oatmeal)
    for x,X in [(9.05,9.623),(10.849,11.424)]:
        curtain('薄纱',x,X,11.298,.027,2.526,7,.034,snow)
    box('帘轨',9.026,11.537,11.184,11.327,2.526,2.544,milk)
    return collisions
