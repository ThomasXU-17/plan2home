import { buildWalls } from './home.js'

// 样板 01。用米表示平面 X、Y 和离地高度，饰面、灯位和五金尺寸为估算。
// 四角从右上开始，内外轮廓同为逆时针，灯槽横截面的对应点逐一对齐。
function rounded(x, X, y, Y, radius) {
  const points = []
  const centers = [[X-radius,Y-radius], [x+radius,Y-radius], [x+radius,y+radius], [X-radius,y+radius]]
  centers.forEach(([cx,cy], corner) => {
    for (let i = 0; i <= 10; i++) {
      const angle = (corner + i / 10) * Math.PI / 2
      points.push([cx + radius * Math.cos(angle), cy + radius * Math.sin(angle)])
    }
  })
  return points
}

function ceilings({ box, prism, disc, ring }, lounge) {
  // 统一归入顶板批次。发光面单独标记，鸟瞰时整个批次隐藏。
  function downlight(x, y, h, trim, core, depth) {
    disc('ceiling', x, y, trim, h - depth, h, 1, 4)
    disc('ceiling', x, y, core, h - .012, h - depth, 1, 1)
  }
  function cove(x, X, y, Y, margin = .21) {
    const path = (d, r) => rounded(x+d, X-d, y+d, Y-d, r)
    ring('ceiling', path(0,.003), path(margin,.224), 2.545, 2.650)
    ring('ceiling', path(margin-.026,.250), path(margin,.224), 2.648, 2.690)
    ring('ceiling', path(margin-.069,.293), path(margin-.030,.254), 2.650, 2.657, 2)
    ring('ceiling', path(margin+.056,.193), path(margin+.088,.161), 2.785, 2.796, 2)
    prism('ceiling', path(margin+.132,.135), 2.749, 2.798)
    for (const u of [x+margin+.31, X-margin-.31]) {
      for (const v of [y+margin+.32, Y-margin-.32]) downlight(u, v, 2.749, .036, .022, .011)
    }
  }
  if (lounge) cove(...lounge)
  else {
    cove(3.852, 8.798, 1.951, 8.398, .315) // 客餐厅
    cove(3.852, 8.798, .103, 1.947, .16)   // 临窗区
  }
  cove(.104, 3.295, 1.504, 4.496)        // 下侧次卧
  cove(9.005, 12.595, .713, 4.196)       // 主卧
  cove(6.403, 8.797, 8.505, 11.443)      // 书房
  cove(9.004, 11.796, 8.204, 11.443)     // 上侧次卧
  for (const [x,X,y] of [[4.45,7.97,8.153], [9.42,11.50,4.03]]) {
    box('ceiling', x, X, y, y+.124, 2.538, 2.54)
    for (let i = 0; i < 7; i++) {
      const offset = y + i * .019
      box('ceiling', x, X, offset, offset+.01, 2.531, 2.538)
    }
  }

  // 平吊顶沿两个方向各布置两列筒灯。
  const flat = [
    [2.152, 3.748, 4.705, 6.198, 2.550],   // 玄关
    [3.704, 6.196, 8.605, 11.448, 2.526],  // 厨房
    [10.303, 12.596, 4.304, 6.196, 2.515], // 主卫
    [10.055, 11.797, 6.405, 8.098, 2.510], // 客卫
    [8.905, 9.946, 6.405, 8.098, 2.510],   // 洗漱区
    [9.006, 10.196, 4.205, 6.192, 2.535],  // 过道
  ]
  for (const [x,X,y,Y,h] of flat) {
    box('ceiling', x, X, y, Y, h, 2.797)
    for (const u of [.36,.64]) {
      for (const v of [.26,.74]) downlight(x + (X-x)*u, y + (Y-y)*v, h, .038, .023, .010)
    }
  }
  for (const y of [2.35,2.93]) disc('ceiling', 8.54, y, .027, 2.538, 2.545, 1, 3)
}

// 将饰面局部坐标（横向、垂直于墙的方向、高度）换回户型坐标。
function along(box, horizontal) {
  if (horizontal) return box
  return (material, a, b, u, v, low, high) => box(material, u, v, a, b, low, high)
}

function doorFrame(box, [x,X,y,Y,head]) {
  const horizontal = X - x > Y - y
  const part = along(box, horizontal)
  const [a,b,u,v] = horizontal ? [x,X,y,Y] : [y,Y,x,X]
  for (const edge of [a,b-.026]) {
    part('sill', edge, edge+.026, u-.026, v+.026, .005, head)
    for (const offset of [u-.04,v+.026]) {
      part('sill', edge-.035, edge+.061, offset, offset+.014, .005, head+.044)
    }
  }
  part('sill', a+.026, b-.026, u-.025, v+.025, head-.032, head)
  part('sill', a-.035, b+.035, u-.040, u-.026, head, head+.044)

  // 厨房和主卫仅做门套。其余门扇按开启位置展示，下侧次卧向反侧开启。
  if (x === 4.45 || x === 10.2) return
  const reverse = x === 3.65
  const hinge = x === 9 ? a+.061 : b-.061
  const width = b - a - .058
  function leaf(material, l, r, start, stop, low, high) {
    const d1 = reverse ? u-.052-stop : v+.052+start
    const d2 = reverse ? u-.052-start : v+.052+stop
    part(material, hinge+l, hinge+r, d1, d2, low, high)
  }
  leaf('sill', -.021, .021, 0, width, .013, 2.067)
  for (let i = 0; i < 29; i++) {
    const d = .006 + i * (width-.012) / 29
    leaf('sill', -.024, .024, d, d+.013, .016, .14)
  }
  leaf('steel', -.035, .035, width-.109, width-.048, .938, 1.002)
  for (const r of [-.083,.071]) leaf('steel', r, r+.012, width-.213, width-.066, .964, .984)
  for (const z of [.2,1,1.86]) leaf('frame', -.024, .024, -.033, .016, z, z+.105)
}

