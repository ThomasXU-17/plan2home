"""重开工程后对照结构与家具网格，只在内存读取。"""
import bpy,itertools,json
from mathutils import Vector
from mathutils.bvhtree import BVHTree
D=bpy.data
s=bpy.context.scene
g=next(c for c in s.collection.children if c.name.startswith('02_INTERIOR / 02 静奢auto'))
graph=bpy.context.evaluated_depsgraph_get()
assert s.unit_settings.system=='METRIC' and s.unit_settings.scale_length==1
assert s.frame_current==1 and s.camera.name.startswith('CAM_IN_01')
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
walls=[o for o in shell.all_objects if o.get('墙厚依据')]
for o in walls:trace(o,'shell')
tree=BVHTree.FromPolygons(*groups['shell'],all_triangles=True)
def distance(pt,d):
    return tree.ray_cast(Vector(pt),Vector(d))[3]

for p,expected in [((7.33,9.7,2.43),(2.4,2.95)),((10.98,2.18,2.44),(3.6,4.1)),((1.566,3.04,2.43),(3.2,3.7)),((10.567,10,2.42),(2.8,3.25))]:
    for i in range(2):
        a=Vector((int(i==0),int(i==1),0))
        n=distance(p,a);m=distance(p,-a)
        assert n is not None and m is not None and abs(n+m-expected[i])<.0002,(p,i,n,m)
    print('已核对墙面跨度',*expected,'米')
def span(o):
    obj=o.evaluated_get(graph)
    pts=[obj.matrix_world@Vector(p) for p in obj.bound_box]
    return [(min(v[i] for v in pts),max(v[i] for v in pts)) for i in range(3)]
def strict(a,b):
    return all(min(x1,y1)-max(x0,y0)>.0009 for (x0,x1),(y0,y1) in zip(a,b))
trees={}
def bvh(o):
    if o not in trees:
        trace(o,o);trees[o]=BVHTree.FromPolygons(*groups.pop(o),all_triangles=True)
    return trees[o]
auto={o:span(o) for o in g.all_objects if o.type in ('CURVE','MESH')}
fixed={o:span(o) for o in s.objects if o.type in ('CURVE','MESH') and o not in auto and not o.hide_render}
print('检查模型',len(auto),len(fixed))
over=[]
for a,p in auto.items():
    for b,q in fixed.items():
        if strict(p,q) and bvh(a).overlap(bvh(b)):
            over.append((a.name,b.name,[round(min(X,Y)-max(x,y),4) for (x,X),(y,Y) in zip(p,q)]))
print('交叉数量',len(over))
for v in over[:40]:print('检查',v)
def item(name):return [o for o in auto if o.parent and o.parent.name.startswith(name)]
tv=item('R02 · 移动电视')
assert tv
def merged(objects):
    return [(min(auto[o][i][0] for o in objects),max(auto[o][i][1] for o in objects)) for i in range(3)]
rect=merged(tv)
print('电视范围',rect);path=[(rect[0][0]-.75,rect[0][1]),*rect[1:]]
print('电视推移扫掠',[(o.name,span(o)) for o,b in {**auto,**fixed}.items() if o not in tv and strict(path,b)][:8])
for n in ['随手几','燕麦','曲木餐椅','石面单柱','茶线织毯']:
    print(n,merged(item(n)))
for a,b in itertools.product(item('随手几'),item('燕麦')):
    assert not (strict(auto[a],auto[b]) and bvh(a).overlap(bvh(b)))
for a,b in itertools.product(item('曲木餐椅'),item('石面单柱')):
    assert not (strict(auto[a],auto[b]) and bvh(a).overlap(bvh(b)))
print('家具复核完成')

assert not [c for c in D.collections if c.name.startswith(('K08 ·','临窗区 · 弧角灯槽'))]
assert not [o for o in D.objects if o.name.startswith(('浅框竖梃','通透玻璃','浅色提示横带'))]
assert len([o for o in D.collections['客餐厅 · 弧角灯槽'].objects if o.name.startswith('小筒灯')])==8
for n in ['窗边落地灯','阅读墙','日暮 · 山线']:print(n,merged(item(n)))
for a,b in itertools.product(item('燕麦'),item('窗边落地灯')+item('阅读墙')):
    assert not (strict(auto[a],auto[b]) and bvh(a).overlap(bvh(b))), [a.name,b.name]
for a,b in itertools.product(item('窗边落地灯'),item('阅读墙')):
    assert not (strict(auto[a],auto[b]) and bvh(a).overlap(bvh(b)))
print('玻璃门构件已清除，窗边家具分离')

# 斜放的椅篮以实际顶点复核占地，旋转后的包围盒会高估宽度。
chair=item('R12 · 藤编吊椅')
assert chair
for o in chair:trace(o,'chair')
points,_=groups.pop('chair')
(x,X,y,Y),=[rect for name,*rect in json.loads(s['新增占地']) if name=='藤编吊椅']
assert all(x<=p.x<=X and y<=p.y<=Y for p in points)
door=min(b[0][0] for o,b in fixed.items() if o.get('洞口编号')=='D11')
rail=min(b[1][0] for o,b in fixed.items() if o.name.startswith('R12  扶手') and b[0][0]<x<X<b[0][1])
assert X<door and rail-Y>2*.18
basket=[(x,X),(y,Y),(min(p.z for p in points),max(p.z for p in points))]
for o in D.collections['R12 · 清晨'].objects:
    if o in auto and o.name!='吊椅顶盖':assert not strict(auto[o],basket),o.name
pads=[o for o in chair if o.name.startswith(('弧背软垫','燕麦坐垫','雾绿腰枕'))]
wicker=[o for o in chair if o.name.startswith(('双藤包边','靠背弯骨','菱格编藤'))]
assert pads and wicker
for a,b in itertools.product(pads,wicker):
    assert not bvh(a).overlap(bvh(b)),(a.name,b.name)
print('吊椅至扶手内沿',round(rail-max(p.y for p in points),3),'米，已避开推拉门及绿植')

def distance_between(a,b):
    vs,fs=[],[]
    for o in item(a):
        ob=o.evaluated_get(graph);m=ob.to_mesh();m.calc_loop_triangles();off=len(vs)
        vs.extend(ob.matrix_world@p.co for p in m.vertices)
        fs.extend(tuple(i+off for i in t.vertices) for t in m.loop_triangles)
        ob.to_mesh_clear()
    tree=BVHTree.FromPolygons(vs,fs,all_triangles=True)
    return min(tree.find_nearest(o.matrix_world@v.co)[3] for o in item(b) for v in o.data.vertices)
print('坐具与几面最近间隔',distance_between('随手几','燕麦'))
print('阅读灯底盘和地毯最近间隔',distance_between('茶线织毯','窗边落地灯'))
assert not over
assert not any(o not in tv and strict(path,b) for o,b in {**auto,**fixed}.items())
