"""毛坯主体、室内机位和剖面。只读取同目录中的毫米值，完整构建见 web/README.md。"""
from pathlib import Path
import bpy, json, math, sys
from mathutils import Vector
from math import radians, hypot

HERE=Path(__file__).resolve().parent
# 修正版由本机构建传入与网页相同的参数。只在独立方案目录生成主体副本。
layout=json.loads(sys.argv[sys.argv.index('--sample-02')+1]) if '--sample-02' in sys.argv else {}
lobby=layout.get('lobby')
DEST=(HERE.parent/'designs/02-delivery' if layout else HERE)/'shell.blend'
DEST.parent.mkdir(exist_ok=True)
if DEST.exists():
    raise FileExistsError(DEST)
M=json.loads((HERE/'dimensions.json').read_text(encoding='utf8'))
if len(M)!=106 or not all(type(value) is int and 0<=value<20000 for value in M.values()):
    raise ValueError('请检查户型参数的数量及毫米值')
# 手工对齐的轮廓与控制尺寸要一起修订，防止只改变标注。
expected=[(1600,1500),(4950,8300),(2500,2950),(2400,2950),(2800,3250),(3200,3700),
          (3600,4100),(2300,1900),(1750,1700),(1050,1700),(3650,1300)]
for i,pair in enumerate(expected,1):
    axes=[(key,M[key]) for key in ('R%02d-X'%i,'R%02d-Y'%i)]
    assert [x[1] for x in axes]==list(pair),(i,axes,"Review the hand-aligned wall grid and labels.")
Z=M['H04']
assert Z>=2400 and [M["T0"+str(i)] for i in range(1,5)]==[200,100,200,200]
# 变更控制尺寸后需复核墙网和阳台折点，不做整体缩放。
assert [M['P-X'],M['P-Y'],M['R12-1'],M['R12-2'],M['R12-3'],M['R12-4'],M['R12-5'],M['R12-6']]==[12850,11550,8300,1750,2250,2100,600,950]
bpy.ops.wm.read_factory_settings(use_empty=True)
D=bpy.data
S=bpy.context.scene;S.name='01  全屋鸟瞰'
INS=D.scenes.new('02  室内漫游')
PLAN=D.scenes.new('03  户型平面')
def linkgroup(name,*parents):
    coll=D.collections.new(name)
    for p in parents:p.children.link(coll)
    return coll
arch=linkgroup('01_ARCHITECTURE  /  毛坯房主体',S.collection,INS.collection)
walls=linkgroup('01  墙体与门窗洞口',arch)
floors=linkgroup('02  楼板与地面',arch)
frames=linkgroup('03  窗框与窗台  [暂估]',arch)
sashes=linkgroup('04  玻璃  [暂估]',arch)
door=linkgroup('05  入户门与推拉门框  [暂估]',arch)
rail=linkgroup('06  阳台栏杆与设备区  [暂估]',arch)
other=linkgroup('07  下侧阳台封窗及隔断  [待核]',arch)
ceil=linkgroup('08  顶板  /  仅室内',INS.collection)
studio=linkgroup('99_HELPERS  /  展示底面',S.collection)
lighting=linkgroup('03_LIGHTING  /  日光示意',S.collection,INS.collection)
cam1=linkgroup('04_CAMERAS  /  全屋',S.collection)
cam2=linkgroup('04_CAMERAS  /  人眼视高',INS.collection)
notation=linkgroup('05_MEASUREMENTS  /  水平剖面',PLAN.collection)
def node(nt,t,at=None):
    n=nt.nodes.new(t)
    if at:n.location=at
    return n
def shader(name,color,rough=.65,metal=0,grain=0):
    m=D.materials.new(name)
    m.diffuse_color=(*color,1)
    if m.node_tree is None:
        m.use_nodes = True
    nt=m.node_tree; p=nt.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value=(*color,1)
    p.inputs['Roughness'].default_value=rough;p.inputs['Metallic'].default_value=metal
    if grain:
        tc=node(nt,'ShaderNodeTexCoord',(-1150,120))
        noise=node(nt,'ShaderNodeTexNoise',(-925,150));noise.inputs['Scale'].default_value=2.5;noise.inputs['Detail'].default_value=7;noise.inputs['Roughness'].default_value=.72
        nt.links.new(tc.outputs['Object'],noise.inputs['Vector'])
        ramp=node(nt,'ShaderNodeValToRGB',(-680,200))
        for e,k,pos in zip(ramp.color_ramp.elements,(1-grain,1+grain),(.23,.77)):
            e.color=(*[t*k for t in color],1);e.position=pos
        nt.links.new(noise.outputs['Fac'],ramp.inputs[0]);nt.links.new(ramp.outputs['Color'],p.inputs['Base Color'])
        fine=node(nt,'ShaderNodeTexNoise',(-925,-190));fine.inputs['Scale'].default_value=155;fine.inputs['Detail'].default_value=4
        nt.links.new(tc.outputs['Object'],fine.inputs['Vector'])
        bump=node(nt,'ShaderNodeBump',(-390,-180));bump.inputs['Strength'].default_value=.26;bump.inputs['Distance'].default_value=.003
        nt.links.new(fine.outputs['Fac'],bump.inputs['Height']);nt.links.new(bump.outputs[0],p.inputs['Normal'])
    return m
