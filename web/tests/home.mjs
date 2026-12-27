import assert from 'node:assert/strict'
import test from 'node:test'
import { Box3, Raycaster, Vector3 } from 'three'
import { createHome } from '../src/viewer/home.js'
import { blocked as isBlocked } from '../src/viewer/controls.js'

const scene = createHome()
scene.updateMatrixWorld()
const { views, floors, walls } = scene.userData.tour

test('毛坯户型按材质合并，顶点与索引有效', () => {
  const names = new Set()
  let triangles = 0
  for (const mesh of scene.children) {
    assert.ok(mesh.isMesh && mesh.name && !names.has(mesh.name))
    names.add(mesh.name)
    const { attributes, index } = mesh.geometry
    assert.equal(attributes.position.count, attributes.normal.count)
    for (const attr of Object.values(attributes)) assert.ok(attr.array.every(Number.isFinite))
    assert.ok(index.count > 0 && index.count % 3 === 0)
    assert.ok(index.array.every(i => i < attributes.position.count))
    triangles += index.count / 3
  }
  for (const name of ['wall', 'floor', 'glass', 'railing', 'ceiling']) assert.ok(names.has(name), name)
  assert.ok(names.size <= 16 && triangles <= 6000, '公开版超出轻量几何预算')
})

test('12 个机位均有关联空间，脚下是地面，头顶为可单独隐藏的顶板', () => {
  assert.equal(floors.length, 12)
  assert.equal(views.length, 12)
  assert.equal(new Set(floors.map(f => f.id)).size, floors.length)
  assert.equal(new Set(views.map(v => v.id)).size, views.length)
  for (const v of views) assert.ok(floors.some(f => f.id === v.roomId), v.name)
  const ceiling = scene.getObjectByName('ceiling')
  for (const { position, target, fov, name } of views) {
    assert.ok(position.length === 3 && target.length === 3)
    assert.ok([...position, ...target].every(Number.isFinite))
    assert.ok(fov > 0 && fov < 180 && position[1] > 0)
    const eye = new Vector3(...position)
    assert.ok(eye.distanceTo(new Vector3(...target)) > 0)
    const down = new Raycaster(eye, new Vector3(0, -1, 0)).intersectObject(scene)[0]
    const up = new Raycaster(eye, new Vector3(0, 1, 0)).intersectObject(scene)[0]
    assert.ok(down && Math.abs(down.point.y) < .011, name)
    assert.equal(up?.object, ceiling, name)
  }
})

test('从首个机位可走到所有房间与机位，外墙及阳台栏杆能阻止离开户型', () => {
  const bounds = new Box3().setFromObject(scene)
  assert.ok(walls.length && walls.every(([x, z, a, b]) => x < a && z < b))
  // 以 4 厘米网格做四向搜索，沿用漫游控制器的碰撞半径。
  const grid = (x, z) => [Math.round(x * 25), Math.round(z * 25)]
  const blocked = (x, z) => isBlocked(walls, x, z)
  const eye = views[0].position
  const queue = [grid(eye[0], eye[2])]
  const reached = new Set()
  while (queue.length) {
    const [i, j] = queue.pop()
    const key = i + ',' + j
    const x = i / 25
    const z = j / 25
    if (reached.has(key) || blocked(x, z)) continue
    assert.ok(bounds.containsPoint(new Vector3(x, 0, z)), '检测到外墙或栏杆缺口')
    reached.add(key)
    queue.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1])
  }
  const check = (x, z, name) => {
    assert.ok(!blocked(x, z) && reached.has(grid(x, z).join(',')), name)
  }
  for (const { name, center } of floors) check(...center, name)
  for (const { name, position: [x, , z] } of views) check(x, z, name)
})
