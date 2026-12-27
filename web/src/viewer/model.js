import { BufferAttribute, BufferGeometry, Group, Mesh, MeshStandardMaterial } from 'three'

// 仅接受 scripts/export/export-web.py 的自包含格式。没有资源解析器，也不加载 URL。
export const MAX_MODEL_BYTES = 16 * 1024 * 1024
const materials = new Set([
  'wall', 'cap', 'ceiling', 'slab', 'floor', 'terrace', 'wet',
  'frame', 'seal', 'steel', 'door', 'sill', 'railing', 'glass',
])

function check(ok) {
  if (!ok) throw new Error('模型格式不符，请选择由 Plan2Home 导出的完整 GLB。')
}

function fields(obj, ...names) {
  check(obj && typeof obj === 'object' && !Array.isArray(obj)
    && Object.keys(obj).length === names.length && names.every(n => Object.hasOwn(obj, n)))
}

const list = (a, max) => Array.isArray(a) && a.length > 0 && a.length <= max
const tuple = (p, size) => Array.isArray(p) && p.length === size
  && p.every(v => Number.isFinite(v) && Math.abs(v) <= 1000)
const label = s => typeof s === 'string' && /^[\p{L}\p{N} ._·（）()-]{1,40}$/u.test(s)
const fraction = v => Number.isFinite(v) && v >= 0 && v <= 1

export function validateTour(tour) {
  fields(tour, 'views', 'walls', 'floors')
  const { views, floors, walls } = tour
  check(list(views, 128) && list(floors, 128) && list(walls, 4096))
  const rooms = new Set()
  for (const f of floors) {
    fields(f, 'id', 'name', 'center', 'polygon')
    check(typeof f.id === 'string' && /^R\d{2,3}$/.test(f.id) && !rooms.has(f.id))
    check(label(f.name) && tuple(f.center, 2) && list(f.polygon, 256)
      && f.polygon.length >= 3 && f.polygon.every(p => tuple(p, 2)))
    rooms.add(f.id)
  }
  for (const w of walls) check(tuple(w, 4) && w[0] < w[2] && w[1] < w[3])
  const ids = new Set()
  for (const v of views) {
    fields(v, 'id', 'name', 'roomId', 'position', 'target', 'fov')
    check(Number.isSafeInteger(v.id) && v.id > 0 && !ids.has(v.id) && rooms.has(v.roomId))
    check(label(v.name) && Number.isFinite(v.fov) && v.fov > 1 && v.fov < 179)
    check(tuple(v.position, 3) && tuple(v.target, 3)
      && Math.hypot(v.position[0] - v.target[0], v.position[2] - v.target[2]) > 1e-5)
    ids.add(v.id)
  }
}

function container(buffer, maxBatches) {
  check(buffer instanceof ArrayBuffer && buffer.byteLength >= 32 && buffer.byteLength <= MAX_MODEL_BYTES)
  const view = new DataView(buffer)
  const u32 = offset => view.getUint32(offset, true)
  check(u32(0) === 0x46546c67 && u32(4) === 2 && u32(8) === buffer.byteLength)
  const length = u32(12)
  const start = 28 + length
  check(u32(16) === 0x4e4f534a && length <= 512 * 1024 && length % 4 === 0 && start < buffer.byteLength)
  const size = u32(start - 8)
  check(u32(start - 4) === 0x004e4942 && size % 4 === 0 && start + size === buffer.byteLength)
  let doc
  try {
    const text = new TextDecoder('utf-8', { fatal: true }).decode(new Uint8Array(buffer, 20, length))
    doc = JSON.parse(text)
  } catch {
    throw new Error('无法读取 GLB 模型信息，请重新导出。')
  }
  fields(doc, 'asset', 'scene', 'scenes', 'meshes', 'nodes', 'materials', 'bufferViews', 'accessors', 'buffers')
  fields(doc.asset, 'version')
  check(doc.asset.version === '2.0' && doc.scene === 0 && list(doc.scenes, 1) && list(doc.buffers, 1))
  fields(doc.buffers[0], 'byteLength')
  check(doc.buffers[0].byteLength === size)
  const scene = doc.scenes[0]
  fields(scene, 'nodes', 'extras')
  fields(scene.extras, 'tour')
  validateTour(scene.extras.tour)
  check(list(doc.meshes, maxBatches))
  const n = doc.meshes.length
  for (const a of [scene.nodes, doc.nodes, doc.materials]) check(Array.isArray(a) && a.length === n)
  for (const a of [doc.bufferViews, doc.accessors]) check(Array.isArray(a) && a.length === n * 3)
  return { doc, scene, start }
}

