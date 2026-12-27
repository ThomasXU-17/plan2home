import { Box3, BufferAttribute, BufferGeometry, Color, DoubleSide, Mesh, MeshStandardMaterial, Vector3 } from 'three'
import { readBatches } from './model.js'
import { createComparison } from './sample.js'
import { blocked } from './controls.js'
import { distanceField } from './surface-field.js'
import { lights, shader as roomShader, uniforms as roomUniforms } from './lighting.js'

// 仅私有构建引用本模块。几何、材质参数、占地和机位均来自 Blender 副本。
const finishes = ['plain','wood','grain','linen','art','stone','wool','lamp','strip']
const types = [...finishes,'west','east']
const autoTypes = [...finishes,...finishes.map(type=>'tv'+type)]

function check(ok) {
  if (!ok) throw Error('装修副本与当前户型不匹配，请重新导出。')
}

function furniture({name, position, normal, indices, pbr}) {
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(position,3))
  geometry.setAttribute('normal', new BufferAttribute(normal,3))
  geometry.setIndex(new BufferAttribute(indices,1))
  geometry.computeBoundingBox()
  const material = new MeshStandardMaterial({
    color:new Color().fromArray(pbr.baseColorFactor), roughness:pbr.roughnessFactor,
    metalness:pbr.metallicFactor, side:DoubleSide,
  })
  const mesh = new Mesh(geometry, material)
  mesh.name = name
  mesh.receiveShadow = true
  mesh.castShadow = !/^(west|east)-/.test(name)
  return mesh
}

// 帘片展开时的外包框和收拢时的碰撞范围在同一坐标系。仅在靠近通道时拉开。
function curtainBounds(mesh,walls) {
  const {min,max} = mesh.geometry.boundingBox
  const panel = walls.find(([x,z,X,Z]) => Math.abs(z-min.z)<.001 && Math.abs(Z-max.z)<.001
    && x>=min.x-.001 && X<=max.x+.001)
  check(panel)
  return [min.x,max.x,panel[0],panel[2]]
}

function readInterior(buffer,allowed) {
  return readBatches(buffer,96,name => typeof name==='string'
    && /^[a-z]+-\d{2}$/.test(name) && allowed.includes(name.split('-')[0]))
}

function checkFloor(floor,source) {
  const polygon = source?.polygon
  check(polygon?.length===floor.polygon.length && floor.polygon.every(([x,z])=>
    polygon.some(([u,v])=>Math.abs(x-u)<.001 && Math.abs(z-v)<.001)))
}

export function createRenovation(buffer,lounge) {
  const {batches,tour} = readInterior(buffer,types)
  const group = createComparison(true,lounge)
  const home = group.userData.tour
  const [view] = tour.views
  const floor = home.floors.find(f=>f.id==='R04')
  const index = home.views.findIndex(v=>v.id===5 && v.roomId===floor.id)
  check(index>=0 && tour.views.length===1 && view.id===5 && view.roomId===floor.id
    && tour.floors.length===1 && tour.floors[0].id===floor.id)
  checkFloor(floor,tour.floors[0])
  const bounds = new Box3()
  for (const [x,z] of floor.polygon) {
    bounds.expandByPoint(new Vector3(x,0,z))
    bounds.expandByPoint(new Vector3(x,2.8,z))
  }
  const inside = (x,z)=>bounds.containsPoint(new Vector3(x,0,z))
  check(bounds.containsPoint(new Vector3(...view.position)))
  check(tour.walls.every(([x,z,X,Z])=>inside(x,z) && inside(X,Z)))
  home.walls.push(...tour.walls)
  home.views[index]=view
  check(home.views.every(v=>!blocked(home.walls,v.position[0],v.position[2])))

  const meshes = batches.map(furniture)
  const center = prefix => {
    const item = meshes.find(o=>o.name.startsWith(prefix+'-'))
    check(item)
    return item.geometry.boundingBox.getCenter(new Vector3())
  }
  // 用局部距离场给桌脚、织物、搁板添加接触阴影。使用和全屋相同的米制坐标。
  const fieldOrigin = [bounds.min.x-.14,-bounds.max.z-.14,-.14]
  const size = 160, scale = size/(Math.max(bounds.max.x-bounds.min.x,bounds.max.z-bounds.min.z)+.32)
  for (const mesh of meshes) check(bounds.containsBox(mesh.geometry.boundingBox))
  return addInterior(group,meshes,size,size,scale,fieldOrigin,tour.walls,{
    bulb:{value:center('lamp')}, shelves:{value:center('strip')},
    windowLight:{value:center('west').lerp(center('east'),.5)},
  })
}

