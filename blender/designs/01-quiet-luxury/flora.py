"""静奢书桌插枝。独立米制网格，局部原点在瓶底，正面朝 -Y。"""
from math import sin, cos, tau
from random import Random
import bpy
from mathutils import Vector


def bouquet(collection):
    rng = Random(2344)
    u = rng.uniform
    root = bpy.data.objects.new('插枝 · 烟茶瓶', None)
    root.empty_display_size = .04
    collection.objects.link(root)

    def material(name, rgb, roughness, metal=0, transmission=0, leaf=False):
        m = bpy.data.materials.new('插枝 · ' + name)
        m.diffuse_color = (*rgb, 1)
        if m.node_tree is None:
            m.use_nodes = True
        nodes, links = m.node_tree.nodes, m.node_tree.links
        p = nodes.get('Principled BSDF')
        p.inputs['Base Color'].default_value = m.diffuse_color
        p.inputs['Roughness'].default_value = roughness
        p.inputs['Metallic'].default_value = metal
        if transmission:
            p.inputs['Transmission Weight'].default_value = transmission
            p.inputs['Coat Weight'].default_value = .65
            p.inputs['Coat Roughness'].default_value = .085
        if leaf:
            p.inputs['Specular IOR Level'].default_value = .21
            back = nodes.new('ShaderNodeBsdfTranslucent')
            back.location = (80, -510)
            back.inputs['Color'].default_value = m.diffuse_color
            mix = nodes.new('ShaderNodeMixShader')
            mix.location = (380, 50)
            mix.inputs[0].default_value = .36
            links.new(p.outputs[0], mix.inputs[1])
            links.new(back.outputs[0], mix.inputs[2])
            out = nodes.get('Material Output')
            out.location = (600, 50)
            links.new(mix.outputs[0], out.inputs[0])
        return m

    tea = material('深茶玻璃', (.064, .021, .014), .12, transmission=.56)
    rim = material('古金', (.51, .29, .121), .24, .82)
    bark = material('深木枝', (.085, .038, .015), .72)
    twig = material('青细梗', (.176, .116, .035), .68)
    leaves = [material('新叶 ' + str(i+1), col, .54, leaf=True) for i, col in enumerate([
        (.094, .129, .021), (.168, .199, .024), (.277, .289, .029),
        (.385, .381, .039), (.52, .481, .042), (.60, .545, .063),
    ])]

    def mesh(name, verts, faces, mats, indices=None):
        data = bpy.data.meshes.new(name)
        data.from_pydata(verts, [], faces)
        data.update()
        for m in mats:
            data.materials.append(m)
        for f in data.polygons:
            f.use_smooth = True
            if indices is not None:
                f.material_index = indices[f.index]
        ob = bpy.data.objects.new(name, data)
        ob.parent = root
        collection.objects.link(ob)

    # 实心厚底、内外两层玻璃及卷圆的薄口沿。
    def lathe(name, profile, mat, n=48):
        v, f = [], []
        for i, (r, z) in enumerate(profile):
            for j in range(n):
                a = j*tau/n
                v.append((r*.001*cos(a), r*.001*sin(a), z*.001))
                if i:
                    k, l = i*n+j, i*n+(j+1)%n
                    f.append((k-n, l-n, l, k))
        if mat == rim:
            last = len(v)-n
            f.extend((last+j, last+(j+1)%n, (j+1)%n, j) for j in range(n))
        else:
            f.extend([tuple(reversed(range(n))), tuple(range(len(v)-n, len(v)))])
        mesh(name, v, f, [mat])

    lathe('烟茶瓶 · 玻璃', [
        (47, 0), (50, 0), (51, 1), (51.5, 3), (51.5, 7),
        (58, 268), (57.6, 269.4), (56.5, 270), (55.3, 269.4),
        (55, 268), (48, 14), (47.5, 11), (46, 10), (43, 10)
    ], tea)
    lathe('烟茶瓶 · 金属底托', [(51, 2), (52, 2.4), (52, 4.8), (51, 5.2)], rim)
    lathe('烟茶瓶 · 箍环', [(53, 91), (54.5, 91.5), (54.5, 94), (53, 94.5)], rim)

    # 各枝从杯底生长，主枝折点与侧枝端点分开控制。坐标和管径用毫米设计。
    stems = [
        ([(4, 2, 14), (-38, 6, 271), (-92, 12, 341), (-170, 20, 397),
          (-243, 17, 413), (-332, 24, 501), (-417, 30, 533)],
         [(2, -171, -58, 292), (2, -278, 31, 376), (3, -326, -20, 406),
          (4, -369, 37, 443), (4, -301, 3, 526), (5, -393, 58, 462), (5, -345, 99, 565)]),
        ([(18, 18, 14), (-29, 20, 271), (-83, 38, 378), (-104, 53, 459),
          (-120, 60, 563), (-130, 84, 643), (-147, 111, 755)],
         [(2, -191, 92, 462), (3, -249, 69, 540), (3, -224, 160, 491),
          (4, -209, 74, 632), (4, -64, 89, 672), (5, -162, 60, 707)]),
        ([(-11, 8, 15), (8, 35, 271), (19, 52, 387), (25, 86, 478),
          (12, 111, 564), (47, 150, 652), (23, 165, 719), (7, 163, 792)],
         [(2, -32, 99, 539), (3, -84, 161, 565), (4, -21, 146, 635),
          (5, 106, 100, 698), (6, 50, 129, 783)]),
        ([(-23, -12, 15), (37, -7, 271), (51, -9, 352), (54, -7, 438),
          (101, -18, 561), (133, -13, 682), (151, -24, 780), (148, -24, 918)],
         [(3, 26, -54, 553), (4, 90, -104, 630), (5, 74, 6, 759),
          (5, 157, -81, 745), (6, 111, 61, 863), (6, 219, -33, 863)]),
        ([(-21, 11, 13), (42, 17, 271), (95, 25, 297), (158, 20, 407),
          (209, 27, 508), (284, 8, 578), (344, 23, 585), (427, 32, 523)],
         [(2, 213, 36, 366), (3, 246, -34, 465), (3, 109, 64, 520),
          (4, 211, 80, 604), (5, 278, 122, 557), (5, 377, 9, 411), (6, 404, 85, 481)]),
        ([(3, 26, 14), (-7, -32, 271), (-25, -76, 384), (-3, -115, 454),
          (-35, -144, 534), (11, -154, 603)],
         [(2, -112, -106, 470), (3, 48, -178, 528), (3, -25, -164, 510),
          (4, -111, -173, 602), (4, -21, -126, 658)]),
    ]

    for i, (axis, tips) in enumerate(stems):
        verts, faces, indices = [], [], []

        def add(points, polygons, idx):
            start = len(verts)
            verts.extend(v*.001 for v in points)
            faces.extend(tuple(start+k for k in f) for f in polygons)
            indices.extend([idx]*len(polygons))

        def shoot(points, base, tip, sides, idx):
            # 沿切线平移截面，弯曲处保持各圈对应，向枝梢逐级收细。
            ref = Vector((0, 1, 0))
            for j, p in enumerate(points):
                d = (points[min(j+1, len(points)-1)] - points[max(j-1, 0)]).normalized()
                tangent = d.cross(ref).normalized()
                ref = tangent.cross(d).normalized()
                r = base+(tip-base)*j/(len(points)-1)
                ring = [p + r*(ref*cos(tau*k/sides)-tangent*sin(tau*k/sides))
                        for k in range(sides)]
                add(ring, [(k, (k+1)%sides, (k+1)%sides-sides, k-sides)
                           for k in range(sides)] if j else [], idx)

        def cluster(p, size):
            # 五至七枚小叶呈轮生状。叶片沿主脉浅折，叶尖下弯。
            n = rng.randint(5, 7)
            normal = Vector((u(-1, 1), u(-1, .4), u(-.28, 1))).normalized()
            tangent = normal.orthogonal().normalized()
            cross = normal.cross(tangent)
            phase = u(0, tau)
            brightness = 1.9 + p.x*.003 + (p.z-470)*.003 + u(-1, 1)
            for j in range(n):
                angle = phase + (j+u(-.18, .18))*tau/n
                radial = tangent*cos(angle)+cross*sin(angle)
                length = u(18, 30)*size
                direction = (radial+normal*u(-.18, .63)).normalized()*length
                up = normal*length
                edge = (normal.cross(radial)+u(-.6, .6)*normal)*length*u(.17, .275)
                mid = p + direction*.45 + up*.095
                end = p + direction*.81 + up*.075
                tip = p + direction - up*u(.01, .15)
                shade = min(5, max(0, round(brightness + u(-1.3, 1.3))))
                add([p, mid-edge+up*.05, mid, mid+edge+up*.05,
                     end-edge*.76+up*.04, end, end+edge*.76+up*.04, tip],
                    [(0, 1, 2), (0, 2, 3), (1, 4, 5, 2), (2, 5, 6, 3), (4, 7, 5), (5, 7, 6)],
                    2+shade)

        spine = list(map(Vector, axis))
        shoot(spine, u(1.7, 2.6), .45, 6, 0)
        cluster(spine[-1], 1.1)
        for index, x, y, z in tips:
            a, b = spine[index], Vector((x, y, z))
            arc = Vector((u(-18, 18), u(-18, 18), u(5, 32)))
            path = [a]
            for j in range(1, 5):
                t = j/4
                jitter = Vector([u(-5, 5) for _ in range(3)])
                path.append(a.lerp(b, t)+(arc+jitter)*sin(t*tau*.5))
            shoot(path, .94, .32, 5, 1)
            cluster(b, u(.83, 1.14))
            for j in (2, 3, 4):
                origin = path[j]
                delta = Vector((u(-35, 35), u(-48, 48), u(-32, 53)))
                half = origin + delta*.47 + Vector((u(-4, 4), u(-3, 3), 6))
                shoot([origin, half, origin+delta], .53, .24, 4, 1)
                cluster(origin+delta, u(.76, 1.16))
                if rng.random() < .61:
                    cluster(half, u(.58, .88))
        for j in range(4, len(spine)):
            p = spine[j]
            offset = Vector((u(-45, 45), u(-22, 22), u(-27, 25)))
            shoot([p, p+offset], .56, .25, 4, 1)
            cluster(p+offset, u(.72, 1.13))
            cluster(p, u(.64, .95))
        mesh('瓶插枝叶 · %02d' % (i+1), verts, faces, [bark, twig, *leaves], indices)
    return root
