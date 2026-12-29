"""重开工程后对照结构与家具网格，只在内存读取。"""
import bpy,itertools
from mathutils import Vector
from mathutils.bvhtree import BVHTree
D=bpy.data
s=bpy.context.scene
g=next(c for c in s.collection.children if c.name.startswith('02_INTERIOR / 装修'))
graph=bpy.context.evaluated_depsgraph_get()
assert s.unit_settings.system=='METRIC' and s.unit_settings.scale_length==1
assert s.frame_current==19 and s.camera.name.startswith('CAM_IN_19')
shell=next(c for c in s.collection.children if c.name.startswith('01_ARCHITECTURE'))
assert shell.library and not shell.library.is_missing and shell.library.filepath.startswith('//')
assert not [obj for obj in D.objects if obj.is_missing]
print('关联主体',shell.library.filepath)
groups={}
def trace(o,key):
    obj=o.evaluated_get(graph);m=obj.to_mesh();m.calc_loop_triangles()
    vs,fs=groups.setdefault(key,([],[]))
    base=len(vs)
    vs.extend(obj.matrix_world@p.co for p in m.vertices)
    fs.extend(tuple(i+base for i in t.vertices) for t in m.loop_triangles)
    obj.to_mesh_clear()
for o in g.all_objects:
    if o.type!='MESH':continue
    parent=o
    while parent.parent:parent=parent.parent
    key=parent.get('占地') or o.users_collection[0].name[:2]
    if key=='书柜':key='01'
    if key=='书桌':key='03'
    if key=='脚凳':key='04'
    if key=='落地灯':key='06'
    if key=='05' and o.name.startswith(('织边','圆地毯','回纹')):continue
    trace(o,key)
trees={key:BVHTree.FromPolygons(v,f,all_triangles=True) for key,(v,f) in groups.items()}
for a,b in itertools.combinations(trees,2):
    hits=trees[a].overlap(trees[b])
    # 书本底面与搁板的接触在下方按实体包围盒复核。
    if hits and {a,b} != {'01','02'}:
        pts=[groups[a][0][i] for j,k in hits for i in groups[a][1][j]]
        print('网格交点待查',a,b,len(hits),[tuple(round(fn(p[i] for p in pts),4) for i in range(3)) for fn in [min,max]])
assert not trees['导演椅'].overlap(trees['03'])
for k in ('导演椅','休闲椅','03','04','06'):
    points=groups[k][0]
    print('距门轴最小值',k,round(min(((p.x-8.539)**2+(p.y-8.552)**2)**.5 for p in points),3))
    print('场景底标高',k,min(p.z for p in points))
for k in ('导演椅','休闲椅'):
    print('椅距桌面或桌脚',k,min(trees['03'].find_nearest(p)[3] for p in groups[k][0]))
# 工程的墙面采样和门洞上口
walls=[o for o in shell.all_objects if o.get('墙厚依据')]
for o in walls:trace(o,'shell')
tree=BVHTree.FromPolygons(*groups['shell'],all_triangles=True)
def distance(pt,d):
    return tree.ray_cast(Vector(pt),Vector(d))[3]
for i,size in enumerate([2.4,2.95]):
    p=(7.33,9.7,1.1 if i==0 else 2.43)
    axis=Vector((int(i==0),int(i==1),0))
    measured=distance(p,axis)+distance(p,-axis)
    print('墙面跨度',measured)
    assert abs(measured-size)<.0002
print('近邻和路径',len(s.objects))


# 书本正好落在搁板的共面接触单独复查。
def span(o):
    obj=o.evaluated_get(graph)
    pts=[obj.matrix_world@Vector(p) for p in obj.bound_box]
    return [(min(v[i] for v in pts),max(v[i] for v in pts)) for i in range(3)]
def solids(k):
    return [(o,span(o)) for o in g.all_objects if o.type=='MESH' and o.users_collection[0].name.startswith(k)]
def strict(a,b):
    return all(min(x1,y1)-max(x0,y0)>.0001 for (x0,x1),(y0,y1) in zip(a,b))
overlap=[]
shelf=solids('01')
for a,p in solids('02'):
    for b,q in shelf:
        if strict(p,q):overlap.append((a.name,b.name))
assert not overlap,overlap[:6]
print('已复核书柜与陈列的接触面')
