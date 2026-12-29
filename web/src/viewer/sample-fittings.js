// 样板 01 的固定柜体、隔断和设备。单位米，X 向右、Y 向图上、Z 向上。
// 尺寸、分扇与材质按参考画面估算。碰撞边界由漫游数据统一管理。
export function buildFittings({ box, prism, beam, disc }, openLounge=false, layout={}) {
  // 柜面横向沿墙展开，深度从背墙向使用者量取。
  function face(direction, back) {
    const xDepth = direction === 'east' || direction === 'west'
    const sign = direction === 'east' || direction === 'north' ? 1 : -1
    return (material, a, b, near, far, low, high, fixture = 0) => {
      const start = sign > 0 ? back + near : back - far
      const end = sign > 0 ? back + far : back - near
      if (xDepth) box(material, start, end, a, b, low, high, fixture)
      else box(material, a, b, start, end, low, high, fixture)
    }
  }

  function cabinet(front, a, b, depth, low, high, count, material, handles = false) {
    front(material, a, b, .014, depth - .023, low, high)
    const width = (b - a) / count
    for (let j = 0; j < count; j++) {
      const left = a + j * width, right = left + width
      front(material, left + .002, right - .002, depth - .022, depth, low + .004, high - .004)
      if (handles) {
        const center = j % 2 === 0 ? right - .047 : left + .047
        front('frame', center - .009, center + .009, depth, depth + .016, .935, 1.178)
      }
    }
  }

  function switches(front, x, height = .97, width = .17, depth = .005) {
    front('frame', x - width / 2, x + width / 2, depth, depth + .01, height - .04, height + .04)
    for (let j = 0; j < 2; j++) {
      const left = x + width * (j - 1) / 2
      front(j ? 'seal' : 'steel', left + .004, left + width / 2 - .004,
        depth + .01, depth + .013, height - .037, height + .037)
    }
  }

  function ribs(material, x, X, y, Y, z, top, alongX, pitch) {
    const start = alongX ? x : y
    const length = (alongX ? X : Y) - start
    const count = Math.max(1, Math.round(length / pitch))
    const step = length / count
    for (let j = 0; j < count; j++) {
      const a = start + step * (j + .09), b = a + step * .71
      if (alongX) box(material, a, b, y, Y, z, top)
      else box(material, x, X, a, b, z, top)
    }
  }

  // 玄关双门柜与开放格。灯带分组 2 为氛围照明，3 为重点照明。
  const entry = face('north', 4.70)
  cabinet(entry, 2.17, 3.229, .368, .012, 2.54, 2, 'sill', true)
  entry('sill', 3.229, 3.599, .018, .055, .2, 2.54)
  entry('sill', 3.599, 3.624, .014, .368, .006, 2.54)
  cabinet(entry, 3.23, 3.599, .354, .183, .812, 1, 'sill')
  for (const z of [.812, 1.285, 1.728, 2.173, 2.502]) {
    entry('sill', 3.23, 3.599, .054, .367, z, z + .034)
    entry('cap', 3.25, 3.58, .308, .335, z - .005, z, 2)
  }
  entry('frame', 3.346, 3.48, .355, .359, .785, .811)
  ribs('sill', 2.155, 2.17, 5.08, 6.18, .14, 2.545, false, .026)

  // 客厅硬包和侧墙。板缝留空，便于洗墙灯照出分格。
  const living = face('west', 8.80)
  const panels = openLounge ? [[.123, 3.15], [3.15, 3.97]] : [[.123, 1.92], [1.96, 3.15], [3.15, 3.97]]
  for (const [a, b] of panels) {
    for (const [z, top] of [[.136, .78], [.78, 1.43], [1.43, 2.08], [2.08, 2.54]]) {
      living('wall', a + .001, b - .001, .004, .022, z + .001, top - .001)
    }
  }
  for (const [a, b] of [[3.97, 4.58], [5.516, 6.195]]) {
    living('sill', a + .002, b - .002, .004, .025, .136, 2.54)
  }
  switches(living, 4.24, 1.15, .09, .025)
  box('sill', 3.405, 3.437, 1.31, 3.18, .138, 2.58)

  // 窗前五扇浅框玻璃，第三扇叠到第四扇内侧，留出中央通道。
  if (!openLounge) {
    for (let j = 0; j < 5; j++) {
      const x = 3.46 + (j === 2 ? 3 : j) * 1.059
      const y = j === 2 ? 1.968 : 1.908
      for (const a of [x, x + 1.025]) box('sill', a, a + .033, y - .022, y + .022, .01, 2.544)
      for (const z of [.007, 2.511]) box('sill', x + .033, x + 1.025, y - .02, y + .02, z, z + .033)
      box('glass', x + .033, x + 1.025, y - .005, y + .005, .04, 2.511)
      box('cap', x + .033, x + 1.025, y + .005, y + .006, 1.02, 1.098)
    }
    box('sill', 3.452, 8.775, 1.876, 1.995, 2.54, 2.564)
    box('railing', 3.452, 8.775, 1.876, 1.995, .005, .009)
  }

  // 窗内护栏，顶部和底部为贯通横档。
  function rail(x, X, y, z, top) {
    for (const h of [z, top - .026]) box('seal', x, X, y, y + .031, h, h + .026)
    const count = Math.round((X - x) / .128)
    for (let j = 0; j <= count; j++) {
      const a = x + .01 + (X - x - .02) * j / count, r = j % 8 === 0 ? .014 : .007
      box('seal', a - r, a + r, y + .005, y + .024, z + .026, top - .026)
    }
  }
  const fullRail = (x, X) => rail(x, X, .153, .432, 1.145)
  fullRail(4.465, 8.76)
  rail(9.025, 12.565, .155, .47, 1.14)
  if (layout.fullBalcony) fullRail(.52, 3.18)
  else rail(.52, 3.18, .16, .46, 1.12)
  if (!layout.bedroomSlider) rail(9.02, 11.28, 11.362, .89, 1.155)

  // 餐边柜、层板照明和餐厅格栅。
  const dining = face('east', 3.85)
  cabinet(dining, 6.418, 8.33, .427, .062, .825, 5, 'sill')
  dining('sill', 6.413, 8.34, .013, .445, .825, .866)
  dining('door', 6.416, 8.335, .004, .024, .866, 2.54)
  ribs('door', 3.874, 3.885, 6.416, 8.335, .866, 2.54, false, .019)
  for (const y of [6.395, 8.335]) dining('sill', y, y + .021, .012, .445, .005, 2.54)
  for (const z of [1.375, 1.895, 2.465]) {
    dining('door', 6.42, 8.334, .037, .318, z, z + .031)
    dining('cap', 6.44, 8.32, .258, .275, z - .005, z, 2)
  }
  switches(dining, 8.07, 1.16, .152, .04)
  const panelEnd = layout.openStudy ? 6.4 : 7.642
  box('sill', 5.495, panelEnd, 8.371, 8.396, .136, 2.542)
  ribs('sill', 5.495, panelEnd, 8.356, 8.371, .136, 2.542, true, .023)

  // 次卧与主卧通顶柜、主卧三段式背景及飘窗石台面。
  cabinet(face('south', 5.2), .12, 1.934, .639, .006, 2.266, 4, 'sill', true)
  box('frame', .12, 1.934, 4.59, 5.18, 2.266, 2.575)
  ribs('sill', .12, 1.934, 4.56, 4.59, 2.266, 2.575, true, .036)
  cabinet(face('south', 4.2), 10.247, 12.545, .575, .006, 2.54, 5, 'sill', true)
  const master = face('west', 12.6)
  for (const [a, b] of [[.73, 1.224], [1.224, 3.119], [3.119, 3.61]]) {
    master('railing', a, b, .005, .036, .009, 2.545)
    master('wall', a + .024, b - .024, .036, .052, .028, 2.522)
  }
  for (const y of [.97, 3.355]) {
    switches(master, y, .75, .21, .053)
    switches(master, y, .292, .09, .053)
  }
  box('cap', 9.009, 12.731, .109, .708, .45, .466)
  for (const [side, x, y] of [['east', 6.40, 10.37], ['west', 11.8, 10.38], ['east', .10, 2.058], ['east', 9, 2.15]]) {
    const wall = face(side, x)
    switches(wall, y, .785)
    switches(wall, y + .527, .286, .09)
  }

  // 厨房 U 形柜体和操作区。窗边台面分块围合水槽。
  const left = face('east', 3.70), right = face('west', 6.20), windowSide = face('south', 11.45)
  cabinet(left, 8.625, 11.432, .565, .094, .831, 5, 'door')
  cabinet(left, 8.634, 10.93, .327, 1.605, 2.518, 5, 'door')
  cabinet(windowSide, 4.281, 5.62, .57, .091, .831, 3, 'door')
  cabinet(right, 8.524, 10.27, .571, .08, 2.52, 3, 'door')
  cabinet(right, 10.27, 10.875, .57, .08, 2.519, 1, 'door')
  cabinet(right, 10.876, 11.43, .57, .09, .831, 1, 'door')
  left('cap', 8.611, 11.44, .012, .59, .831, .867)
  left('cap', 8.612, 11.432, .004, .025, .867, 1.604)
  left('cap', 8.695, 10.895, .274, .297, 1.598, 1.605, 3)
  left('steel', 9.025, 9.898, .028, .402, 1.543, 1.598)
  left('seal', 9.105, 9.86, .098, .526, .867, .883)
  for (const y of [9.29, 9.677]) {
    disc('steel', 3.978, y, .113, .883, .899)
    disc('seal', 3.978, y, .083, .899, .92)
    for (const [u, v] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
      beam('seal', [3.978 + .078 * u, y + .078 * v], [3.978 + .139 * u, y + .139 * v], .012, .884, .93)
    }
    disc('steel', 4.178, y, .024, .883, .922)
  }
  for (const z of [.435, 1.068]) {
    right('seal', 10.28, 10.866, .572, .587, z, z + .62)
    right('steel', 10.324, 10.819, .59, .625, z + .473, z + .497)
    right('steel', 10.289, 10.851, .587, .591, z + .523, z + .528)
  }
  for (const bounds of [
    [4.29, 4.638, .014, .598], [5.335, 5.62, .014, .598], [4.638, 5.335, .014, .105],
    [4.638, 5.335, .498, .598], [5.62, 6.18, .014, .57],
  ]) windowSide('cap', ...bounds, .83, .867)
  windowSide('seal', 4.638, 5.335, .105, .498, .831, .836)
  for (const bounds of [
    [4.63, 4.65, .097, .508], [5.323, 5.345, .097, .508],
    [4.65, 5.323, .097, .115], [4.65, 5.323, .49, .508],
  ]) windowSide('steel', ...bounds, .836, .873)

  function tap(x, y, dx, dy, z, material, height) {
    const top = z + height
    disc(material, x, y, .018, z, top)
    beam(material, [x, y], [x + dx, y + dy], .027, top - .029, top)
    disc(material, x + dx, y + dy, .015, top - .057, top)
    disc(material, x + .04, y, .01, z, z + .1)
  }
  tap(5.003, 11.376, 0, -.213, .867, 'seal', .267)
  for (const y of [8.69, 10.625]) switches(left, y, 1.149, .114, .026)

  // 主卫与洗漱区采用悬空浴柜、石质台面和三扇镜柜。
  function vanity(side, back, a, b, material) {
    const front = face(side, back), center = (a + b) / 2
    cabinet(front, a, b, .478, .192, .782, 2, material)
    front('sill', a, b, .018, .51, .783, .856)
    for (const bounds of [
      [a, center - .267, .018, .51], [center + .267, b, .018, .51],
      [center - .267, center + .267, .018, .122], [center - .267, center + .267, .435, .51],
    ]) front('sill', ...bounds, .856, .883)
    front('cap', center - .267, center + .267, .122, .435, .856, .865)
    front('sill', a, b, .015, .146, 1.144, 2.223)
    for (let j = 0; j < 3; j++) {
      const u = a + (b - a) * j / 3
      front('steel', u + .002, u + (b - a) / 3 - .002, .146, .156, 1.147, 2.22)
    }
    front('cap', a + .018, b - .018, .113, .142, 1.134, 1.144, 3)
    if (side === 'west') tap(back - .081, center, -.195, 0, .883, 'steel', .176)
    else tap(center, back + .081, 0, .196, .883, 'steel', .176)
  }
  vanity('west', 12.60, 4.343, 5.209, 'door')
  vanity('north', 6.4, 8.925, 9.917, 'sill')

  // 两个坐便器的朝向相反，椭圆半径沿本地进深拉伸。
  for (const [x, y, sign] of [[10.984, 6.17, -1], [10.645, 6.435, 1]]) {
    const oval = (material, distance, a, b, z, top) =>
      disc(material, x, y + sign * distance, a, z, top, b / a)
    oval('cap', .29, .16, .268, -.005, .317)
    oval('cap', .338, .194, .341, .204, .405)
    oval('frame', .338, .183, .329, .401, .418)
    oval('cap', .338, .187, .333, .416, .457)
    const back = face(sign > 0 ? 'north' : 'south', y)
    back('cap', x - .185, x + .185, 0, .215, .294, .493)
    back('railing', x - .184, x + .184, .215, .243, .415, .46)
  }

  // 主卫为切角淋浴房，客卫为一字隔断。相邻玻璃共用同一根竖框。
  function shower(outline, panes, x, y, sign) {
    prism('floor', outline, -.006, .014)
    const posts = new Set()
    for (const [a, b, handle] of panes) {
      beam('sill', a, b, .067, .014, .057)
      beam('frame', a, b, .028, 2.128, 2.15)
      beam('glass', a, b, .012, .057, 2.128)
      for (const point of [a, b]) {
        if (posts.has(point)) continue
        posts.add(point)
        disc('railing', ...point, .01, .057, 2.14)
      }
      if (handle) {
        const u = .79 * a[0] + .21 * b[0], v = .79 * a[1] + .21 * b[1]
        disc('railing', u - .036, v - .025, .012, .449, 1.45)
        for (const h of [.495, 1.405]) beam('railing', [u, v], [u - .036, v - .025], .014, h, h + .02)
      }
    }
    disc('steel', x, y, .014, .96, 2.045)
    beam('steel', [x, y], [x, y + .321 * sign], .024, 2.023, 2.05)
    disc('steel', x, y + .321 * sign, .117, 1.995, 2.025)
    disc('steel', x + .076, y, .034, 1.426, 1.68)
    box('steel', x - .103, x + .103, y - .046, y + .046, .905, .999)
    disc('steel', x, y + .206 * sign, .048, .014, .016)
  }
  const corner = [[11.506, 6.18], [11.506, 5.69], [11.918, 5.242], [12.58, 5.242], [12.58, 6.18]]
  shower(corner, [
    [corner[0], corner[1]], [corner[1], corner[2], true], [corner[2], corner[3]],
  ], 12.1, 6.134, -1)
  shower([[11.087, 6.423], [11.78, 6.423], [11.78, 8.08], [11.087, 8.08]], [
    [[11.087, 7.297], [11.087, 6.425], true], [[11.102, 7.297], [11.102, 8.08]],
  ], 11.463, 6.487, 1)
}