// 每批次顺序固定为 position、normal、indices，数据紧密排列且四字节对齐。
// 边界检查通过后直接引用原始 ArrayBuffer，避免再复制一份几何数据。
function readGeometry(buffer, doc, scene, start, allowed) {
  let cursor = 0
  const seen = new Set()
  function attribute(i, kind) {
    const a = doc.accessors[i]
    const b = doc.bufferViews[i]
    const index = kind === 'indices'
    const bounds = kind === 'position' ? ['min', 'max'] : []
    fields(a, 'bufferView', 'componentType', 'count', 'type', ...bounds)
    if (bounds.length) check(tuple(a.min, 3) && tuple(a.max, 3))
    fields(b, 'buffer', 'byteOffset', 'byteLength', 'target')
    check(a.bufferView === i && a.type === (index ? 'SCALAR' : 'VEC3'))
    check(Number.isSafeInteger(a.count) && a.count > 0 && a.count <= MAX_MODEL_BYTES / 2)
    check(b.buffer === 0 && b.byteOffset === cursor && b.target === (index ? 34963 : 34962))
    check(index ? [5123, 5125].includes(a.componentType) : a.componentType === 5126)
    const Type = index ? (a.componentType === 5123 ? Uint16Array : Uint32Array) : Float32Array
    const count = a.count * (index ? 1 : 3)
    check(b.byteLength === count * Type.BYTES_PER_ELEMENT && start + cursor + b.byteLength <= buffer.byteLength)
    const array = new Type(buffer, start + cursor, count)
    cursor += Math.ceil(b.byteLength / 4) * 4
    return array
  }

  const batches = doc.meshes.map((mesh, i) => {
    fields(mesh, 'name', 'primitives')
    const { name } = mesh
    check(allowed(name) && !seen.has(name) && list(mesh.primitives, 1))
    seen.add(name)
    const node = doc.nodes[i]
    fields(node, 'name', 'mesh')
    check(scene.nodes[i] === i && node.mesh === i && node.name === name)
    const mat = doc.materials[i]
    fields(mat, 'name', 'pbrMetallicRoughness', ...(name === 'glass' ? ['alphaMode'] : []))
    check(mat.name === name && (name !== 'glass' || mat.alphaMode === 'BLEND'))
    const pbr = mat.pbrMetallicRoughness
    fields(pbr, 'baseColorFactor', 'roughnessFactor', 'metallicFactor')
    check(tuple(pbr.baseColorFactor, 4) && pbr.baseColorFactor.every(fraction)
      && fraction(pbr.roughnessFactor) && fraction(pbr.metallicFactor))
    const prim = mesh.primitives[0]
    fields(prim, 'attributes', 'indices', 'material')
    fields(prim.attributes, 'POSITION', 'NORMAL')
    const base = 3 * i
    check(prim.material === i && prim.attributes.POSITION === base
      && prim.attributes.NORMAL === base + 1 && prim.indices === base + 2)
    const position = attribute(base, 'position')
    const normal = attribute(base + 1, 'normal')
    const indices = attribute(base + 2, 'indices')
    check(position.length === normal.length && indices.length % 3 === 0)
    check(indices.every(v => v < position.length / 3) && position.every(v => Math.abs(v) <= 1000))
    for (let j = 0; j < normal.length; j += 3) {
      const norm2 = normal[j] ** 2 + normal[j + 1] ** 2 + normal[j + 2] ** 2
      check(Math.abs(norm2 - 1) < .001)
    }
    return { name, position, normal, indices, pbr }
  })
  check(start + cursor === buffer.byteLength)
  return batches
}

// 本机装修增量与手动选取的毛坯分别限制批次数和材质名。二者共用完整的容器和几何校验。
export function readBatches(buffer, maxBatches, allowed) {
  const { doc, scene, start } = container(buffer, maxBatches)
  const batches = readGeometry(buffer, doc, scene, start, allowed)
  return { batches, tour: scene.extras.tour }
}

export async function loadModel(buffer) {
  const { batches, tour } = readBatches(buffer, materials.size, name => materials.has(name))
  const group = new Group()
  group.userData.tour = tour
  for (const { name, position, normal, indices } of batches) {
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new BufferAttribute(position, 3))
    geometry.setAttribute('normal', new BufferAttribute(normal, 3))
    geometry.setIndex(new BufferAttribute(indices, 1))
    const mesh = new Mesh(geometry, new MeshStandardMaterial({ name }))
    mesh.name = name
    group.add(mesh)
  }
  return group
}
