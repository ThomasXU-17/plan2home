import { BufferAttribute, BufferGeometry, Float32BufferAttribute, Group, Mesh, MeshStandardMaterial, ShapeUtils, Vector2 } from 'three'
import { makeTour } from './tour.js'

// 设计参数使用图纸毫米，XY 从图纸左下方向右、向上。渲染时统一转为米制 X、Y 高、Z 向下。
const height = 2800, slab = 130, bedding = 20, drop = 10

// 按材质积累平面和立面，各个面独用其法线，保留墙角硬边。
function builder(group, withLights) {
  const parts = new Map()
  function face(name, points, triangles, fixture = 0) {
    if (!parts.has(name)) parts.set(name, { vertices: [], indices: [], fixtures: [] })
    const { vertices, indices, fixtures } = parts.get(name)
    const start = vertices.length / 3
    for (const [x, y, h] of points) vertices.push(x / 1000, h / 1000, -y / 1000)
    if (withLights) for (let i = 0; i < points.length; i++) fixtures.push(fixture)
    for (const [a, b, c] of triangles) indices.push(start + a, start + b, start + c)
  }

  const quad = [[0, 1, 2], [0, 2, 3]]
  function prism(name, outline, low, high, top = name, fixture = 0) {
    const path = outline.map(([x, y]) => new Vector2(x, y))
    if (ShapeUtils.isClockWise(path)) path.reverse()
    const triangles = path.length === 4 ? quad : ShapeUtils.triangulateShape(path, [])
    const upper = path.map(({ x, y }) => [x, y, high])
    const lower = path.map(({ x, y }) => [x, y, low])
    face(top, upper, triangles, fixture)
    face(name, lower, triangles.map(([a, b, c]) => [a, c, b]), fixture)
    for (let i = 0; i < path.length; i++) {
      const j = (i + 1) % path.length
      face(name, [lower[i], lower[j], upper[j], upper[i]], quad, fixture)
    }
  }

  function box(name, x1, x2, y1, y2, low, high, { top, barrier = false } = {}) {
    if (x2 <= x1 || y2 <= y1 || high <= low) throw new Error('构件尺寸有误：' + name)
    prism(name, [[x1, y1], [x2, y1], [x2, y2], [x1, y2]], low, high, top)
    // 与导出器的通行规则一致，保留门洞和推拉扇开启一侧的缺口。
    if (low <= 1800 && high >= 50 && (barrier || ['wall', 'door', 'glass'].includes(name))) {
      const bounds = [x1, -y2, x2, -y1].map(mm => Math.round(mm * 10) / 10000)
      group.userData.tour.walls.push(bounds)
    }
  }

  function finish() {
    for (const [name, { vertices, indices, fixtures }] of parts) {
      const geometry = new BufferGeometry()
      geometry.setAttribute('position', new Float32BufferAttribute(vertices, 3))
      if (withLights) geometry.setAttribute('fixture', new BufferAttribute(Uint8Array.from(fixtures), 1))
      geometry.setIndex(indices)
      geometry.computeVertexNormals()
      const mesh = new Mesh(geometry, new MeshStandardMaterial({ name }))
      mesh.name = name
      group.add(mesh)
    }
    return group
  }
  return { box, prism, face, finish }
}

function buildFloors({ prism }, floors) {
  const footprint = [
    [-100, -100], [12950, -100], [12950, 800], [12800, 800], [12800, 6400],
    [12000, 6400], [12000, 11650], [3500, 11650], [3500, 8400], [3650, 8400],
    [3650, 6400], [1950, 6400], [1950, 5400], [-100, 5400],
  ]
  prism('slab', footprint, -bedding - slab, -bedding)
  prism('ceiling', footprint, height, height + slab)
  for (const { id, polygon } of floors) {
    const outline = polygon.map(([x, z]) => [x * 1000, -z * 1000])
    const wet = id === 'R08' || id === 'R09'
    const outdoor = id === 'R11' || id === 'R12'
    const low = id === 'R12' ? -bedding - slab : -bedding
    prism(wet ? 'wet' : outdoor ? 'terrace' : 'floor', outline, low, wet || outdoor ? -drop : 0)
    if (id === 'R12') prism('ceiling', outline, height, height + slab)
  }
}

