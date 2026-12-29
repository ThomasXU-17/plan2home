import { createComparison } from './sample.js'
import { uniforms } from './lighting.js'
import { camera } from './tour.js'
import { lobbyPlan } from './lobby.js'
import { prepareSurface } from './surfaces.js'

// 本机修正版。窗台高度、窗宽及横向定位为估算值（毫米），不回写毛坯尺寸表。
// 主卫北墙可用范围 12000–12600。窗左侧留出原花洒和混水阀的位置。
export const layout02 = {
  fullBalcony: true, bedroomSlider: true, openStudy: true, openLounge: true,
  bathSill: 900, courtWindow: { at: 12220, width: 350 },
  openEntry: true, lobby: /* @__PURE__ */ lobbyPlan(),
}

// 公区单独生成，避免把户内墙纸、木地板和门套延伸到门外。
function buildLobby(b, tour, {disc}) {
  const { slab, floor, parts, lights } = layout02.lobby
  b.prism('slab', slab, -150, -20)
  b.prism('ceiling', slab, 2800, 2930)
  b.prism('floor', floor, -20, 0)
  for (const [,material,x,X,y,Y,z,Z,barrier] of parts) {
    const top = material === 'wall' && Z === 2800 ? 'cap' : material
    b.box(material,x,X,y,Y,z,Z,{top,barrier})
  }
  for (const [x,y,h] of lights) {
    disc('ceiling',x,y,.067,h+.004,2.8,1,4)
    disc('ceiling',x,y,.054,h,h+.004,1,1)
  }
  tour.floors.push({id:'R13', name:'门厅与电梯间', center:[0,-7.1],
    polygon:floor.map(([x,y])=>[x/1000,-y/1000])})
}

export function createSample02() {
  const group = createComparison(true, undefined, layout02, buildLobby)
  const { bathSill, courtWindow: { at, width }, lobby } = layout02
  // 门厅用哑光暖灰砖。按净地面的各折点匹配顶面和侧面，不改门槛和室内用材。
  const surface = group.getObjectByName('floor')
  prepareSurface(surface)
  const { coat, position } = surface.geometry.attributes
  const corners = new Set(lobby.floor.map(p=>p.join(',')))
  for (let i=0; i<position.count; i++) {
    const x=Math.round(1000*position.getX(i)), y=Math.round(-1000*position.getZ(i))
    if (corners.has(x+','+y)) coat.setXYZW(i,.435,.423,.406,.38)
  }
  const xs=lobby.floor.map(([x])=>x/1000), ys=lobby.floor.map(([,y])=>y/1000)
  // 天井窗中心和半宽、半高换算为米，两个卫生间共用原窗顶标高。
  group.userData.lighting = {
    ...uniforms,
    openLounge: { value: layout02.openLounge },
    openStudy: { value: layout02.openStudy },
    bedroomSlider: { value: layout02.bedroomSlider },
    fullBalcony: { value: layout02.fullBalcony },
    hallBounds: { value: new Float32Array([Math.min(...xs),Math.max(...xs),Math.min(...ys),Math.max(...ys)]) },
    hallLights: { value: new Float32Array(lobby.lights.flat()) },
    courtWindow: { value: new Float32Array([
      (at + width / 2) / 1000, (2400 + bathSill) / 2000, width / 2000, (2400 - bathSill) / 2000,
    ]) },
  }
  const { views } = group.userData.tour
  views.find(v => v.id === 14).name = '客厅看落地窗'
  for (const view of layout02.lobby.views) views.push(camera(views.length+1,'R13',...view))
  return group
}
