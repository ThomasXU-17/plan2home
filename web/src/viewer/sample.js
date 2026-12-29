import { Color } from 'three'
import { buildHome, createHome } from './home.js'
import { camera } from './tour.js'
import { buildFittings } from './sample-fittings.js'
import { buildSurfaces } from './sample-surfaces.js'

// 样板 01 的构件使用米制平面坐标与高度。主体按毫米建模，统一在这里换算。
function fittings(b) {
  const mm = ([x,y]) => [1000*x,1000*y]
  function prism(name, path, z, top, fixture = 0) {
    if (!(top > z) || path.length < 3) throw new Error('样板构件高度或轮廓无效')
    b.prism(name, path.map(mm), 1000*z, 1000*top, name, fixture)
  }
  function box(name, x, X, y, Y, z, top, fixture = 0) {
    if (!(x < X && y < Y)) throw new Error('样板板件尺寸无效')
    prism(name, [[x,y],[X,y],[X,Y],[x,Y]], z, top, fixture)
  }
  function beam(name, [x,y], [u,v], width, z, top, fixture = 0) {
    const scale = width/(2*Math.hypot(u-x, v-y))
    const a = (y-v)*scale, c = (u-x)*scale
    prism(name, [[x+a,y+c],[u+a,v+c],[u-a,v-c],[x-a,y-c]], z, top, fixture)
  }
  function disc(name, x, y, r, z, top, sy = 1, fixture = 0) {
    const n = r > .1 ? 32 : 20
    const path = Array.from({length:n}, (_,i) => {
      const angle = i*2*Math.PI/n
      return [x+r*Math.cos(angle), y+sy*r*Math.sin(angle)]
    })
    prism(name, path, z, top, fixture)
  }
  // 内外轮廓从相同起点逆时针排列，槽口中间保持空心。
  function ring(name, outer, inner, z, top, fixture = 0) {
    if (outer.length !== inner.length) throw new Error('吊顶内外轮廓不对应')
    const at = (path,h) => path.map(p => [...mm(p),h*1000])
    const a = at(outer,z), c = at(inner,z), A = at(outer,top), C = at(inner,top)
    const quad = points => b.face(name, points, [[0,1,2],[0,2,3]], fixture)
    for (let i = 0; i < outer.length; i++) {
      const j = (i+1) % outer.length
      quad([a[i],a[j],A[j],A[i]])
      quad([c[j],c[i],C[i],C[j]])
      quad([A[i],A[j],C[j],C[i]])
      quad([a[j],a[i],c[i],c[j]])
    }
  }
  return { box, prism, beam, disc, ring }
}

// 对照模式使用同一组 18 个机位。避让新增柜体，保留毛坯原有的独立 12 机位。
export function comparisonViews() {
  return [
    camera(1,'R02','餐厅看客厅',[4.86,7.696,1.58],[6.72,.41,1.31],20),
    camera(2,'R02','客厅看餐厅',[8.05,2.32,1.58],[5.675,7.71,1.28],19),
    camera(3,'R01','玄关向内',[2.54,5.82,1.56],[6.82,4.79,1.4],18),
    camera(4,'R07','主卧看飘窗',[9.39,3.93,1.56],[10.95,.5,1.27],18),
    camera(5,'R04','书房看阳台',[8.185,8.772,1.56],[7.46,11.41,1.37],18),
    camera(6,'R12','上侧阳台看折角',[11.42,12.8,1.56],[3.8,12.16,1.32],21),
    camera(7,'R03','厨房',[4.952,8.32,1.54],[5,11.26,1.195],17),
    camera(8,'R05','上侧次卧',[11.49,8.54,1.56],[10.05,11.1,1.32],17),
    camera(9,'R06','下侧次卧',[3.17,3.91,1.56],[1.43,1.52,1.2],17),
    camera(10,'R08','主卫',[10.515,4.685,1.55],[12.21,5.59,1.22],16),
    camera(11,'R10','洗漱区看客卫',[8.59,7.73,1.55],[10.66,7.153,1.23],18),
    camera(12,'R11','下侧阳台',[3.43,.43,1.55],[.5,.84,1.27],17),
    camera(13,'R01','玄关柜',[3.13,6.015,1.48],[2.96,4.75,1.305],12),
    camera(14,'R02','客厅看窗前隔断',[5.276,5.016,1.55],[6.011,1.065,1.314],18),
    camera(15,'R02','餐边柜与厨房',[5.82,5.422,1.54],[4.794,8.279,1.385],18),
    camera(16,'R06','下侧次卧衣柜',[2.805,1.894,1.53],[1.17,4.798,1.333],18),
    camera(17,'R07','主卧入口看主卫',[9.361,4.88,1.54],[12.49,4.972,1.28],18),
    camera(18,'R07','主卧背景墙',[9.292,1.987,1.56],[12.54,2.076,1.36],19),
  ]
}