def emit(name,rgb):
    m=D.materials.new(name)
    if m.node_tree is None:
        m.use_nodes = True
    m.diffuse_color=(*rgb,1)
    nt=m.node_tree;nt.nodes.clear();e=node(nt,'ShaderNodeEmission');e.inputs[0].default_value=(*rgb,1)
    nt.links.new(e.outputs[0],node(nt,'ShaderNodeOutputMaterial',(240,0)).inputs[0])
    return m
mat_wall=shader('水泥砂浆  /  自然灰白',(.605,.588,.545),.87,0,.155)
mat_cap=shader('墙顶切面',(.77,.758,.721),.78)
mat_con=shader('水泥找平层',(.334,.317,.285),.78,0,.27)
mat_ext=shader('室外水泥',(.27,.29,.297),.81,0,.23)
bathmat=shader('湿区基层',(.22,.248,.245),.87,0,.21)
base_mat=shader('混凝土楼板',(.21,.21,.198),.82,0,.21)
alu=shader('阳极氧化深灰铝',(.048,.064,.078),.31,.48)
seal=shader('压条',(.014,.019,.022),.54)
steel=shader('门锁五金',(.38,.396,.396),.26,.82)
wood=shader('入户门  /  深铜灰',(.144,.109,.077),.46,.24)
sill_mat=shader('预制窗台',(.485,.465,.424),.62,0,.095)
terrace=shader('栏杆',(.072,.101,.122),.34,.45)
bgmat=shader('仅展示  /  暖白底面',(.728,.73,.72),.92)
glass=D.materials.new('无色玻璃  /  日光透射')
if glass.node_tree is None:
    glass.use_nodes = True
glass.diffuse_color=(.54,.75,.8,.2)
nt=glass.node_tree; nt.nodes.clear()
tr=node(nt,'ShaderNodeBsdfTransparent',(-250,90));tr.inputs[0].default_value=(.899,.963,.978,1)
gl=node(nt,'ShaderNodeBsdfAnisotropic',(-250,-95));gl.inputs['Roughness'].default_value=.1
mix=node(nt,'ShaderNodeMixShader');mix.inputs[0].default_value=.055
nt.links.new(tr.outputs[0],mix.inputs[1]);nt.links.new(gl.outputs[0],mix.inputs[2]);nt.links.new(mix.outputs[0],node(nt,'ShaderNodeOutputMaterial',(220,0)).inputs[0])
# Work in millimetres. Each solid is local to its centroid and keeps unit scale.
def solid(n,points,z0,z1,m,c,bev=0,meta=None,top=None):
    assert z0<z1 and len(points)>=3,(n,z0,z1)
    p=list(points)
    area=sum(x*v-u*y for (x,y),(u,v) in zip(p,p[1:]+p[:1]))
    if area<0:p.reverse()
    assert area!=0,n
    ox=sum(x for x,y in p)/len(p);oy=sum(y for x,y in p)/len(p);oz=(z0+z1)*.5
    verts=[((x-ox)/1000,(y-oy)/1000,(z-oz)/1000) for z in (z0,z1) for x,y in p]
    t=len(p)
    faces=[tuple(reversed(range(t))),tuple(range(t,2*t))]+[(i,(i+1)%t,(i+1)%t+t,i+t) for i in range(t)]
    me=D.meshes.new(n);me.from_pydata(verts,[],faces);me.update()
    o=D.objects.new(n,me);c.objects.link(o);o.location=(ox/1000,oy/1000,oz/1000);me.materials.append(m)
    if top:
        me.materials.append(top);me.polygons[1].material_index=1
    if bev:
        b=o.modifiers.new('细倒角','BEVEL');b.width=bev/1000;b.segments=3;b.limit_method='ANGLE';b.harden_normals=True
    if meta:
        for k,v in meta.items():o[k]=v
    return o
def box(n,x1,x2,y1,y2,z0,z1,m,c,bev=0,meta=None,top=None):
    assert x2>x1 and y2>y1,(n,x1,x2,y1,y2)
    return solid(n,[(x1,y1),(x2,y1),(x2,y2),(x1,y2)],z0,z1,m,c,bev,meta,top)
