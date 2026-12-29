"""静奢书房软装。两把椅子以地面中心为原点，朝向局部 -Y。"""
import bpy
from math import cos, sin, pi, sqrt, copysign, hypot
from mathutils import Vector
from random import Random


def _material(name, color, rough, metallic=0, cloth=False):
    m = bpy.data.materials.new(name)
    m.diffuse_color = (*color, 1)
    m.metallic, m.roughness = metallic, rough
    if m.node_tree is None:
        m.use_nodes = True
    tree = m.node_tree
    p = tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value = (*color, 1)
    p.inputs['Metallic'].default_value = metallic
    p.inputs['Roughness'].default_value = rough
    if cloth:
        p.inputs['Sheen Weight'].default_value = .16
        noise = tree.nodes.new('ShaderNodeTexNoise')
        noise.location = (-580, -40)
        noise.inputs['Scale'].default_value = 205
        noise.inputs['Detail'].default_value = 2
        bump = tree.nodes.new('ShaderNodeBump')
        bump.location = (-280, -80)
        bump.inputs['Distance'].default_value = .0008
        bump.inputs['Strength'].default_value = .32
        tree.links.new(noise.outputs['Fac'], bump.inputs['Height'])
        tree.links.new(bump.outputs['Normal'], p.inputs['Normal'])
    return m


def _root(collection, name):
    o = bpy.data.objects.new(name, None)
    o.empty_display_size = .1
    collection.objects.link(o)
    return o


def _geo(root, name, verts, faces, mat, smooth=True):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.update()
    me.materials.append(mat)
    if smooth:
        me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    obj = bpy.data.objects.new(name, me)
    root.users_collection[0].objects.link(obj)
    obj.parent = root
    return obj


def _rod(parent, name, m, a, b, r, n=12):
    axis = (Vector(b) - Vector(a)).normalized()
    x = axis.orthogonal().normalized() * r
    y = axis.cross(x)
    verts = [Vector(k) + x*cos(2*pi*i/n) + y*sin(2*pi*i/n) for k in (a,b) for i in range(n)]
    faces = [(i, (i+1)%n, (i+1)%n+n, i+n) for i in range(n)]
    obj = _geo(parent,name,verts,faces+[tuple(range(n-1,-1,-1)),tuple(range(n,2*n))],m)
    for p in obj.data.polygons[-2:]:
        p.use_smooth = False


def _clip(poly, signed):
    clipped = []
    prev = poly[-1]
    d = signed(*prev[:2])
    for p in poly:
        e = signed(*p[:2])
        if (e < 0) != (d < 0):
            t = d / (d-e)
            clipped.append(tuple(a + t*(b-a) for a,b in zip(prev,p)))
        if e >= 0:
            clipped.append(p)
        d,prev = e,p
    return clipped


def _inlay(root, obj, uv, mat, spacing, seed):
    # 展布后生成不规则细嵌线，每个色块的边界都裁在面片内部。
    # 插值顶点与法线，避免线条穿过靠背和坐垫的圆角。
    rng = Random(seed)
    W,H = map(max,zip(*(p for face in uv for p in face)))
    sites = [((i+rng.uniform(.11,.89))*spacing, (j+rng.uniform(.11,.89))*spacing)
             for j in range(-1,int(H/spacing)+2) for i in range(-1,int(W/spacing)+2)]
    neighbors = []
    for i,(x,y) in enumerate(sites):
        edges = []
        for j,(u,v) in enumerate(sites):
            length = hypot(x-u,y-v)
            if 0 < length < spacing*2.7:
                a,b = (x-u)/length,(y-v)/length
                edges.append((a,b,-.5*((x+u)*a+(y+v)*b)))
        neighbors.append(edges)
    verts, faces = [], []
    mesh = obj.data
    for f in mesh.polygons:
        tri = [(*tex, mesh.vertices[i].co + .00048*mesh.vertices[i].normal) for tex,i in zip(uv[f.index],f.vertices)]
        x,y = (sum(p)/3 for p in zip(*[v[:2] for v in tri]))
        radius = max(hypot(u-x,v-y) for u,v,p in tri)
        d2 = [(u-x)**2+(v-y)**2 for u,v in sites]
        limit = (sqrt(min(d2))+2*radius)**2
        for k,d in enumerate(d2):
            if d > limit:
                continue
            poly, near = tri, []
            for a,b,c in neighbors[k]:
                sd = a*x+b*y+c
                if sd <= radius+.002:
                    poly = _clip(poly, lambda u,v: a*u+b*v+c)
                    if len(poly)<3:
                        break
                    near.append((a,b,c))
            if len(poly)<3:
                continue
            for a,b,c in near:
                edge = _clip(poly, lambda u,v: .0016-(a*u+b*v+c))
                if len(edge)>2:
                    a = edge[0][2]
                    for e,g in zip(edge[1:],edge[2:]):
                        b,c = e[2],g[2]
                        if (b-a).cross(c-a).length > max(1e-8,.001 * max((a-b).length_squared,(b-c).length_squared,(a-c).length_squared)):
                            faces.append((len(verts),len(verts)+1,len(verts)+2))
                            verts.extend((a,b,c))
    _geo(root,'咖色拼缝 · '+obj.name,verts,faces,mat,False)