// 按整圈吊顶的灯位重排第 0 区，着色器跳过原临窗区。其余区的编号和公用数组不变。
function loungeLights([x,X,y,Y,margin]) {
  const edges = roomUniforms.roomEdges.value.slice()
  const centers = roomUniforms.roomCenters.value.slice()
  edges[2] = edges[6]
  centers.set([x+margin+.31,X-margin-.31,y+margin+.32,Y-margin-.32])
  return {...roomUniforms,openLounge:{value:true},roomEdges:{value:edges},roomCenters:{value:centers}}
}

// 全屋增量不复制书房的几何或占地。机位按稳定编号更新，保留样板的导航次序。
export function createAuto(studyBuffer,buffer) {
  const {batches,tour} = readInterior(buffer,autoTypes)
  const lounge = [3.852,8.798,.103,8.398,.315]
  const group = createRenovation(studyBuffer,lounge)
  group.userData.lighting = loungeLights(lounge)
  const home = group.userData.tour
  check(tour.floors.length===home.floors.length && tour.views.length===home.views.length)
  for (const floor of home.floors) checkFloor(floor,tour.floors.find(f=>f.id===floor.id))
  const bounds = new Box3().setFromObject(group).expandByScalar(.005)
  const inside = (x,z)=>bounds.containsPoint(new Vector3(x,0,z))
  check(tour.walls.every(([x,z,X,Z])=>inside(x,z) && inside(X,Z)))
  home.walls.push(...tour.walls)
  home.views = home.views.map(previous=>{
    const v = tour.views.find(view=>view.id===previous.id)
    check(v?.roomId===previous.roomId && bounds.containsPoint(new Vector3(...v.position))
      && !blocked(home.walls,v.position[0],v.position[2]))
    return v
  })
  const meshes = batches.map(furniture)
  for (const mesh of meshes) check(bounds.containsBox(mesh.geometry.boundingBox))
  const parts = meshes.filter(mesh=>mesh.name.startsWith('tv'))
  if (parts.length) group.userData.tv = mobileScreen(parts,tour.walls,home,bounds)
  return addInterior(group,meshes,224,52,224/14.4,[-.55,-.5,-.16],tour.walls)
}

// 碰撞框以底架和屏幕的合并投影匹配。占地数组与导航共用，来回切换始终从原位计算。
function mobileScreen(parts,walls,home,bounds) {
  const box = new Box3()
  for (const part of parts) box.union(part.geometry.boundingBox)
  const {min,max} = box
  const matches = walls.filter(([x,z,X,Z])=>Math.abs(x-min.x)<.05 && Math.abs(X-max.x)<.05 &&
    Math.abs(z-min.z)<.005 && Math.abs(Z-max.z)<.005)
  check(matches.length===1)
  const [wall] = matches, [l,t,r,b] = wall
  const offset = -.75
  const sweep = [l+offset,t,r,b]
  const dock = [l+offset,t,r+offset,b]
  check(Math.min(min.x,l)+offset>=bounds.min.x &&
    home.views.every(v=>!blocked([dock],v.position[0],v.position[2])) &&
    home.walls.every(w=>w===wall || w[0]>=r || w[2]<=sweep[0] || w[1]>=b || w[3]<=t))
  let parked = false
  return {
    get parked() { return parked },
    move(person) {
      if (person && blocked([sweep],person.x,person.z)) return false
      parked = !parked
      const dx = parked ? offset : 0
      for (const part of parts) part.position.x = dx
      wall[0] = l+dx
      wall[2] = r+dx
      return true
    },
  }
}