foot=[(-100,-100),(12950,-100),(12950,800),(12800,800),(12800,6400),(12000,6400),(12000,11650),(3500,11650),(3500,8400),(3650,8400),(3650,6400),(1950,6400),(1950,5400),(-100,5400)]
deck=[(1350,10600),(3500,10600),(3500,11650),(11900,11650),(11900,13300),(3600,13300),(3600,12700),(1350,12700)]
solid('结构底板  [图3轮廓]',foot,-M['H02']-20,-20,base_mat,floors,3)
solid('室内顶板  [H04]',foot,Z,Z+M['H02'],mat_wall,ceil,1)
solid('上一层阳台板  [暂估]',deck,Z,Z+M['H02'],mat_ext,ceil,1)
def rectangle(x1,x2,y1,y2):return [(x1,y1),(x2,y1),(x2,y2),(x1,y2)]
roomdata=[
('R01','玄关',rectangle(2150,3750,4700,6200),0),
('R02','客餐厅',[(3850,100),(8800,100),(8800,7000),(8900,7000),(8900,8100),(8800,8100),(8800,8400),(3850,8400),(3850,6200),(3750,6200),(3750,5000),(3850,5000),(3850,3200),(3400,3200),(3400,1300),(3850,1300)],0),
('R03','厨房',[(3700,8600),(3850,8600),(3850,8500),(6200,8500),(6200,11450),(3700,11450)],-M['H09']),
('R04','书房',rectangle(6400,8800,8500,11450),0),
('R05','上侧次卧',rectangle(9000,11800,8200,11450),0),
('R06','下侧次卧',[(100,1500),(3300,1500),(3300,3300),(3650,3300),(3650,4500),(1950,4500),(1950,5200),(100,5200)],0),
('R07','主卧',[(9000,100),(12600,100),(12600,4200),(10200,4200),(10200,6200),(9000,6200)],0),
('R08','主卫',rectangle(10300,12600,4300,6200),-M['H06']),
('R09','客卫',rectangle(10050,11800,6400,8100),-M['H06']),
('R10','洗漱区',rectangle(8900,9950,6400,8100),0),
('R11','下侧阳台',[(100,100),(3750,100),(3750,1200),(3300,1200),(3300,1400),(100,1400)],-M['H07']),
('R12','上侧连续阳台',deck,-M['H08'])]
if lobby:
    roomdata.append(('R13','门厅与电梯间',lobby['floor'],0))
for id,name,p,z in roomdata:
    m=mat_ext if id in ['R11','R12'] else bathmat if id in ['R08','R09'] else mat_con
    o=solid(id+'  '+name,p,-150 if id=='R12' else -20,z,m,floors,0,{'空间编号':id,'依据':'图1 主段及折段' if id=='R12' else '图3 室内标线','标高为暂估 mm':z})
    if id=='R13':o['依据']='整层图公共门厅与单户图拼合，按厅面接平，待复尺'
# grid, start/end along the wall, two faces, openings in local grid coordinates
CUTS={};SECTIONS=[]
def wall(label,axis,lo,hi,a,b,cuts=(),col=None):
    col=col or walls
    def piece(n,x,y,bot,up):
        if y<=x or up<=bot:return
        dims=(x,y,a,b) if axis=='X' else (a,b,x,y)
        o=box(n,*dims,bot,up,mat_wall,col,1.65,{'定位':'F3 图示分段或局部推算','墙厚依据':'暂估，非承重判定'},mat_cap if up==Z else None)
        SECTIONS.append([*dims,bot,up,o.name])
    start=lo
    for key,offset in cuts:
        length=M[key+'-W'];end=offset+length
        s=M.get(key+'-S',0);head=s+M[key+'-H']
        assert offset>=start and end<=hi and 0<=s<head<=Z,(label,key,start,offset,end,hi)
        piece(label+'  墙段',start,offset,-20,Z)
        if s:piece(key+'  窗下墙',offset,end,-20,s)
        piece(key+'  洞口上方',offset,end,head,Z)
        CUTS[key]=(axis,offset,end,a,b,s,head)
        if not s:
            dims=(offset,end,a,b) if axis=='X' else (a,b,offset,end)
            box(key+'  门口地面',*dims,-20,0,mat_con,floors,0)
        start=end
    piece(label+'  墙段',start,hi,-20,Z)
def H(label,x1,x2,y1,y2,cuts=(),col=None):wall(label,'X',x1,x2,y1,y2,cuts,col)
def V(label,y1,y2,x1,x2,cuts=(),col=None):wall(label,'Y',y1,y2,x1,x2,cuts,col)
def left(key,x):return x+M[key+'-X']
def down(key,y):return y-M[key+'-X']-M[key+'-W']
# 仅调整当前进程的洞口表。落地窗沿用客厅的竖向尺寸，次卧新移门沿用书房的双轨门。
upper='W02'
if layout.get('fullBalcony'):
    M['W07-S'],M['W07-H']=M['W03-S'],M['W03-H']
if layout.get('bedroomSlider'):
    upper='D12'
    M['D12-W'],M['D12-H']=M['D11-W'],M['D11-H']
court=layout.get('courtWindow')
if court:
    assert 12000<=court['at']<court['at']+court['width']<=12600
    M['W05-W']=court['width']
    for key in ('W05','W06'):
        head=M[key+'-S']+M[key+'-H']
        M[key+'-S']=layout['bathSill']
        M[key+'-H']=head-layout['bathSill']
sliders=('D10','D11','D12')
H('上侧外墙',3500,12000,11450,11650,[('W01',left('W01',3700)),('D11',left('D11',6400)),(upper,left('W02',9000))])
V('厨房外墙',8500,11450,3500,3700)
H('厨房局部折角',3700,3850,8500,8600)
V('厨房 / 书房',8500,11450,6200,6400)
V('书房 / 次卧',8100,11450,8800,9000)
if layout.get('openStudy'):
    H('餐区上墙',3500,6400,8400,8500,[('D02',left('D02',3700))])
    box('书房入口补平',6400,8800,8400,8500,-20,0,mat_con,floors)
