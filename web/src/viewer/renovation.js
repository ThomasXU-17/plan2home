import { Box3, BufferAttribute, BufferGeometry, Color, DoubleSide, Mesh, MeshStandardMaterial, Vector3 } from 'three'
import { readBatches } from './model.js'
import { createComparison } from './sample.js'
import { blocked } from './controls.js'
import { distanceField } from './surface-field.js'
import { lights } from './lighting.js'

// 仅私有构建引用本模块。几何、材质参数、占地和机位均来自 Blender 副本。
const types = ['plain','wood','grain','linen','art','stone','wool','lamp','strip','west','east']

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

export function createRenovation(buffer) {
  const {batches,tour} = readBatches(buffer,96,name => typeof name==='string'
    && /^[a-z]+-\d{2}$/.test(name) && types.includes(name.split('-')[0]))
  const group = createComparison(true)
  const home = group.userData.tour
  const [view] = tour.views
  const floor = home.floors.find(f=>f.id==='R04')
  const index = home.views.findIndex(v=>v.id===5 && v.roomId===floor.id)
  check(index>=0 && tour.views.length===1 && view.id===5 && view.roomId===floor.id
    && tour.floors.length===1 && tour.floors[0].id===floor.id)
  const polygon = tour.floors[0].polygon
  check(polygon.length===floor.polygon.length && floor.polygon.every(([x,z])=>
    polygon.some(([u,v])=>Math.abs(x-u)<.001 && Math.abs(z-v)<.001)))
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
  const uniforms = {
    fieldOrigin:{value:fieldOrigin}, fieldScale:{value:scale}, furnitureField:{value:null},
    bulb:{value:center('lamp')}, shelves:{value:center('strip')},
    windowLight:{value:center('west').lerp(center('east'),.5)}, power:lights.uniform,
    noiseMap:{value:null}, daylight:{value:null},
  }
  for (const mesh of meshes) {
    check(bounds.containsBox(mesh.geometry.boundingBox))
    const kind = types.indexOf(mesh.name.split('-')[0])
    const folds = mesh.castShadow ? [0,1,0,1] : curtainBounds(mesh,tour.walls)
    // 复用查看器的日照、噪声贴图和三路调光，换画质时只更新引用。
    mesh.userData.coatInterior = (tex,sun)=>{
      uniforms.noiseMap.value=tex
      uniforms.daylight.value=sun.value
    }
    mesh.material.customProgramCacheKey=()=> 'interior-pbr'
    mesh.material.onBeforeCompile = shader=>{
      Object.assign(shader.uniforms,uniforms,{surfaceKind:{value:kind},folds:{value:folds}})
      shader.vertexShader = vertex + shader.vertexShader.replace('#include <begin_vertex>',transform)
      shader.fragmentShader = fragment + shader.fragmentShader.replace('#include <opaque_fragment>',shade)
    }
    group.add(mesh)
  }
  const field = distanceField(meshes.filter(o=>o.castShadow),size,size,scale,fieldOrigin)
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