// 样板固定构件的行走边界，沿用主体的 [最小 X, 最小 Z, 最大 X, 最大 Z] 米制坐标。
// 门扇按当前开启位置估算，斜切的淋浴隔断取外包矩形。
function decorate(b, tour, lounge, layout, extend) {
  const parts = fittings(b)
  const openLounge = !!lounge || layout.openLounge
  buildSurfaces(parts, tour, lounge, layout)
  buildFittings(parts, openLounge, layout)
  tour.walls.push(
    // 柜体、洁具、开启的门扇
    [10.247, -4.186, 12.545, -3.648],
    [3.714, -10.93, 4.004, -8.634],
    [3.714, -11.432, 4.242, -8.625],
    [10.824, -6.148, 11.144, -5.612],
    [10.485, -6.993, 10.805, -6.457],
    ...(layout.openStudy ? [] : [[8.518, -9.394, 8.56, -8.552]]),
    [9.04, -9.094, 9.082, -8.252],
    [10.102, -7.91, 10.844, -7.868],
    [9.052, -5.46, 9.894, -5.418],
    [2.756, -4.31, 3.598, -4.268],
    [3.599, -5.068, 3.624, -4.714],
    [3.23, -5.031, 3.599, -4.714],
    [12.145, -5.209, 12.586, -4.343],
    [8.925, -6.855, 9.917, -6.414],
    [0.12, -5.186, 1.934, -4.584],
    [2.17, -5.045, 3.229, -4.714],
    [4.281, -11.436, 5.62, -10.903],
    [5.653, -10.875, 6.186, -10.27],
    [5.653, -11.43, 6.186, -10.876],
    // 窗前隔断拆除后，同步释放五扇门的占地。
    ...(openLounge ? [] : [
      [3.493, -1.913, 4.485, -1.903],
      [4.552, -1.913, 5.544, -1.903],
      [6.67, -1.973, 7.662, -1.963],
      [6.67, -1.913, 7.662, -1.903],
      [7.729, -1.913, 8.721, -1.903],
    ]),
    [5.652, -10.27, 6.186, -8.524],
    // 门套两侧，保留开口
    [4.45, -8.526, 4.476, -8.374],
    [5.424, -8.526, 5.45, -8.374],
    ...(layout.openStudy ? [] : [
      [7.7, -8.526, 7.726, -8.374],
      [8.574, -8.526, 8.6, -8.374],
    ]),
    [9, -8.226, 9.026, -8.074],
    [9.874, -8.226, 9.9, -8.074],
    [9.924, -7.176, 10.076, -7.15],
    [9.924, -7.95, 10.076, -7.924],
    [8.774, -4.626, 9.026, -4.6],
    [8.774, -5.5, 9.026, -5.474],
    [10.174, -4.476, 10.326, -4.45],
    [10.174, -5.25, 10.326, -5.224],
    [3.624, -3.476, 3.876, -3.45],
    [3.624, -4.35, 3.876, -4.324],
    // 淋浴隔断、餐边柜和飘窗台
    [11.5, -6.18, 11.512, -5.69],
    [11.502, -5.6936, 11.922, -5.2384],
    [11.918, -5.248, 12.58, -5.236],
    [11.081, -7.297, 11.093, -6.425],
    [11.096, -8.08, 11.108, -7.297],
    [3.864, -8.33, 4.254, -6.418],
    [9, -0.71, 12.6, -0.105],
  )
  extend?.(b,tour,parts)
}

const colors = {
  wall:0xece8e0, cap:0xfff9ed, ceiling:0xfcf9ef, floor:0xd5c6b3, wet:0x958875,
  terrace:0xd4b695, slab:0x908579, frame:0x45403a, seal:0x252321, glass:0x9ebacb,
  sill:0xc3ab91, steel:0xafb4b7, railing:0x81694d, door:0x80543f,
}

export function createComparison(sample, lounge, layout = {}, extend) {
  const group = sample ? buildHome((b,tour)=>decorate(b,tour,lounge,layout,extend),layout) : createHome()
  group.userData.tour.views = comparisonViews()
  if (sample) for (const mesh of group.children) {
    if (!(mesh.name in colors)) throw new Error('缺少样板材质 ' + mesh.name)
    mesh.userData.finish = new Color(colors[mesh.name]).toArray()
  }
  return group
}