else:
    H('餐区上墙',3500,8800,8400,8500,[('D02',left('D02',3700)),('D03',left('D03',6400))])
V('上侧次卧及客卫外墙',6400,11450,11800,12000,[('W06',down('W06',8100))])
H('上侧次卧下墙',9000,11800,8100,8200,[('D04',left('D04',9000))])
V('客卫 / 干区',6400,8100,9950,10050,[('D08',down('D08',8100))])
V('洗漱区矮柜旁墙',6400,7000,8800,8900)
H('双卫之间',8800,12800,6200,6400,[('W05',court['at'])] if court else [])
V('主卧 / 客厅',100,6200,8800,9000,[('D06',down('D06',6200))])
V('主卫及主卧右侧',800,6200,12600,12800,[] if court else [('W05',down('W05',6200))])
H('主卫下墙',10200,12600,4200,4300)
V('主卫左墙',4300,6200,10200,10300,[('D07',down('D07',6200))])
V('飘窗右侧',100,800,12750,12950)
H('飘窗转折',12600,12750,700,800)
box('飘窗侧边补边',12600,12750,100,700,-20,0,mat_con,floors)
H('主卧飘窗外墙',8800,12950,-100,100,[('W04',left('W04',9000))])
box('R07  飘窗台座  [估]',9000,12750,100,100+M['B04'],0,M['B05']-24,mat_wall,frames,1)
box('R07  飘窗台板  [估]',9000,12750,100,110+M['B04'],M['B05']-24,M['B05'],sill_mat,frames,2)
# Left entry, television recess and small balcony
V('餐区左侧',6400,8400,3650,3850)
H('入户外墙',1950,3850,6200,6400,[('D01',left('D01',2150))])
V('玄关左墙',5400,6200,1950,2150)
H('下侧次卧外墙',-100,2150,5200,5400)
V('玄关折角',4700,5200,1950,2150)
H('玄关下墙',1950,3850,4500,4700)
V('玄关短墙',4700,5000,3750,3850)
V('次卧入口',3300,4500,3650,3850,[('D05',down('D05',4500))])
H('电视墙上折角',3300,3850,3200,3300)
V('电视墙退进',1300,3200,3300,3400)
H('电视墙下折角',3300,3850,1200,1300)
V('阳台侧门',100,1200,3750,3850,[('D09',down('D09',1200))])
V('左侧外墙',100,5200,-100,100)
H('次卧 / 阳台隔断',100,3300,1400,1500,[('D10',left('D10',100))],other)
H('下侧阳台窗',-100,3850,-100,100,[('W07',left('W07',100))],other)
H('客厅主窗',3850,8800,-100,100,[('W03',left('W03',3850))])

# 门外使用与本机网页相同的构件表。沿用厨房、玄关和次卧原墙，公区楼板不压入户内。
if lobby:
    public=linkgroup('09  门厅与电梯间  [估]',arch)
    solid('门厅结构板',lobby['slab'],-M['H02']-20,-20,base_mat,public)
    solid('门厅顶板',lobby['slab'],Z,Z+M['H02'],mat_wall,ceil)
    surfaces={'wall':mat_wall,'door':wood,'slab':base_mat,'steel':steel,'frame':alu,'seal':seal}
    for name,kind,x,X,y,Y,z,t,barrier in lobby['parts']:
        structure=kind=='wall' and t==Z
        obj=box('公区  '+name,x,X,y,Y,z,t,surfaces[kind],public,0 if t-z<2 else 1,
                {'依据':'整层图定位，墙厚、门洞与分格暂估'},mat_cap if structure else None)
        if structure or barrier:
            SECTIONS.append([x,X,y,Y,z,t,obj.name])

# Window and entry details. Fittings are indicative, interiors remain raw.
def pivot(n,loc,c):
    o=D.objects.new(n,None);c.objects.link(o);o.location=Vector(loc)/1000;o.empty_display_size=.075
    return o
