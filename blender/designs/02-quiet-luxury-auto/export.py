"""重开本机工程，只输出02 新增集合。读取修改器求值后的三角形，复用已校验的 GLB 格式。"""
import bpy,runpy,json
from pathlib import Path
here=Path(__file__).resolve().parent
root=here.parents[2]
api=runpy.run_path(str(root/'scripts/export/export-web.py'))
D=bpy.data
s=bpy.context.scene
assert Path(D.filepath).resolve()==here/'main.blend' and s.frame_current==1
assert len(D.libraries)==1 and D.libraries[0].filepath.startswith('//') and not D.libraries[0].is_missing
assert not any(o.is_missing for o in D.objects)
assert not [i.name for i in D.images if i.source=='FILE' and i.filepath and not i.packed_file]
group=next(c for c in s.collection.children if c.name.startswith('02_INTERIOR / 02 静奢auto'))
objects=sorted(group.all_objects,key=lambda o:o.name)

floors=sorted([api['floor_shape'](o) for o in s.objects if o.get('空间编号')],key=lambda f:f['id'])
assert len(floors)==12
views=list(api['views'](s,floors))
assert len(views)==19
views[4]=views.pop();views[4].update(id=5,name='书房 · 静奢')
for v,r in zip(views,[2,2,1,7,4,12,3,5,6,8,10,11,1,2,2,6,7,7]):
    v['roomId']='R%02d'%r
for o in objects:
    for md in o.modifiers:
        if md.type=='BEVEL':md.show_viewport=md.width>.002;md.segments=1
        if md.type=='SUBSURF':md.levels=min(1,md.levels)
bpy.context.view_layer.update()
deps=bpy.context.evaluated_depsgraph_get()
world=api['world']
groups={};by_mat={};bounds={}
def batch(m,obj):
    style=m.get('style','plain')
    assert style in 'plain wood grain linen art stone wool lamp strip'.split(),style
    if obj.parent and obj.parent.name=='R02 · 移动电视':style='tv'+style
    if (m,style) not in by_mat:
        key=style+'-'+str(len(groups)).zfill(2)
        by_mat[m,style]=key
        groups[key]=api['Batch'](key,m)
    return groups[by_mat[m,style]]
for o in objects:
    if o.type not in ('MESH','CURVE'):continue
    obj=o.evaluated_get(deps);me=obj.to_mesh()
    me.calc_loop_triangles()
    mat=obj.matrix_world
    normals=mat.to_3x3().inverted().transposed()
    pts=[world(mat@v.co) for v in me.vertices]
    ns=[world((normals@p.vector).normalized()) for p in me.corner_normals]

    if obj.matrix_world.to_3x3().determinant()<0:raise ValueError(o.name)
    batches=[batch(m,o) for m in me.materials]
    for t in me.loop_triangles:
        if t.area<1e-13:continue
        b=batches[t.material_index]
        for k in t.loops:
            n=ns[k]
            if not any(n):n=world((normals@t.normal).normalized())
            b.add(pts[me.loops[k].vertex_index],n)
    obj.to_mesh_clear()
limits={str(i+1)+' '+n:[x,-Y,X,-y] for i,(n,x,X,y,Y) in enumerate(json.loads(s['新增占地']))}
assert len(limits)==len(json.loads(s['新增占地']))
tour={'floors':floors,'views':views,'walls':list(limits.values())}
groups={k:b for k,b in groups.items() if b.indices}
model=api['glb'](groups,tour)
print('全屋增量',len(groups),'个网格',sum(len(b.indices)//3 for b in groups.values()),'个三角面',len(model),'字节')
assert len(groups)<=96 and len(model)<=16*1024*1024
out=root/'web/public/models/renovation/auto.glb'
out.parent.mkdir(parents=True,exist_ok=True)
out.write_bytes(model)
(here/'check.json').write_text(json.dumps({'floors':floors,'views':views,'limits':limits},ensure_ascii=False,indent=2),encoding='utf8')
print('新增占地',len(limits))
