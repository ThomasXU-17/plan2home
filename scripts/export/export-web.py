"""在 Blender 后台导出毛坯房网页副本。

blender -b blender/architecture/shell.blend --python-exit-code 1 --python scripts/export/export-web.py

仅读取建筑与顶板集合。用白名单组装 glTF，避免将 Blender 中的原始
对象名称、文本、文件路径、自定义属性或其他场景带入网页。
"""
import json
import math
from pathlib import Path
import re
import struct

import bpy
from mathutils import Vector


PUBLIC = Path(__file__).resolve().parents[2] / "web" / "public"
OUTPUT = PUBLIC / "models" / "common" / "shell.glb"
TOUR = PUBLIC / "data" / "views.json"
MATERIALS = {
    "水泥砂浆": "wall", "墙顶切面": "cap", "混凝土楼板": "slab",
    "水泥找平层": "floor", "室外水泥": "terrace", "湿区基层": "wet",
    "阳极氧化深灰铝": "frame", "压条": "seal", "门锁五金": "steel",
    "入户门": "door", "预制窗台": "sill", "栏杆": "railing", "无色玻璃": "glass",
}


def world(v, digits=6):
    """Blender Z 向上，glTF 及 Three.js Y 向上，单位均为米。"""
    return tuple(round(n, digits) for n in (v.x, v.z, -v.y))


def material_key(material):
    # 未知材质需确认语义再导出，不默认包含额外资产。
    return MATERIALS[material.name.split("/")[0].strip()]


def appearance(name, material):
    shader = material.node_tree.nodes.get("Principled BSDF")
    rgb = [round(n, 4) for n in material.diffuse_color[:3]]
    if name == "ceiling":
        rgb = [.605, .588, .545]
    pbr = {
        "baseColorFactor": [*rgb, .13 if name == "glass" else 1],
        "roughnessFactor": round(shader.inputs["Roughness"].default_value, 3) if shader else .12,
        "metallicFactor": round(shader.inputs["Metallic"].default_value, 3) if shader else 0,
    }
    result = {"name": name, "pbrMetallicRoughness": pbr}
    if name == "glass":
        result["alphaMode"] = "BLEND"
    return result


def views(scene, floors):
    aspect = (scene.render.resolution_x * scene.render.pixel_aspect_x /
              (scene.render.resolution_y * scene.render.pixel_aspect_y))
    for marker in sorted(scene.timeline_markers, key=lambda m: m.frame):
        camera = marker.camera
        if not camera or not re.fullmatch(r"CAM_IN_\d+\s+.+", camera.name):
            continue
        data = camera.data
        if data.type != "PERSP" or data.sensor_fit == "VERTICAL" or aspect < 1:
            raise ValueError("请使用横向透视相机")
        origin = camera.matrix_world.translation
        look = camera.matrix_world.to_quaternion() @ Vector((0, 0, -1))
        vfov = math.degrees(2 * math.atan(data.sensor_width / (2 * data.lens * aspect)))
        x, _, z = world(origin)
        # 从公共区拍向干区等跨房间镜头按标记名称优先匹配。
        room = next((f for f in floors if marker.name.startswith(f["name"])), None)
        if not room:
            room = next(f for f in floors if inside((x, z), f["polygon"]))
        yield {"id": marker.frame, "name": marker.name, "position": world(origin),
               "target": world(origin + look), "fov": round(vfov, 5), "roomId": room["id"]}


def inside(point, polygon):
    x, z = point
    hit = False
    for (a, b), (c, d) in zip(polygon, polygon[1:] + polygon[:1]):
        if (b > z) != (d > z) and x < a + (z - b) * (c - a) / (d - b):
            hit = not hit
    return hit


def label_center(polygon):
    # 面积重心不受折角细分影响。凹多边形的重心落在外面时，改用较宽的内部横段。
    edges = list(zip(polygon, polygon[1:] + polygon[:1]))
    weights = [a*d - b*c for (a, b), (c, d) in edges]
    center = [round(sum((a[i] + b[i])*w for (a, b), w in zip(edges, weights)) /
                    (3 * sum(weights)), 4) for i in range(2)]
    if inside(center, polygon):
        return center
    levels = sorted(set(z for _, z in polygon))
    spans = []
    for lo, hi in zip(levels, levels[1:]):
        z = (lo + hi) / 2
        cuts = sorted(a + (z-b)*(c-a)/(d-b) for (a, b), (c, d) in edges
                      if (b > z) != (d > z))
        spans.extend((x1-x0, (x0+x1)/2, z) for x0, x1 in zip(cuts[::2], cuts[1::2]))
    return [round(v, 4) for v in max(spans)[1:]]


def floor_shape(obj):
    # 直接读取未倒角地面的上表面，保留凹角，供平面导航使用。
    mesh = obj.data
    face = max(mesh.polygons, key=lambda p: p.normal.z)
    points = [world(obj.matrix_world @ mesh.vertices[i].co, 4) for i in face.vertices]
    polygon = [(x, z) for x, _, z in points]
    return {"id": obj["空间编号"], "name": obj.name.split(maxsplit=1)[1],
            "polygon": polygon, "center": label_center(polygon)}


def barrier(obj):
    # 主体均为轴对齐墙段。窗下墙、门框和推拉扇组成可通行区域的边界。
    key = material_key(obj.data.materials[0])
    if key == "railing":
        if "扶手" not in obj.name:
            return None
    elif key == "frame":
        if not obj.name.startswith("D") or not ("门框" in obj.name or "竖边" in obj.name):
            return None
    elif key == "slab":
        if "设备平台" not in obj.name:
            return None
    elif key not in {"wall", "door", "glass"}:
        return None
    points = [world(obj.matrix_world @ Vector(p), 4) for p in obj.bound_box]
    x, y, z = zip(*points)
    if min(y) > 1.8 or max(y) < .05:
        return None
    return [min(x), min(z), max(x), max(z)]