def fit(k):
    axis,lo,hi,a,b,bot,up=CUTS[k]
    mid=(a+b)/2;w=hi-lo
    col=other if k in ['W07','D10'] else frames if k.startswith('W') else door
    def part(desc,l,r,d0,d1,s,t,m=alu,group=None,bevel=1,par=None):
        dim=(lo+l,lo+r,mid+d0,mid+d1) if axis=='X' else (mid+d0,mid+d1,lo+l,lo+r)
        obj=box(k+'  '+desc,*dim,s,t,m,group or col,bevel,{'洞口编号':k,'依据':'尺寸表暂估'})
        if par:
            obj.location-=par.location;obj.parent=par
        if m==glass:
            obj.display_type='WIRE';obj.visible_shadow=False
        return obj
    def lite(l,r,d,s,t,par=None):
        part('玻璃',l,r,d-4,d+4,s,t,glass,other if col==other else sashes,0,par)
    if k.startswith('W'):
        n={'W01':2,'W02':3,'W03':4,'W04':3,'W05':1,'W06':1,'W07':4 if layout.get('fullBalcony') else 3}[k]
        part('下框',0,w,-45,45,bot,bot+54)
        part('上框',0,w,-45,45,up-51,up)
        for l,r in [(0,46),(w-46,w)]:part('边框',l,r,-45,45,bot+54,up-51)
        if k!='W04':
            dx=(-120,-45) if k in ('W01','W02','W05','W06') else (45,120)
            part('窗台',0,w,*dx,bot-4,bot+22,sill_mat,bevel=2)
        divs=[0,w]
        if n==2:divs.insert(1,w/2)
        if n==3:divs=[0,w*.255,w*.745,w]
        if n==4:divs=[0,790,w*.5,w-790,w]
        for x in divs[1:-1]:part('中梃',x-24,x+24,-43,43,bot+54,up-51)
        for i,(xx,yy) in enumerate(zip(divs,divs[1:])):
            l,r=xx+(46 if xx==0 else 24),yy-(46 if yy==w else 24)
            s,t=bot+54,up-51
            if (n==4 or k=='W04') and i in (0,n-1):
                part('横梃',l,r,-42,42,895,933)
                lite(l,r,0,s,895);s=933
            if i==0 or i==n-1:
                for x in (l,r-21):part('扇框',x,x+21,-36,36,s,t)
                for y in (s,t-21):part('扇框',l+21,r-21,-36,36,y,y+21)
                l+=21;r-=21;s+=21;t-=21
                q=1 if k in ('W03','W04','W07') else -1
                u=r+8 if i==0 else l-8
                part('窗执手',u-9,u+9,min(q*35,q*80),max(q*35,q*80),s+420,s+450)
                part('窗执手',u-9,u+9,min(q*70,q*85),max(q*70,q*85),s+305,s+450)
            lite(l,r,0,s,t)
        return
    for x in [0,w-48]:part('门框',x,x+48,-48,48,bot,up)
    part('上框',48,w-48,-48,48,up-48,up)
    part('门槛',48,w-48,-45,45,bot,bot+12)
    if k=='D01':
        for j,(l,r) in enumerate([(50,368),(372,w-50)]):
            outward=j and layout.get('openEntry')
            par=pivot('D01  '+('主门扇' if j else '副门扇')+'  [轴位估]',(lo+(r if j else l),mid+(33 if outward else -35),0),col)
            part('防盗门',l,r,-33,33,14,up-50,wood,par=par)
            for x in [l+26,r-28]:part('门扇收口',x,x+2,-35,-33,18,up-54,seal,par=par)
            if j:
                for fa in [-1,1]:
                    def lock(n,l,r,d1,d2,z1,z2,m):
                        part(n,l,r,min(fa*d1,fa*d2),max(fa*d1,fa*d2),z1,z2,m,bevel=2,par=par)
                    lock('锁面板',402,462,33,52,864,1160,alu)
                    lock('把手颈',423,441,52,100,995,1015,steel)
                    lock('把手',423,550,96,114,995,1015,steel)
                    lock('猫眼',743,767,32,41,1490,1514,steel)
                if outward:par.rotation_euler.z=-math.pi/2
    elif k in sliders:
        # Both sliding panels stacked to one side so the opening remains passable.
        for j,d in enumerate((-21,21)):
            l=50+j*25;r=w*.5+12+j*25
            par=pivot(k+'  推拉扇 '+str(1+j)+'  [沿 X 移动]',(lo+l,mid+d,12),col)
            for x in [l,r-40]:part('竖边',x,x+40,d-17,d+17,12,up-48,par=par)
            for s,t in [(12,66),(up-90,up-48)]:part('横边',l+40,r-40,d-17,d+17,s,t,par=par)
            lite(l+40,r-40,d,66,up-90,par)
for key in CUTS:
    if key.startswith('W') or key in ('D01','D09') or key in sliders:fit(key)
guard=[(3500,10650),(1400,10650),(1400,12650),(3650,12650),(3650,13250),(11850,13250),(11850,11650)]
def span(n,p,q,depth,base,top,m,c,bev=0):
    x,y=p;u,v=q;r=depth/2
    return box(n,min(x,u)-r,max(x,u)+r,min(y,v)-r,max(y,v)+r,base,top,m,c,bev)
z0=-M['H08'];zt=z0+M['B01']
for p,q in zip(guard,guard[1:]):
    span('R12  扶手',p,q,56,zt-42,zt,terrace,rail,4)
    span('R12  下横杆',p,q,26,z0+79,z0+106,terrace,rail,2)
    length=hypot(p[0]-q[0],p[1]-q[1]);n=math.ceil(length/1175)
    cells=math.ceil(length/n/113)
    for j in range(0,n*cells):
        t=j/(n*cells);x=p[0]+(q[0]-p[0])*t;y=p[1]+(q[1]-p[1])*t
        if j==0 and p==guard[0]:x-=23
        if j%cells==0:box('R12  立柱',x-21,x+21,y-21,y+21,z0,zt-42,terrace,rail,2)
        else:box('R12  竖杆',x-8,x+8,y-8,y+8,z0+106,zt-42,terrace,rail,1)
