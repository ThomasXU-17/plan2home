import assert from 'node:assert/strict'
import test from 'node:test'
import { loadModel, MAX_MODEL_BYTES } from '../src/viewer/model.js'

// 人工构造单三角形，不读取本地住宅模型。
function sample(edit = () => {}) {
  const tour = {
    views: [{ id: 1, roomId: 'R01', name: '示例', position: [0, 1, 0], target: [0, 1, -1], fov: 60 }],
    floors: [{ id: 'R01', name: '示例', center: [.2, .2], polygon: [[0, 0], [0, 1], [1, 0]] }],
    walls: [[0, 0, 1, .1]],
  }
  const doc = {
    asset: { version: '2.0' },
    scene: 0, scenes: [{ nodes: [0], extras: { tour } }],
    nodes: [{ name: 'floor', mesh: 0 }],
    meshes: [{ name: 'floor', primitives: [{ attributes: { POSITION: 0, NORMAL: 1 }, indices: 2, material: 0 }] }],
    materials: [{ name: 'floor', pbrMetallicRoughness: {
      baseColorFactor: [1, 1, 1, 1], roughnessFactor: 1, metallicFactor: 0,
    } }],
    buffers: [{ byteLength: 80 }],
    bufferViews: [
      { buffer: 0, byteOffset: 0, byteLength: 36, target: 34962 },
      { buffer: 0, byteOffset: 36, byteLength: 36, target: 34962 },
      { buffer: 0, byteOffset: 72, byteLength: 6, target: 34963 },
    ],
    accessors: [
      { bufferView: 0, componentType: 5126, count: 3, type: 'VEC3', min: [0, 0, 0], max: [1, 0, 1] },
      { bufferView: 1, componentType: 5126, count: 3, type: 'VEC3' },
      { bufferView: 2, componentType: 5123, count: 3, type: 'SCALAR' },
    ],
  }
  const bin = new ArrayBuffer(80)
  new Float32Array(bin, 0, 18).set([0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0])
  new Uint16Array(bin, 72, 3).set([0, 1, 2])
  edit(doc, bin, tour)
  const json = new TextEncoder().encode(JSON.stringify(doc))
  const length = Math.ceil(json.length / 4) * 4
  const buffer = new ArrayBuffer(28 + length + bin.byteLength)
  new Uint32Array(buffer, 0, 5).set([0x46546c67, 2, buffer.byteLength, length, 0x4e4f534a])
  new Uint8Array(buffer, 20, length).fill(32).set(json)
  new Uint32Array(buffer, 20 + length, 2).set([bin.byteLength, 0x004e4942])
  new Uint8Array(buffer, 28 + length).set(new Uint8Array(bin))
  return buffer
}

test('自包含模型保留导航信息、材质名、顶点法线与索引', async () => {
  const group = await loadModel(sample())
  assert.ok(group.isGroup)
  assert.equal(group.userData.tour.views[0].name, '示例')
  const mesh = group.getObjectByName('floor')
  assert.equal(mesh.material.name, 'floor')
  assert.equal(mesh.geometry.attributes.position.count, 3)
  assert.equal(mesh.geometry.attributes.normal.getY(0), 1)
  assert.deepEqual([...mesh.geometry.index.array], [0, 1, 2])
})

test('拒绝损坏的文件头、截断块和超过上限的文件', async () => {
  const invalid = sample()
  new DataView(invalid).setUint32(0, 0)
  for (const buffer of [invalid, sample().slice(0, -4), new ArrayBuffer(MAX_MODEL_BYTES + 1)]) {
    await assert.rejects(loadModel(buffer), /模型格式/)
  }
})

test('拒绝外部资源、扩展、嵌套节点、无效几何和异常导航信息', async () => {
  for (const edit of [
    doc => { doc.buffers[0].uri = 'other.bin' },
    doc => { doc.images = [] },
    doc => { doc.textures = [] },
    doc => { doc.nodes[0].children = [0] },
    doc => { doc.meshes[0].primitives[0].extensions = {} },
    doc => { doc.materials[0].pbrMetallicRoughness.baseColorTexture = { index: 0 } },
    doc => { doc.bufferViews[0].byteOffset = 4 },
    doc => { doc.accessors[1].count = 2 },
    (_, bin) => { new Uint16Array(bin, 72)[0] = 3 },
    (_, bin) => { new Float32Array(bin)[0] = NaN },
    (_, bin, tour) => { tour.views[0].roomId = 'R02' },
    (_, bin, tour) => { tour.floors[0].name = '<a>' },
    (_, bin, tour) => { tour.walls[0][3] = -1 },
  ]) await assert.rejects(loadModel(sample(edit)), /模型格式/)
})