def _grid(root, name, mat, M,N, point, flip=False):
    verts,uv,faces = [],[],[]
    for i in range(M+1):
        for j in range(N+1):
            p,t = point(i/M,j/N)
            verts.append(p)
            uv.append(t)
            if i and j:
                d = len(verts)-1
                a,b,c = d-N-2,d-1,d-N-1
                faces.extend(((a,c,d),(a,d,b)) if flip else ((a,b,d),(a,d,c)))
    # 缝合两个经线端点和极点，不输出面积为零的面。
    points,indices,unique,polys = [],[],{},{}
    for p in verts:
        key = tuple(round(c,6) for c in p)
        if key not in unique:
            unique[key] = len(points)
            points.append(p)
        indices.append(unique[key])
    for f in faces:
        tri = tuple(indices[i] for i in f)
        if len(set(tri))==3:
            polys[tri] = [uv[i] for i in f]
    return _geo(root,name,points,list(polys),mat),list(polys.values())


def _pow(v,e):
    return copysign(abs(v)**e,v)


def lounge(collection):
    o = _root(collection,'休闲椅 · 围合')
    wool = _material('羊毛圈绒 · 乳白',(.79,.665,.531),.77,cloth=True)
    flax = _material('亚麻 · 暖白',(.87,.812,.713),.8,cloth=True)
    seam = _material('刺绣 · 深茶',(.106,.038,.019),.83)
    foot = _material('休闲椅 · 黑胡桃',(.03,.017,.012),.42)

    def wrap(u,v):
        # 两臂呈半圆状收口，向后逐渐抬高。
        a = 2*u-1
        t = min(1,abs(a)/.82)
        cap = max(0,(abs(a)-.82)/.18)*pi/2
        angle = copysign(2.31*t,a)
        h = .504 + .236*max(0,cos(1.32*t*pi/2))**1.6
        q = (v*2-.5)*pi
        z = .5 + .5*_pow(sin(q),.7)*cos(cap)
        w = .076*_pow(cos(q),.7)*cos(cap)
        dx = .08*sin(cap)*copysign(1,a)
        x = (.175+.105*z + w)*sin(angle) + dx*cos(angle)*.46 + copysign(.046,a)*t**4
        y = (.186+.079*z + w)*cos(angle) - dx*sin(angle)*1.61
        return (x,y,.043 + (h-.043)*z), (1.37*u,.74+(1.48*(v-.5)-.084*sin(4*pi*v))*cos(cap))
    back,uv = _grid(o,'弧形扶背',wool,54,28,wrap,True)
    _inlay(o,back,uv,seam,.159,207)

    def cushion(name,mat,center,radii,tilt,exponent,pattern=False):
        def param(u,v):
            a = (2*u+.5)*pi
            b = (v-.5)*pi
            x = radii[0]*_pow(cos(a)*cos(b),exponent)
            y = radii[1]*_pow(sin(a)*cos(b),exponent)
            z = radii[2]*_pow(sin(b),exponent)
            p = (center[0]+x,center[1]+y*cos(tilt)-z*sin(tilt),center[2]+z*cos(tilt)+y*sin(tilt))
            # 底座沿环向展开，坐包由上方投影并根据曲率拉开立面。
            if pattern == 2:
                return p,(1.5*u,.2+z)
            scale = 1+.29*(1-z/radii[2])
            return p,(.42+x*scale,.42+y*scale)
        obj,uv = _grid(o,name,mat,36,16,param)
        if pattern:
            _inlay(o,obj,uv,seam,.175,31)
    _rod(o,'隐藏底盘',foot,(0,0,0),(0,0,.067),.194,36)
    cushion('软包底座',wool,(0,-.052,.168),(.212,.256,.133),0,.62,2)
    cushion('独立座包',wool,(0,-.077,.344),(.222,.243,.073),-.044,.58,True)
    cushion('小腰枕',flax,(.047,.115,.473),(.133,.055,.078),-.31,.68)
    return o