box('R12  端柱',11829,11871,11651,11693,z0,zt-42,terrace,rail,2)
box('R12  设备平台  [暂估预留]',1450,1450+M['B06'],12600-M['B07'],12600,z0,z0+120,base_mat,rail,3)
box('展示地台  /  不计入建筑',-120000,120000,-120000,120000,-250,-159,bgmat,studio)

def setup(sc,width,height,brightness,exposure=0,samples=40,technical=False):
    sc.unit_settings.system='METRIC';sc.unit_settings.length_unit='METERS';sc.unit_settings.scale_length=1
    world=D.worlds.new('光照 / '+sc.name)
    if world.node_tree is None:
        world.use_nodes = True
    sc.world=world
    bg=world.node_tree.nodes['Background']
    bg.inputs[0].default_value=(1,1,1,1) if technical else (.84,.899,1,1)
    bg.inputs[1].default_value=brightness
    sc.render.engine='CYCLES'
    sc.cycles.samples=samples;sc.cycles.max_bounces=7
    sc.cycles.diffuse_bounces=5;sc.cycles.transparent_max_bounces=12
    sc.cycles.use_denoising=not technical;sc.cycles.use_adaptive_sampling=not technical
    sc.cycles.adaptive_threshold=.025
    sc.cycles.sample_clamp_indirect=6
    sc.render.resolution_x=width;sc.render.resolution_y=height;sc.render.resolution_percentage=100
    sc.render.image_settings.file_format='PNG';sc.render.image_settings.color_mode='RGB'
    sc.render.film_transparent=False;sc.render.filepath='//../../renders/previews/shell/'+sc.name[:2]+'-'
    sc.view_settings.view_transform='Standard' if technical else 'AgX'
    if not technical:sc.view_settings.look='AgX - Medium High Contrast'
    sc.view_settings.exposure=exposure
    sc.frame_start=sc.frame_end=1
setup(S,1860,1700,.73,.12,40)
setup(INS,1760,1100,2.05,1.47,64)
setup(PLAN,2040,2160,1,0,24,True)
PLAN.cycles.pixel_filter_type='BOX'
sun=D.lights.new('示意日光  /  非实测朝向','SUN');sun.energy=3.15;sun.angle=radians(6.5);sun.color=(1,.902,.77)
source=D.objects.new(sun.name,sun);lighting.objects.link(source)
source.location=(12,-2,12);source.rotation_euler=Vector((-4.8,7.8,-9.5)).to_track_quat('-Z','Y').to_euler()
def camera(name,loc,collection,sc,ortho=None,aim=None,lens=20):
    data=D.cameras.new(name);ob=D.objects.new(name,data);collection.objects.link(ob)
    ob.location=loc;ob.rotation_euler=(Vector(aim)-Vector(loc)).to_track_quat('-Z','Y').to_euler() if aim else (0,0,0)
    data.clip_start=.025;data.clip_end=300;data.lens=lens;data.passepartout_alpha=.95
    if ortho:data.type='ORTHO';data.ortho_scale=ortho
    else:data.display_size=.18
    if not sc.camera:sc.camera=ob
    return ob
def axo(name,delta):
    q=Vector(delta).to_track_quat('Z','Y')
    outline=foot+(lobby['slab'] if lobby else [])
    coords=[q.inverted()@Vector((x*.001,y*.001,z)) for x,y in outline+deck for z in [0,1.2 if (x,y) in deck and (x,y) not in foot else 2.8]]
    lo=Vector([min(c[t] for c in coords) for t in range(3)])
    hi=Vector([max(c[t] for c in coords) for t in range(3)])
    center=q@((lo+hi)*.5)
    scale=max(hi.x-lo.x,(hi.y-lo.y)*S.render.resolution_x/S.render.resolution_y)*1.105
    ob=camera(name,center+q@Vector((0,0,32)),cam1,S,scale)
    ob.rotation_euler=q.to_euler()
    return ob
def bind(sc,cam,i,title):
    sc.timeline_markers.new(title,frame=i).camera=cam
    sc.frame_end=i
    if i==1:sc.camera=cam
hero=axo('CAM_01  左入户 · 全景',(6.6,-16,27.5))
bind(S,hero,1,'全屋')
bind(S,axo('CAM_02  反向看入户',(-12,18,24)),2,'反向')
cx=4.55 if lobby else 6.425
bind(S,camera('CAM_03  正俯视',(cx,6.61,30),cam1,S,18.65 if lobby else 16.05),3,'俯视')
walk=[
    ('餐厅看客厅',(4.58,7.78,1.58),(6.88,.4,1.3),20),
    ('客厅看餐厅',(8.13,.83,1.58),(5.76,7.71,1.32),19),
    ('玄关向内',(2.54,5.82,1.56),(6.82,4.79,1.4),18),
    ('主卧看飘窗',(9.39,3.93,1.56),(10.95,.5,1.27),18),
    ('书房看阳台',(8.44,8.74,1.56),(7.46,11.41,1.37),18),
    ('上侧阳台看折角',(11.42,12.8,1.56),(3.8,12.16,1.32),21),
    ('厨房',(3.99,8.85,1.54),(5.36,11.26,1.18),17),
    ('上侧次卧',(11.49,8.54,1.56),(10.05,11.1,1.32),17),
    ('下侧次卧',(3.17,4.18,1.56),(1.43,1.52,1.2),17),
    ('主卫',(10.52,4.57,1.55),(12.21,5.69,1.22),16),
    ('洗漱区看客卫',(8.59,7.73,1.55),(11.1,7.37,1.23),18),
    ('下侧阳台',(3.43,.43,1.55),(.5,.84,1.27),17)]