// 构件局部坐标依次为洞内横向区间、相对墙中线的偏移区间和离地高度区间。
function buildWindow(part, width, sill, head, panes, bottomSide, bay) {
  const base = sill + 54, top = head - 51
  part('frame', 0, width, -45, 45, sill, base)
  part('frame', 0, width, -45, 45, top, head)
  for (const x of [0, width - 46]) part('frame', x, x + 46, -45, 45, base, top)
  if (!bay) part('sill', 0, width, bottomSide ? 45 : -120, bottomSide ? 120 : -45, sill - 4, sill + 22)

  const divisions = [
    [], [0, width], [0, width / 2, width],
    [0, width * .255, width * .745, width], [0, 790, width / 2, width - 790, width],
  ][panes]
  for (const x of divisions.slice(1, -1)) part('frame', x - 24, x + 24, -43, 43, base, top)
  for (let i = 0; i < panes; i++) {
    let left = divisions[i] + (i === 0 ? 46 : 24)
    let right = divisions[i + 1] - (i === panes - 1 ? 46 : 24)
    let low = base, high = top
    if (i === 0 || i === panes - 1) {
      if (bay || panes === 4) {
        part('glass', left, right, -4, 4, low, 895)
        part('frame', left, right, -42, 42, 895, 933)
        low = 933
      }
      for (const x of [left, right - 21]) part('frame', x, x + 21, -36, 36, low, high)
      for (const h of [low, high - 21]) part('frame', left + 21, right - 21, -36, 36, h, h + 21)
      left += 21
      right -= 21
      low += 21
      high -= 21
      const grip = i === 0 ? right + 8 : left - 8
      part('frame', grip - 9, grip + 9, bottomSide ? 35 : -80, bottomSide ? 80 : -35, low + 420, low + 450)
      part('frame', grip - 9, grip + 9, bottomSide ? 70 : -85, bottomSide ? 85 : -70, low + 305, low + 450)
    }
    part('glass', left, right, -4, 4, low, high)
  }
}

function buildDoor(part, width, head, type, openEntry) {
  for (const x of [0, width - 48]) part('frame', x, x + 48, -48, 48, 0, head, true)
  part('frame', 48, width - 48, -48, 48, head - 48, head)
  part('frame', 48, width - 48, -45, 45, 0, 12)
  if (type === 'entry') {
    // 入户主扇朝公区外开 90°。主扇及锁具绕右侧外角转动，副扇留在原位。
    const pivot = width - 50
    const main = openEntry
      ? (m,x,X,d,D,h,H) => part(m,pivot+d-33,pivot+D-33,33+pivot-X,33+pivot-x,h,H)
      : part
    for (const [left, right, leaf] of [[50, 368, part], [372, pivot, main]]) {
      leaf('door', left, right, -33, 33, 14, head - 50)
      for (const x of [left + 26, right - 28]) leaf('seal', x, x + 2, -35, -33, 18, head - 54)
    }
    for (const side of [-1, 1]) {
      const lock = (material, x, end, near, far, low, high) =>
        main(material, x, end, side > 0 ? near : -far, side > 0 ? far : -near, low, high)
      lock('frame', 402, 462, 33, 52, 864, 1160)
      lock('steel', 423, 441, 52, 100, 995, 1015)
      lock('steel', 423, 550, 96, 114, 995, 1015)
      lock('steel', 743, 767, 32, 41, 1490, 1514)
    }
  }
  if (type === 'sliding') {
    // 双轨推拉扇叠在靠左一侧，右侧留通道。
    for (const [depth, shift] of [[-21, 0], [21, 25]]) {
      const left = 50 + shift, right = width / 2 + 12 + shift
      for (const x of [left, right - 40]) part('frame', x, x + 40, depth - 17, depth + 17, 12, head - 48, true)
      for (const [a, b] of [[12, 66], [head - 90, head - 48]]) {
        part('frame', left + 40, right - 40, depth - 17, depth + 17, a, b)
      }
      part('glass', left + 40, right - 40, depth - 4, depth + 4, 66, head - 90)
    }
  }
}