function addInterior(group,meshes,size,depth,scale,fieldOrigin,walls,study) {
  const uniforms = {
    fieldOrigin:{value:fieldOrigin}, fieldScale:{value:scale}, furnitureField:{value:null},
    ...(study ?? group.userData.lighting), power:lights.uniform,
    noiseMap:{value:null}, daylight:{value:null},
  }
  for (const mesh of meshes) {
    const kind = types.indexOf(mesh.name.replace(/^tv/,'').split('-')[0])
    const folds = mesh.castShadow ? [0,1,0,1] : curtainBounds(mesh,walls)
    // 复用查看器的日照、噪声贴图和三路调光，换画质时只更新引用。
    mesh.userData.coatInterior = (tex,sun)=>{
      uniforms.noiseMap.value=tex
      uniforms.daylight.value=sun.value
    }
    mesh.material.customProgramCacheKey=()=> study ? 'interior-pbr' : 'interior-auto'
    mesh.material.onBeforeCompile = shader=>{
      Object.assign(shader.uniforms,uniforms,{surfaceKind:{value:kind},folds:{value:folds}})
      shader.vertexShader = vertex + shader.vertexShader.replace('#include <begin_vertex>',study?transform:fixed)
      shader.fragmentShader = fragment + (study?'':roomShader) +
        shader.fragmentShader.replace('#include <opaque_fragment>',study?shade:autoShade)
    }
    group.add(mesh)
  }
  const solids = meshes.filter(o=>o.castShadow && !o.name.startsWith('tv'))
  const field = distanceField(solids,size,depth,scale,fieldOrigin)
  uniforms.furnitureField.value=field
  meshes[0].geometry.addEventListener('dispose',()=>field.dispose())
  return group
}