if lobby:walk.extend(lobby['views'])
for i,(name,loc,aim,lens) in enumerate(walk,1):
    cam=camera('CAM_IN_%02d  '%i+name,loc,cam2,INS,aim=aim,lens=lens)
    bind(INS,cam,i,name)
S['说明']='第1帧全景，第2帧反向，第3帧俯视。02 场景带顶板。'
INS['说明']=f'帧 1 至 {len(walk)} 切换机位。日光为示意，朝向待核。'
PLAN['说明']='生成时的水平剖面快照。门窗和高度均暂估。模型修改后需更新剖面。'
arch['基准']='图3室内 + 图1上阳台  /  未实测'
arch['坐标']='X 右，Y 图上，Z 向上。Z=0 厅面，北向待核。'
arch['参数']='dimensions.json · 毫米，交付前暂估'
if layout:
    arch['基准']='样板 02 · 屋主标注修正，洞口尺寸暂估'
    arch['参数']=json.dumps(layout,ensure_ascii=False)
    arch['坐标']='X 向东，Y 向北，Z 向上。Z=0 厅面，主卫北窗朝背阴天井。'
def view_init():
    bpy.context.window.scene=S
    for sc in [S,INS,PLAN]:
        sc.frame_set(1)
    for screen in D.screens:
        for area in screen.areas:
            if area.type!='VIEW_3D':continue
            space=area.spaces.active
            space.overlay.show_overlays=False;space.show_gizmo=True
            space.shading.light='STUDIO';space.shading.color_type='MATERIAL'
            space.shading.show_cavity=True;space.shading.cavity_type='BOTH'
            space.shading.curvature_ridge_factor=1.2;space.shading.curvature_valley_factor=1.3
            space.shading.show_shadows=False;space.shading.show_object_outline=False
            space.lens=21;space.clip_start=.018
            space.use_local_camera=False;space.camera=hero
            rv=space.region_3d;rv.view_rotation=hero.rotation_euler.to_quaternion()
            rv.view_location=(6.425,6.6,.95);rv.view_distance=12.5
            rv.view_perspective='CAMERA';rv.view_camera_zoom=-3
    bpy.context.view_layer.update()

# Snapshot section. Labels are converted to geometry, no external font resource needed.
def ink(name,value):
    def linear(v):return ((v+.055)/1.055)**2.4 if v>.04045 else v/12.92
    return emit('图例 / '+name,[linear(int(value[i:i+2],16)/255) for i in (0,2,4)])
slate=ink('墙体','283840');fg=ink('文字','1B3338');sub=ink('标注','3D6064')
accent=ink('入口','C05832');dim=ink('细线','78989B');paper=ink('纸张','FAFAF7')
roomcolor=ink('房间','F1EBE2');common=ink('公区','F9F1DE')
wet=ink('湿区','DFEDF1');outside=ink('阳台','DCEBE3');guide=ink('玻璃','52828B')
box('图纸背景',-6000 if lobby else -4500,18000,-4800 if lobby else -4000,17000,-60,-55,paper,notation)
for key,name,poly,z in roomdata:
    col=common if key in ('R01','R02') else wet if key in ('R08','R09','R10','R13') else outside if key in ('R11','R12') else roomcolor
    solid(key+'  平面范围',poly,-10,0,col,notation)
box('飘窗平面',9000,12750,100,700,0,3,wet,notation)
if layout.get('openStudy'):box('书房入口平面',6400,8800,8400,8500,-10,0,common,notation)
for x1,x2,y1,y2,z1,z2,name in SECTIONS:
    if z1<=1100<z2:box('截面  '+name,x1,x2,y1,y2,10,20,slate,notation)
for p,q in zip(guard,guard[1:]):span('栏杆',p,q,52,10,18,guide,notation)
def line(p,q,thick=14,m=dim,z=30,group=notation):
    x,y=p;u,v=q;r=thick/2/hypot(x-u,y-v);a=(v-y)*r;b=(x-u)*r
    solid('线',[(x+a,y+b),(u+a,v+b),(u-a,v-b),(x-a,y-b)],z,z+1,m,group)
def path(points,width=12,m=dim,z=30):
    for a,b in zip(points,points[1:]):line(a,b,width,m,z)
