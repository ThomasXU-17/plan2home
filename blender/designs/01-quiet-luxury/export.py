"""重开本机工程，只输出静奢集合。读取修改器求值后的三角形，复用已校验的 GLB 格式。"""
import bpy,runpy,json
from pathlib import Path
here=Path(__file__).resolve().parent
root=here.parents[2]
api=runpy.run_path(str(root/'scripts/export/export-web.py'))
D=bpy.data
s=bpy.context.scene
assert Path(D.filepath).resolve()==here/'main.blend' and s.frame_current==19
assert len(D.libraries)==1 and D.libraries[0].filepath.startswith('//') and not D.libraries[0].is_missing
assert not any(o.is_missing for o in D.objects)
assert not [i.name for i in D.images if i.source=='FILE' and i.filepath and not i.packed_file]
group=next(c for c in s.collection.children if c.name.startswith('02_INTERIOR / 装修'))
objects=sorted(group.all_objects,key=lambda o:o.name)
floor=api['floor_shape'](next(o for o in s.objects if o.get('空间编号')=='R04'))
xs,ys=zip(*floor['polygon'])
assert round(max(xs)-min(xs),4)==2.4 and round(max(ys)-min(ys),4)==2.95

floors=[api['floor_shape'](o) for o in s.objects if o.get('空间编号')]
view=next(v for v in api['views'](s,floors) if v['id']==19)
view.update(id=5,name='书房 · 静奢')
assert view['roomId']=='R04'
for o in objects:
    for md in o.modifiers:
        if md.type=='BEVEL':
            md.show_viewport=md.width>.0014;md.segments=2
bpy.context.view_layer.update()
deps=bpy.context.evaluated_depsgraph_get()
world=api['world']
groups={};by_mat={};bounds={}
def batch(m,obj):
    style=m.get('style','plain')
    if style=='sheer':style='west' if '西' in obj.name else 'east'
    if (m,style) not in by_mat:
        key=style+'-'+str(len(groups)).zfill(2)
        by_mat[m,style]=key
        groups[key]=api['Batch'](key,m)
    return groups[by_mat[m,style]]
def add(key,pts):
    points=bounds.setdefault(key,[])
    points.extend(pts)
for o in objects:
    if o.type not in ('MESH','CURVE'):continue
    obj=o.evaluated_get(deps);me=obj.to_mesh()
    me.calc_loop_triangles()
    mat=obj.matrix_world
    normals=mat.to_3x3().inverted().transposed()
    pts=[world(mat@v.co) for v in me.vertices]
    ns=[world((normals@p.vector).normalized()) for p in me.corner_normals]
    key=o
    while key.parent and not key.get('占地'):key=key.parent
    if key.get('占地'):add(key['占地'],pts)
    if o.name.startswith(('侧帘','纱帘')):add(o.name,pts)
    if o.users_collection[0].name.startswith('06') and key.name.startswith('画册'):add('地面书摞',pts)
    batches=[batch(m,o) for m in me.materials]
    for t in me.loop_triangles:
        if t.area<1e-13:continue
        b=batches[t.material_index]
        for k in t.loops:b.add(pts[me.loops[k].vertex_index],ns[k])
    obj.to_mesh_clear()
def rect(pts):
    x,_,z=zip(*pts)
    return [round(q,4) for q in [min(x),min(z),max(x),max(z)]]
limits={k:rect(p) for k,p in bounds.items()}
limits['书柜']=[6.42,-11.176,6.761,-8.557]
for name,w in limits.items():
    if name=='纱帘 · 西':w[2]=7.587
    if name=='纱帘 · 东':w[0]=8.425
    assert min(xs)<=w[0]<w[2]<=max(xs) and min(ys)<=w[1]<w[3]<=max(ys)
for key in ('书桌','脚凳','导演椅','休闲椅','落地灯','地面书摞','书柜'):
    x,z,X,Z=limits[key]
    # 以入口铰链为心的扫掠包络（含门把余量）
    assert (8.539-X)**2+(-Z-8.552)**2>.87**2,key
for k,a in limits.items():
    for j,b in limits.items():
        if j>=k:continue
        gap=max(a[0]-b[2],b[0]-a[2],a[1]-b[3],b[1]-a[3])
        # 导演椅扶手在桌板下，三维间距由 verify.py 验证。
        if gap<0 and {k,j}!={'导演椅','书桌'}:print('需核实外包矩形重叠',k,j,gap)
        if 0<=gap<.06:print('近邻',k,j,gap)
tour={'floors':[floor],'views':[view],'walls':list(limits.values())}
groups={k:b for k,b in groups.items() if b.indices}
model=api['glb'](groups,tour)
assert len(model)<=16*1024*1024
out=root/'web/public/models/renovation/study.glb'
out.parent.mkdir(parents=True,exist_ok=True)
out.write_bytes(model)
(here/'check.json').write_text(json.dumps({'floor':floor,'view':view,'limits':limits},ensure_ascii=False,indent=2),encoding='utf8')
print('书房',len(groups),'个网格',sum(len(b.indices)//3 for b in groups.values()),'个三角面',len(model),'字节')