const vertex = `
uniform float surfaceKind;
uniform vec4 folds;
uniform vec3 windowLight;
varying vec3 localPoint, localNormal;
`
const fixed = `
#include <begin_vertex>
localPoint=(modelMatrix*vec4(transformed,1.)).xyz;
localNormal=normal;
`
const transform = `
#include <begin_vertex>
if (surfaceKind>8.5) {
  float distanceToDoor=length(cameraPosition.xz-windowLight.xz);
  float across=(position.x-folds.x)/(folds.y-folds.x);
  transformed.x=mix(mix(folds.z,folds.w,across),position.x,smoothstep(.55,1.25,distanceToDoor));
}
localPoint=transformed;
localNormal=normal;
`
const fragment = `
uniform vec3 bulb, shelves, windowLight, power;
uniform vec2 daylight;
uniform sampler2D noiseMap;
uniform highp sampler3D furnitureField;
uniform vec3 fieldOrigin;
uniform float fieldScale;

float openness(vec3 pos,vec3 normalIn){
  vec3 p=(vec3(pos.x,-pos.z,pos.y)-fieldOrigin)*fieldScale;
  vec3 normalDir=vec3(normalIn.x,-normalIn.z,normalIn.y);
  vec3 dim=vec3(textureSize(furnitureField,0));
  float shade=0.;
  for (int i=0;i<4;i++) {
    float r=1.6+float(i*i)*1.03;
    float d=texture(furnitureField,(p+normalDir*r)/dim).r*(255./16.);
    shade+=max(0.,1.-(d+.38)/r)*(.32-float(i)*.033);
  }
  return clamp(1.-shade,.23,1.);
}
uniform float surfaceKind;
varying vec3 localPoint, localNormal;
float grainAt(vec2 p){return texture2D(noiseMap,p).r-.5;}
float fabric(vec3 p,vec3 n) {
  vec2 uv=abs(n.y)>.55?p.xz:vec2(abs(n.x)>.6?p.z:p.x,p.y);
  float fine=grainAt(uv*.81), broad=grainAt(uv*.025);
  if (surfaceKind<.5)return 1.;
  if (surfaceKind<2.5) {
    if (surfaceKind>1.5)uv=uv.yx;
    return 1.+.29*grainAt(uv*vec2(.3,.006)+.004*broad)+.14*fine+.15*broad;
  }
  if (surfaceKind>3.5 && surfaceKind<5.5) {
    float cloud=grainAt(uv*.013)+.31*grainAt(uv*.058);
    return 1.+.47*cloud+.14*fine-.18*exp(-75.*abs(cloud-.08));
  }
  return 1.+.18*fine+.063*broad;
}
`
const shade = `
vec3 p=localPoint, n=normalize(localNormal)*(gl_FrontFacing?1.:-1.);
vec3 toWindow=windowLight-p;
vec3 base=diffuseColor.rgb*fabric(p,n);
float sky=daylight.x;
float facing=max(0.,dot(normalize(toWindow),n));
float nearLamp=length(bulb-p);
float lampLight=(.045+.25*max(0.,dot(normalize(bulb-p),n)))/(.095+nearLamp*nearLamp);
float builtIn=1.-smoothstep(.02,.46,abs(p.x-shelves.x));
float shelfLight=builtIn*(.11+.34*max(n.x,0.)+.12*max(n.y,0.));
vec3 bounce=vec3(1.,.85,.67)*(.23*power.x+.10*power.y);
bounce+=vec3(1.,.59,.27)*(lampLight*power.z+shelfLight*power.y);
bounce+=vec3(1.,.90,.81)*sky*(.05+.76*facing)/(1.+.38*dot(toWindow,toWindow));
float contact=.60+.40*smoothstep(0.,.28,p.y);
vec3 indirect=outgoingLight*(.39+.24*sky)+base*bounce;
vec3 V=normalize(cameraPosition-p);
float rim=pow(1.-clamp(dot(n,V),0.,1.),4.);
indirect+=vec3(1.,.83,.62)*(.05*sky+.045*power.x)*rim;
indirect+=base*metalnessFactor*(.36+.61*rim)*(.54*sky+.32*power.x+.23*power.z);
float ambient=openness(p,n);
outgoingLight=indirect*contact*ambient;
if (surfaceKind>8.5) {
  float pleat=.61+.39*abs(n.z);
  outgoingLight=base*(pleat*(sky*1.10+.08*power.x)+.024);
} else if (surfaceKind>7.5) {
  outgoingLight+=vec3(1.,.59,.23)*power.y*1.85;
} else if (surfaceKind>6.5) {
  outgoingLight=indirect*.37+vec3(1.,.49,.16)*power.z*(.76+.24*abs(n.z));
}
#include <opaque_fragment>
`

// 以样板的分区筒灯、灯槽和局部灯计算入射光，另补织物边缘和金属反光。
const autoShade = `
vec3 p=localPoint, n=normalize(localNormal)*(gl_FrontFacing?1.:-1.);
vec3 base=diffuseColor.rgb*fabric(p,n);
float sky=daylight.x, up=max(0.,n.y);
vec3 bounce=vec3(1.,.94,.86)*sky*(.16+.09*up);
bounce+=vec3(1.,.79,.59)*(.16*power.x+.10*power.y+.05*power.z);
vec3 indirect=outgoingLight*(.56+.19*sky)+base*bounce;
float rim=pow(1.-clamp(dot(n,normalize(cameraPosition-p)),0.,1.),4.);
indirect+=vec3(1.,.85,.65)*(.047*sky+.035*power.x)*rim;
indirect+=base*metalnessFactor*(.45+.54*rim)*(.68*sky+.40*power.x+.25*power.z);
vec3 lit=litSurface(vec3(p.x,-p.z,p.y),vec3(n.x,-n.z,n.y),base,indirect,0.);
outgoingLight=lit*mix(.24,1.,openness(p,n))*(.79+.21*smoothstep(0.,.20,p.y));
if (surfaceKind>7.5) outgoingLight+=vec3(1.,.59,.23)*power.y*1.65;
else if (surfaceKind>6.5) outgoingLight+=vec3(1.,.58,.24)*power.z;
#include <opaque_fragment>
`