export function buildWalls({ box }, layout = {}) {
  // 每个洞口只定义一次。未指定门型时只留净洞，窗洞高度从窗台起算。
  const door = (at, width, type, head = 2100) => ({ at, width, type, head, sill: 0 })
  const window = (at, width, sill, panes, side) =>
    ({ at, width, sill, head: 2400, panes, bottomSide: side === 'lower' || side === 'bay', bay: side === 'bay' })
  const fullWindow = (at, width) => window(at, width, 100, 4, 'lower')
  const balconyDoor = at => door(at, 2300, 'sliding', 2300)
  function wall(alongX, start, end, a, b, cuts) {
    const mid = (a + b) / 2
    function segment(material, from, to, d1, d2, low, high, barrier) {
      const top = material === 'wall' && high === height ? 'cap' : material
      if (alongX) box(material, from, to, d1, d2, low, high, { top, barrier })
      else box(material, d1, d2, from, to, low, high, { top, barrier })
    }
    let cursor = start
    for (const { at, width, sill, head, panes, type, bottomSide, bay } of cuts) {
      const stop = at + width
      if (at < cursor || stop > end) throw new Error('洞口重叠或越过墙端')
      if (at > cursor) segment('wall', cursor, at, a, b, -bedding, height)
      segment(sill ? 'wall' : 'floor', at, stop, a, b, -bedding, sill)
      segment('wall', at, stop, a, b, head, height)
      const part = (name, x1, x2, d1, d2, low, high, barrier) =>
        segment(name, at + x1, at + x2, mid + d1, mid + d2, low, high, barrier)
      if (panes) buildWindow(part, width, sill, head, panes, bottomSide, bay)
      if (type) buildDoor(part, width, head, type, layout.openEntry)
      cursor = stop
    }
    if (cursor < end) segment('wall', cursor, end, a, b, -bedding, height)
  }
  const horizontal = (x1, x2, y1, y2, ...cuts) => wall(true, x1, x2, y1, y2, cuts)
  const vertical = (y1, y2, x1, x2, ...cuts) => wall(false, y1, y2, x1, x2, cuts)

  // 厨房、书房、上侧次卧及客卫。两个上阳台出口共用同一种双轨移门。
  horizontal(3500, 12000, 11450, 11650,
    window(4250, 1550, 1000, 2), balconyDoor(6400),
    layout.bedroomSlider ? balconyDoor(9000) : window(9000, 2300, 900, 3))
  vertical(8500, 11450, 3500, 3700)
  horizontal(3700, 3850, 8500, 8600)
  vertical(8500, 11450, 6200, 6400)
  vertical(8100, 11450, 8800, 9000)
  if (layout.openStudy) {
    horizontal(3500, 6400, 8400, 8500, door(4450, 1000))
    box('floor', 6400, 8800, 8400, 8500, -bedding, 0)
  } else horizontal(3500, 8800, 8400, 8500, door(4450, 1000), door(7700, 900))
  vertical(6400, 11450, 11800, 12000, window(6700, 850, layout.bathSill ?? 1400, 1))
  horizontal(9000, 11800, 8100, 8200, door(9000, 900))
  vertical(6400, 8100, 9950, 10050, door(7150, 800))
  vertical(6400, 7000, 8800, 8900)
  const court = layout.courtWindow
  if (court && (court.at < 12000 || court.at + court.width > 12600))
    throw new Error('北侧窗洞越过外墙转角')
  horizontal(8800, 12800, 6200, 6400, ...(court ? [window(court.at, court.width, layout.bathSill, 1)] : []))

  // 主卧、主卫与飘窗。
  vertical(100, 6200, 8800, 9000, door(4600, 900))
  vertical(800, 6200, 12600, 12800, ...(court ? [] : [window(5350, 850, 1400, 1)]))
  horizontal(10200, 12600, 4200, 4300)
  vertical(4300, 6200, 10200, 10300, door(4450, 800))
  vertical(100, 800, 12750, 12950)
  horizontal(12600, 12750, 700, 800)
  horizontal(8800, 12950, -100, 100, window(9000, 3600, 450, 3, 'bay'))
  box('floor', 12600, 12750, 100, 700, -bedding, 0)
  box('wall', 9000, 12750, 100, 700, 0, 426)
  box('sill', 9000, 12750, 100, 710, 426, 450)

  // 入户、下侧次卧、电视墙退进及下侧阳台。
  vertical(6400, 8400, 3650, 3850)
  horizontal(1950, 3850, 6200, 6400, door(2250, 1200, 'entry', 2200))
  vertical(5400, 6200, 1950, 2150)
  horizontal(-100, 2150, 5200, 5400)
  vertical(4700, 5200, 1950, 2150)
  horizontal(1950, 3850, 4500, 4700)
  vertical(4700, 5000, 3750, 3850)
  vertical(3300, 4500, 3650, 3850, door(3450, 900))
  horizontal(3300, 3850, 3200, 3300)
  vertical(1300, 3200, 3300, 3400)
  horizontal(3300, 3850, 1200, 1300)
  vertical(100, 1200, 3750, 3850, door(200, 900, 'frame', 2200))
  vertical(100, 5200, -100, 100)
  horizontal(100, 3300, 1400, 1500, door(850, 2400, 'sliding', 2200))
  horizontal(-100, 3850, -100, 100, layout.fullBalcony ? fullWindow(500, 2700) : window(500, 2700, 1200, 3, 'lower'))
  horizontal(3850, 8800, -100, 100, fullWindow(4450, 4350))
}

