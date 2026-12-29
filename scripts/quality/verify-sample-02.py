"""重开样板 02，核对相对关联、实际门窗几何及两处拆除后的净空。"""
import json
import bpy
from mathutils import Vector

data = bpy.data
assert len(data.libraries) == 1
library = data.libraries[0]
assert library.filepath == '//shell.blend' and not library.is_missing
assert not any(o.is_missing for o in data.objects)
scene = data.scenes['02  样板 02 · 室内']
bpy.context.window.scene = scene
bpy.context.view_layer.update()
assert len(scene.timeline_markers) == 20 and scene.unit_settings.scale_length == 1
arch = next(c for c in scene.collection.children if c.name.startswith('01_ARCHITECTURE'))
layout = json.loads(arch['参数'])
assert len([o for o in arch.all_objects if o.get('空间编号')]) == 13


def bounds(obj):
    points = [obj.matrix_world @ Vector(p) for p in obj.bound_box]
    return tuple(round(f(p[i] for p in points) * 1000)
                 for i in range(3) for f in (min, max))


parts = {o.name: bounds(o) for o in scene.objects if o.type == 'MESH'}
assert parts['R04  书房'][:4] == (6400, 8800, 8500, 11450)
assert parts['W07  下框'][4:] == parts['W03  下框'][4:] == (100, 154)
assert parts['W05  下框'][4:] == parts['W06  下框'][4:] == (layout['bathSill'], layout['bathSill'] + 54)
x, X, y, Y, _, _ = parts['W05  下框']
assert 12000 <= x < X <= 12600 and (y, Y) == (6255, 6345)
assert (x, X - x) == (layout['courtWindow']['at'], layout['courtWindow']['width'])
assert any(b == (12600, 12800, 800, 6200, -20, 2800) for b in parts.values())


def clear(x, X, y, Y, z, Z):
    for name, (l, r, a, b, low, high) in parts.items():
        assert r <= x or l >= X or b <= y or a >= Y or high <= z or low >= Z, name


# 两扇移门叠于左侧。比较相对玻璃位置，再检查右侧未残留窗下墙或护栏。
def panes(key, start):
    return sorted((l-start, r-start, a, b, low, high) for name, (l, r, a, b, low, high)
                  in parts.items() if name.startswith(key+'  玻璃'))


assert len(panes('D12', 9000)) == 2 and panes('D12', 9000) == panes('D11', 6400)
clear(10200, 11240, 11325, 11650, 13, 2250)
clear(6420, 8780, 8350, 8540, 7, 2545)
clear(3450, 8775, 1875, 1996, 5, 2545)
assert not any(name.startswith(('D03 ', '上轨', '下轨')) for name in parts)
assert parts['书房入口面层'] == (6400, 8800, 8400, 8500, 0, 4)

# 开启后门锁和门扇要一起移动。两部电梯、楼梯间与邻户在本层以闭门为界。
assert parts['D01  防盗门.001'] == (3334,3400,6333,7111,14,2150)
assert parts['R13  门厅与电梯间'] == (-3650,3650,6400,8800,-20,0)
assert parts['公区  东梯背墙'] == (1250,3500,10400,10600,-20,2800)
assert parts['公区  西梯背墙'] == (-3850,-1250,10400,10600,-20,2800)
assert parts['门厅顶板'][4:] == (2800,2930)
for end in ('东梯层门','西梯层门','楼梯间门扇','邻户门扇'):
    assert '公区  '+end in parts
clear(2640,3200,5780,7370,18,2110)
clear(-3400,3100,6570,7590,5,2160)
clear(1850,2970,7200,8760,5,2160)
clear(-3090,-2010,7200,8360,5,2160)
for i,(name,eye,aim,lens) in enumerate(layout['lobby']['views'],19):
    cam=next(marker.camera for marker in scene.timeline_markers if marker.frame==i)
    assert cam.name.endswith(name) and (Vector(eye)-cam.location).length<1e-5 and cam.data.lens==lens
    assert scene.ray_cast(bpy.context.evaluated_depsgraph_get(),Vector(eye),Vector((0,0,-1)))[4].name=='R13  门厅与电梯间'
print('已核对样板 02 关联、13 个空间、20 个机位、门窗和双梯门厅通道。')