def director(collection):
    o = _root(collection,'导演椅 · 马鞍革')
    bronze = _material('折叠架 · 烟熏铬',(.192,.139,.109),.22,.83)
    brass = _material('轴头 · 香槟金',(.52,.295,.134),.24,.64)
    wood = _material('扶手 · 核桃木',(.114,.04,.014),.28)
    leather = _material('马鞍革 · 干邑',(.47,.223,.086),.4)
    trim = _material('马鞍革 · 皮边',(.225,.071,.021),.52)
    def bar(name,m,start,end,r,n=12):
        _rod(o,name,m,start,end,r,n)
    for side in (-1,1):
        x = side*.238
        bar('落地横脚',bronze,(x,-.232,.0148),(x,.232,.0148),.0148)
        bar('椅面撑杆',bronze,(x,-.235,.422),(x,.224,.422),.016)
        bar('胡桃木圆扶手',wood,(x,-.219,.638),(x,.202,.638),.017,16)
        for s in (-1,1):
            sy = .178*s
            bar('折叠腿',bronze,(x,sy+.011*side,.014),(-x,sy+.011*side,.422),.011)
            bar('扶手立柱',bronze,(x,sy,.418),(x,sy-.01,.636),.010)
            bar('脚箍',brass,(x,sy-.016,.0148),(x,sy+.016,.0148),.0148)
            bar('扶手嵌圈',brass,(x,sy-.022,.638),(x,sy+.004,.638),.0175)
            bar('横杆封盖',brass,(x,s*.218,.422),(x,s*(.229 if s>0 else .245),.422),.0175)
            bar('立柱铰钉',brass,(side*.245,sy,.422),(side*.26,sy,.422),.009)
        bar('折叠铰轴',brass,(0,side*.148,.218),(0,side*.208,.218),.015)
        bar('后背立杆',bronze,(x,.178,.426),(x,.229,.782),.012)
        bar('后背封口',brass,(x,.227,.773),(x,.231,.794),.013)

    def seat(u,v):
        a = 2*u-1
        return (.238*a,(v-.5)*.328,.436 - (.04-.005*cos(2*pi*v))*(1-a*a)),(u,v)
    def back(u,v):
        a = 2*u-1
        return (.238*a,.190+.038*v+.014*(1-a*a),.518+.276*v-.012*(1-a*a)),(u,v)
    for name,surface in [('鞍革吊座',seat),('鞍革椅背',back)]:
        obj,_ = _grid(o,name,leather,20,6,surface)
        mod = obj.modifiers.new('双层革','SOLIDIFY')
        mod.thickness = .007
        mod.offset = 0
        for i in range(20):
            for v in (0,1):
                bar('滚边',trim,surface(i/20,v)[0],surface((i+1)/20,v)[0],.004,8)
    for side in (-1,1):
        x = side*.238
        bar('包覆皮革',leather,(x,-.164,.422),(x,.164,.422),.018,16)
        bar('靠背包覆',leather,(x,.19,.518),(x,.228,.794),.015,16)
        bar('椅背扣',brass,(x,.226,.779),(x,.229,.7975),.0156,16)
        bar('皮革压边',trim,(side*.216,.197,.522),(side*.216,.236,.793),.0012,8)
    return o