class Batch:
    """同材质合批，以坐标和角点法线共同索引，保留墙角硬边。"""

    def __init__(self, name, material):
        self.material = appearance(name, material)
        self.vertices = {}
        self.indices = []

    def add(self, point, normal):
        vertex = (point, normal)
        self.indices.append(self.vertices.setdefault(vertex, len(self.vertices)))


def geometry(objects, roof):
    # 仅在此进程内改变副本。细窗框和栏杆使用原网格，大墙保留一段倒角。
    for obj in objects:
        for modifier in obj.modifiers:
            if modifier.type == "BEVEL":
                modifier.show_viewport = modifier.width > .0014
                modifier.segments = 1
    graph = bpy.context.evaluated_depsgraph_get()
    groups = {}
    for obj in objects:
        model = obj.evaluated_get(graph)
        mesh = model.data
        mesh.calc_loop_triangles()
        transform = model.matrix_world
        nmatrix = transform.to_3x3().inverted().transposed()
        points = [world(transform @ v.co) for v in mesh.vertices]
        normals = [world((nmatrix @ n.vector).normalized()) for n in mesh.corner_normals]
        batches = []
        for material in mesh.materials:
            name = "ceiling" if obj in roof else material_key(material)
            if name not in groups:
                groups[name] = Batch(name, material)
            batches.append(groups[name])
        for face in mesh.loop_triangles:
            batch = batches[face.material_index]
            for loop in face.loops:
                batch.add(points[mesh.loops[loop].vertex_index], normals[loop])
    return groups


def glb(groups, tour):
    """写入标准 glTF 2.0 二进制容器。全局坐标，每个材质一个图元。"""
    data = bytearray()
    doc = {"asset": {"version": "2.0"}, "scene": 0,
           "scenes": [{"nodes": list(range(len(groups))), "extras": {"tour": tour}}],
           "meshes": [], "nodes": [], "materials": [], "bufferViews": [], "accessors": []}

    def accessor(values, field):
        is_index = field == "indices"
        if is_index:
            code, component = ("H", 5123) if max(values) < 65535 else ("I", 5125)
            chunk = struct.pack(f"<{len(values)}{code}", *values)
        else:
            component = 5126
            chunk = struct.pack(f"<{len(values)*3}f", *(v for row in values for v in row))
        index = len(doc["accessors"])
        doc["bufferViews"].append({"buffer": 0, "byteOffset": len(data),
                                   "byteLength": len(chunk), "target": 34963 if is_index else 34962})
        spec = {"bufferView": index, "componentType": component, "count": len(values),
                "type": "SCALAR" if is_index else "VEC3"}
        if field == "POSITION":
            spec["min"] = list(map(min, zip(*values)))
            spec["max"] = list(map(max, zip(*values)))
        doc["accessors"].append(spec)
        data.extend(chunk)
        data.extend(bytes(-len(data) % 4))
        return index

    for index, (name, group) in enumerate(sorted(groups.items())):
        positions, normals = zip(*group.vertices)
        attributes = {"POSITION": accessor(positions, "POSITION"),
                      "NORMAL": accessor(normals, "NORMAL")}
        primitive = {"attributes": attributes, "indices": accessor(group.indices, "indices"),
                     "material": index}
        doc["materials"].append(group.material)
        doc["meshes"].append({"name": name, "primitives": [primitive]})
        doc["nodes"].append({"name": name, "mesh": index})
    doc["buffers"] = [{"byteLength": len(data)}]
    text = json.dumps(doc, ensure_ascii=False, separators=(",", ":"), allow_nan=False).encode("utf-8")
    text += b" " * (-len(text) % 4)
    header = struct.pack("<4sII", b"glTF", 2, 28 + len(text) + len(data))
    return (header + struct.pack("<I4s", len(text), b"JSON") + text +
            struct.pack("<I4s", len(data), b"BIN\0") + data)


def main():
    scene, = [s for s in bpy.data.scenes if s.name.startswith("02 ")]
    bpy.context.window.scene = scene
    bpy.context.view_layer.update()
    architecture, = [c for c in scene.collection.children if c.name.startswith("01_ARCHITECTURE")]
    roof, = [c for c in scene.collection.children if c.name.startswith("08 ")]
    ceiling = set(roof.all_objects)
    objects = sorted((o for o in ceiling | set(architecture.all_objects)
                      if o.type == "MESH" and not o.hide_render), key=lambda o: o.name)
    floors = [floor_shape(o) for o in objects if o.get("空间编号")]
    tour = {
        "views": list(views(scene, floors)),
        "walls": [r for o in objects if o not in ceiling and (r := barrier(o))],
        "floors": floors,
    }
    if not all(tour.values()):
        raise ValueError("未找到机位、碰撞边界或地面")
    groups = geometry(objects, ceiling)
    model = glb(groups, tour)
    meta = json.dumps(tour, ensure_ascii=False, separators=(",", ":"), allow_nan=False)
    OUTPUT.parent.mkdir(exist_ok=True, parents=True)
    TOUR.parent.mkdir(exist_ok=True, parents=True)
    OUTPUT.write_bytes(model)
    TOUR.write_text(meta, encoding="utf-8")
    triangles = sum(len(g.indices) // 3 for g in groups.values())
    print(f"{len(objects)} meshes -> {len(groups)} batches, {triangles} triangles, {len(model)} bytes")
    print({key: len(value) for key, value in tour.items()})


if __name__ == "__main__":
    main()