function wallFinish(box, walls, id, outline, h, wood) {
  const bath = id === 'R08' || id === 'R09'
  const finish = bath || id === 'R03' ? 'floor' : 'wall'
  const trimHeight = id === 'R08' ? .86 : id === 'R09' ? .148 : .136
  // 只在室内轮廓与实体墙段重合处贴面，保留窗洞、过梁下方和无墙的通道。
  outline.forEach(([x,y], i) => {
    const [X,Y] = outline[(i+1) % outline.length]
    const horizontal = y === Y
    const part = along(box, horizontal)
    const fixed = horizontal ? y : x
    const start = horizontal ? x : y
    const end = horizontal ? X : Y
    for (const [l,r,f,k,low,high] of walls) {
      const [left,right,near,far] = horizontal ? [l,r,f,k] : [f,k,l,r]
      if (fixed !== near && fixed !== far) continue
      const a = Math.max(left, Math.min(start,end))
      const b = Math.min(right, Math.max(start,end))
      if (b-a < .008) continue
      const span = (s,t) => fixed === far ? [fixed+s,fixed+t] : [fixed-t,fixed-s]
      const bottom = Math.max(low,h+.005)
      if (bottom < high) part(finish, a, b, ...span(.0003,.003), bottom, high)
      if (low > h+.01 || high < .17 || (id === 'R07' && y === .1)) continue
      part(bath ? 'wet' : 'sill', a, b, ...span(.003,.012), h+.005, trimHeight)
      if (!wood) continue
      const n = Math.max(1,Math.round((b-a)/.032))
      const pitch = (b-a)/n
      for (let j = 0; j < n; j++) {
        const u = a + pitch * (j+.09)
        part('sill', u, u+pitch*.71, ...span(.012,.017), h+.005, trimHeight)
      }
    }
  })
}

function boards(box, id, outline) {
  const xs = outline.map(([x]) => x)
  const ys = outline.map(([,y]) => y)
  const x = Math.min(...xs)
  const X = id === 'R06' ? 3.30 : Math.max(...xs)
  const y = id === 'R07' ? .71 : Math.min(...ys)
  const Y = id === 'R06' ? 4.50 : id === 'R07' ? 4.20 : Math.max(...ys)
  // 主卧避开飘窗，次卧突出部分沿用下方连续面层。三排一组错缝铺板。
  for (let row = 0; y+row*.185 < Y-.004; row++) {
    const v = y + row*.185
    for (let u = x; u < X-.005;) {
      const width = u === x ? [.56,.96,1.34][row % 3] : 1.34
      const end = Math.min(u+width, X)
      box('terrace', u+.0006, end-.0006, v+.0006, Math.min(v+.185,Y)-.0006, .004, .006)
      u = end
    }
  }
}

export function buildSurfaces({ box, prism, disc, ring }, tour, lounge, layout) {
  ceilings({ box, prism, disc, ring }, lounge)
  if (layout.openStudy) {
    // 原隔墙厚度范围接平客厅面层和两侧吊顶，保留书房木地板与独立灯槽。
    box('floor', 6.4, 8.8, 8.4, 8.5, .0001, .004)
    box('ceiling', 6.4, 8.8, 8.398, 8.505, 2.545, 2.650)
  }
  // 复用毛坯墙段与门洞。这里只读取毫米尺寸，不生成第二套墙或行走边界。
  const walls = []
  buildWalls({
    box(material, x, X, y, Y, low, high) {
      if (material !== 'wall' || low === 0) return
      const wall = [x,X,y,Y,low,high].map(mm => mm / 1000)
      walls.push(wall)
      if (low >= 2100 && low <= 2300) {
        box('floor', x/1000, X/1000, y/1000, Y/1000, .0001, .005)
        if (low === 2100) doorFrame(box, wall)
      }
    },
  }, layout)
  for (const { id, polygon } of tour.floors) {
    if (id === 'R12') continue
    const outline = polygon.map(([x,z]) => [x,-z])
    const h = ['R08','R09','R11'].includes(id) ? -.01 : 0
    const wood = ['R04','R05','R06','R07'].includes(id)
    prism(wood ? 'terrace' : 'floor', outline, h+.0001, h+.004)
    wallFinish(box, walls, id, outline, h, wood)
    if (wood) boards(box, id, outline)
  }
  for (let j = 0; j < 5; j++) {
    const x = 4.54 + j * .985
    const y = 1.26 + j * 1.57
    box('wet', x, x+.0014, .105, layout.openStudy && x > 6.4 ? 8.5 : 8.39, .004, .00435)
    box('wet', 3.85, 8.8, y, y+.0015, .004, .00437)
  }
}