for key,(ax,l,r,a,b,s,t) in CUTS.items():
    def xy(x,y):return (x,y) if ax=='X' else (y,x)
    if key.startswith('W'):
        for f in (-32,32):line(xy(l,(a+b)/2+f),xy(r,(a+b)/2+f),18,guide)
        for u in [l+10,r-10]:line(xy(u,a),xy(u,b),20,guide)
    else:
        solid('门口  '+key,[xy(l,a),xy(r,a),xy(r,b),xy(l,b)],-10,0,roomcolor,notation)
        if key in sliders:
            for j in (0,1):line(xy(l+32*j,(a+b)/2-23+46*j),xy((l+r)/2+32*j,(a+b)/2-23+46*j),30,guide)
        if key=='D01':
            if layout.get('openEntry'):
                line((l,6300),(l+368,6300),62,accent)
                line((r-83,6333),(r-83,7111),66,accent)
            else:line(xy(l,(a+b)/2),xy(r,(a+b)/2),62,accent)
bpy.context.window.scene=PLAN
# 只用 Blender 内置字形，房间编号与中文空间名称可在场景集合中对照。
textobjs=[]
def label(txt,x,y,w,h,m=fg,align='CENTER'):
    cu=D.curves.new('标注','FONT');cu.body=txt;cu.align_x=align;cu.align_y='CENTER'
    ob=D.objects.new(txt,cu);notation.objects.link(ob)
    ob.location=(x/1000,y/1000,.06);cu.materials.append(m)
    textobjs.append((ob,w,h))
labels=[(2920,5470,920),(6275,4800,1550),(4980,10050,1320),(7600,10050,1380),
        (10400,10050,1410),(1700,3290,1490),(10810,2510,1450),(11450,5300,1290),
        (10910,7310,1240),(9410,7220,810),(1740,835,1480),(7470,12540,2260)]
for j,(x,y,w) in enumerate(labels,1):
    key='R%02d'%j
    width,height=[M[key+'-'+axis] for axis in ('XY' if j<12 else '12')]
    label(key,x,y+60,w,276 if j!=2 else 370)
    label(f'{width} x {height}',x,y-283,w,168,sub)
label('R12',2460,11750,1000,245);label('2250 x 2100',2460,11420,1420,168,sub)
label('W04',10860,390,1400,184,sub);label('D11',7520,11870,1500,154,sub)
if 'D12' in CUTS:label('D12',10150,11870,1500,154,sub)
label('D01',2850,7470,1280,280,accent)
line((2850,7170),(2850,6750),38,accent)
solid('入户箭头',[(2710,6800),(2990,6800),(2850,6580)],32,34,accent,notation)
if lobby:
    label('R13',0,7060,1000,266)
    for name,kind,x,X,y,Y,*_ in lobby['parts']:
        if name.endswith('停靠面'):
            line((x,y),(X,Y),19,dim)
            line((x,Y),(X,y),19,dim)
tx,ty=(-3730,2320) if lobby else (-65,8300)
label('PLAN2HOME',tx,ty+1570,2850,195,sub,'LEFT')
label('Floor plan',tx,ty+950,2900,446,fg,'LEFT')
label('Estimated dimensions (mm)',tx,ty+380,2800,205,sub,'LEFT')
line((tx,ty),(tx+3135,ty),19,sub)
for y,left,right in [(-475,0,12850),(13690,1350,11900)]:
    mid=(left+right)/2
    line((left,y),(mid-570,y),13);line((mid+570,y),(right,y),13)
    for end in (left,right):line((end,y-92),(end,y+92),15)
    label(str(right-left),mid,y,1020,196,sub)
for j in range(3):
    x=9740+j*1000
    box('比例尺',x,x+1000,-1320,-1230,2,5,slate if j!=1 else dim,notation)
    label(str(j),x,-1030,520,165,sub)
label('3 m',12740,-1030,540,165,sub)
dg=bpy.context.evaluated_depsgraph_get();dg.update()
for o,w,h in textobjs:
    me=D.meshes.new_from_object(o.evaluated_get(dg))
    f=min(w/max(1,o.dimensions.x*1000),h/max(1,o.dimensions.y*1000))
    for v in me.vertices:v.co*=f
    new=D.objects.new('图注  '+o.name,me);notation.objects.link(new);new.location=o.location
    bpy.data.objects.remove(o,do_unlink=True)
for f in list(D.curves):
    if not f.users:D.curves.remove(f)
camera('CAM_PLAN  剖面标注',(cx,6.165,30),notation,PLAN,20.0 if lobby else 16.27)
view_init()
note=D.texts.new('使用说明.txt')
note.write('Plan2Home  |  交付前毛坯房\n\n切换窗口顶部的场景，数字为时间轴帧号。\n01  第1帧全景  /  第2帧背面  /  第3帧俯视\n02  带天花板的室内机位\n'+'\n'.join(f'{j:02d}  {v[0]}' for j,v in enumerate(walk,1))+'\n03  水平剖面静态快照\n\n数字键盘0进出相机。F12出图。原图方向未旋转，净高、门窗、墙厚及栏杆均暂估。主体与顶板独立，02与01共享主体。')
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(DEST),compress=True)
print('Saved',len(CUTS),'openings',len(SECTIONS),'sections',flush=True)