function buildRailing({ box }) {
  const path = [
    [3500, 10650], [1400, 10650], [1400, 12650], [3650, 12650],
    [3650, 13250], [11850, 13250], [11850, 11650],
  ]
  const base = -drop, top = base + 1200
  for (let i = 1; i < path.length; i++) {
    const [x, y] = path[i - 1], [u, v] = path[i]
    const span = (r, low, high, barrier) => box('railing', Math.min(x, u) - r, Math.max(x, u) + r,
      Math.min(y, v) - r, Math.max(y, v) + r, low, high, { barrier })
    span(28, top - 42, top, true)
    span(13, base + 79, base + 106)
    const length = Math.hypot(u - x, v - y)
    const panels = Math.ceil(length / 1175)
    const spacing = Math.ceil(length / panels / 113)
    const n = panels * spacing
    for (let j = 0; j < n; j++) {
      const post = j % spacing === 0, r = post ? 21 : 8
      const cx = x + (u - x) * j / n - (i === 1 && j === 0 ? 23 : 0)
      const cy = y + (v - y) * j / n
      box('railing', cx - r, cx + r, cy - r, cy + r, post ? base : base + 106, top - 42)
    }
  }
  box('railing', 11829, 11871, 11651, 11693, base, top - 42)
  box('slab', 1450, 3450, 12100, 12600, base, base + 120, { barrier: true })
}

// 各版本从同一主体开始构建，饰面和灯具加入对应的材质批次。
export function buildHome(decorate, layout) {
  const group = new Group()
  group.userData.tour = makeTour()
  const b = builder(group, !!decorate)
  buildFloors(b, group.userData.tour.floors)
  buildWalls(b, layout)
  buildRailing(b)
  decorate?.(b, group.userData.tour)
  return b.finish()
}

export function createHome() {
  return buildHome()
}
