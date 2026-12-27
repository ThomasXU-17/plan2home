import {
  Scene, OrthographicCamera, PerspectiveCamera, Vector3, Box3, Color, DirectionalLight, DoubleSide,
  HemisphereLight, Mesh, PlaneGeometry, MeshLambertMaterial, MeshBasicMaterial, CanvasTexture,
  ShadowMaterial, WebGLRenderer, PCFShadowMap, RepeatWrapping, DataTexture, RGBAFormat,
  SRGBColorSpace, MathUtils, LinearFilter, LinearMipmapLinearFilter, BufferGeometry, Float32BufferAttribute
} from 'three'
import { installLighting, setExterior } from './lighting.js'

const palette = {
  wall:0xe2e0dd, cap:0xfaf8f2, floor:0xb9b5ad, wet:0x99a6a8, terrace:0xacb2b1, ceiling:0xe1e0dd,
  slab:0x878483, frame:0x334251, seal:0x192631, glass:0x88abc2, sill:0xd4d0c7, steel:0xabb7ba,
  railing:0x3b4a54, door:0x886650
}

// 两张小贴图只在打开模型时生成。遮蔽贴图按墙体位置扩散，无需逐帧做屏幕空间滤镜。
function shadeMap(tour, x, z, size, base) {
  const n = 512, scale = n / size
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = n
  const c = canvas.getContext('2d')
  const mask = document.createElement('canvas')
  mask.width = mask.height = n
  const a = mask.getContext('2d')
  a.setTransform(scale, 0, 0, scale, n / 2 - x * scale, n / 2 - z * scale)
  if (base) {
    for (const {polygon} of tour.floors) {
      a.beginPath()
      for (const point of polygon) a.lineTo(...point)
      a.closePath()
      a.lineWidth = .24
      a.stroke()
      a.fill()
    }
  } else {
    c.fillStyle = 'white'
    c.fillRect(0, 0, n, n)
  }
  for (const [l,t,r,b] of tour.walls) a.fillRect(l,t,r-l,b-t)
  for (const [radius,alpha] of (base ? [[.42,.24],[.13,.26]] : [[.55,.76],[.14,.62],[.045,.44]])) {
    c.filter = 'blur(' + radius * scale + 'px)'
    c.globalAlpha = alpha
    c.drawImage(mask,0,0)
  }
  const tex = new CanvasTexture(canvas)
  tex.flipY = base
  return tex
}

function grainMap() {
  const n = 128, data = new Uint8Array(n*n*4)
  let seed = 3
  for (let i=0; i<data.length; i+=4) {
    seed = Math.imul(seed, 1664525) + 1013904223 | 0
    data[i] = data[i+1] = data[i+2] = seed >>> 24
    data[i+3] = 255
  }
  const tex = new DataTexture(data, n, n, RGBAFormat)
  tex.magFilter = LinearFilter
  tex.minFilter = LinearMipmapLinearFilter
  tex.generateMipmaps = true
  tex.wrapS = tex.wrapT = RepeatWrapping
  tex.needsUpdate = true
  return tex
}

function finish(obj, ao, grain, uv) {
  const name = obj.name
  obj.material.dispose()
  const glass = name === 'glass'
  const color = obj.userData.finish
  const opacity = color ? .16 : .25
  const m = new MeshLambertMaterial({color:palette[name] ?? 0xcacaca, transparent:glass,
    opacity:glass ? opacity : 1, depthWrite:!glass})
  if (color) m.color.fromArray(color)
  obj.material = m
  obj.castShadow = !glass
  obj.receiveShadow = !glass
  // 接缝也从入射侧挡光，避免低角度阳光沿墙与顶板交界处漏入。
  if (name === 'wall' || name === 'ceiling') m.shadowSide = DoubleSide
  if (!['floor','wet','terrace','wall','ceiling'].includes(name)) return
  m.onBeforeCompile = s => {
    s.uniforms.shadeMap = {value:ao}
    s.uniforms.grainMap = {value:grain}
    s.uniforms.planUv = {value:uv}
    s.vertexShader = 'varying vec3 p; varying vec3 n0;\n' + s.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\np=position; n0=abs(normal);')
    s.fragmentShader = 'varying vec3 p; varying vec3 n0;uniform sampler2D shadeMap, grainMap;uniform vec3 planUv;\n' +
      s.fragmentShader.replace('#include <color_fragment>', `
        #include <color_fragment>
        vec2 coords = n0.y>.5 ? p.xz : (n0.x>.5 ? p.zy : p.xy);
        float grit = texture2D(grainMap,coords*.09).r-.5;
        float cloud = texture2D(grainMap,coords*.012).r-.5;
        float fine = texture2D(grainMap,coords*.56).r-.5;
        float floorAO = texture2D(shadeMap,(p.xz-planUv.xy)/planUv.z+.5).r;
        float wallAO = .63+.37*smoothstep(-.04,.60,p.y);
        if(p.y>1.9 && n0.y<.5) wallAO *= 1.0-.14*smoothstep(2.4,2.96,p.y);
        float occlusion = n0.y>.5 && p.y<.05 ? floorAO : wallAO;
        diffuseColor.rgb *= occlusion * (1.0+grit*.058+cloud*.100+fine*.085);
      `)
  }
}

// 从行走边界合成一个剖面网格。俯视时不显示洞口过梁，保留可通行的缺口。
function section(walls) {
  const positions=[], colors=[]
  for (const [l,t,r,b] of walls) {
    const d=Math.min(r-l,b-t)
    const color=new Color(d<.07 || d>.32 ? 0x93a6b3 : 0x344457)
    const y=d<.07 ? .08 : .05
    for(const [x,z] of [[l,t],[l,b],[r,t],[l,b],[r,b],[r,t]]) {
      positions.push(x,y,z)
      colors.push(...color.toArray())
    }
  }
  const geom=new BufferGeometry()
  geom.setAttribute('position',new Float32BufferAttribute(positions,3))
  geom.setAttribute('color',new Float32BufferAttribute(colors,3))
  return new Mesh(geom,new MeshBasicMaterial({vertexColors:true}))
}

export function makeWorld(canvas) {
  const gpu = new WebGLRenderer({canvas, antialias:true, alpha:true, powerPreference:'default'})
  gpu.outputColorSpace = SRGBColorSpace
  gpu.shadowMap.enabled = true
  gpu.shadowMap.type = PCFShadowMap
  gpu.shadowMap.autoUpdate = false
  const scene = new Scene()
  const ortho = new OrthographicCamera(-1,1,1,-1,.01,200)
  const eye = new PerspectiveCamera(62,1,.035,200)
  eye.rotation.order = 'YXZ'
  const hemi = new HemisphereLight(0xe3edff,0xe5e3df,2.03)
  const sun = new DirectionalLight(0xfff1da,2.4)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048,2048)
  sun.shadow.normalBias = .012
  sun.shadow.bias = -.00024
  sun.shadow.radius = 3
  const shadow = new Mesh(new PlaneGeometry(1,1),new ShadowMaterial({opacity:.075,color:0x495261}))
  const base = new Mesh(new PlaneGeometry(1,1),new MeshBasicMaterial({transparent:true,depthWrite:false,color:0x525c6a}))
  shadow.receiveShadow = true
  shadow.rotation.x = base.rotation.x = -Math.PI/2
  scene.add(sun, sun.target, hemi, base, shadow)
  const center = new Vector3(), tex = grainMap()
  let model, planWalls, ao, map, size, savedLight, savedMode, width, height
  const sky = new Color(0xf8fcff)
  function light(day, mode) {
    // 同一束阳光照向鸟瞰与室内。色温和天空补光为晴天视觉近似。
    const plan = mode === 'plan'
    const noon = MathUtils.smoothstep(day.altitude, 3, 53)
    const evening = day.period === 2
    sun.position.fromArray(day.direction).multiplyScalar(size * 1.5).add(center)
    sun.target.position.copy(center)
    sun.color.setHex(evening ? 0xffa75b : 0xffcc8a).lerp(new Color(0xfff6e7),noon)
    sun.intensity = plan || day.altitude <= 0 ? 0 : (2.5 + 1.25 * noon)
    sky.setHex(evening ? 0xffdbb3 : 0xfff1d8).lerp(new Color(0xe2f2ff),noon)
    hemi.color.setHex(evening ? 0xffe4ce : 0xfff1dd).lerp(new Color(0xe6f1ff),noon)
    hemi.intensity = (mode === 'inside' ? 1.49 : 1.76) + .59 * noon
    if(plan) {
      hemi.color.setHex(0xf9fbff)
      hemi.intensity = 3.05
    }
    setExterior(day,mode,sun,hemi,sky)
    gpu.shadowMap.needsUpdate = true
  }
  function load(group) {
    if (model) {
      scene.remove(model)
      model.traverse(o => {o.geometry?.dispose();o.material?.dispose()})
      map.dispose()
      ao.dispose()
    }
    model = group
    const box = new Box3().setFromObject(model)
    box.getCenter(center)
    const extent = box.getSize(new Vector3())
    size = Math.max(extent.x,extent.z)
    const span = size*1.55
    const {tour} = model.userData
    planWalls=section(tour.walls)
    ao = shadeMap(tour,center.x,center.z,span,false)
    const uv = new Vector3(center.x,center.z,span)
    model.traverse(o => {
      if (!o.isMesh) return
      finish(o,ao,tex,uv)
      installLighting(o)
    })
    model.add(planWalls)
    map = shadeMap(tour,center.x,center.z,span,true)
    base.material.map = map
    base.scale.setScalar(span)
    shadow.scale.setScalar(span*2.5)
    base.position.set(center.x,box.min.y-.006,center.z)
    shadow.position.copy(base.position)
    shadow.position.y -= .005
    scene.add(model)
    const rad = .84*size
    Object.assign(sun.shadow.camera,{left:-rad,right:rad,top:rad,bottom:-rad,near:.08,far:size*4})
    sun.shadow.camera.updateProjectionMatrix()
    savedMode = null
    return {center:center.clone(), size, box}
  }
  function resize(w,h,quality) {
    width = w; height = h
    const target = quality==='low' ? .86 : quality==='high' ? Math.max(1.5,devicePixelRatio) : Math.min(devicePixelRatio,1.65)
    const maxPixels = quality==='high' ? 5100000 : quality==='auto' ? 2700000 : 1300000
    const ratio = Math.min(target,Math.sqrt(maxPixels/(w*h)),2)
    gpu.setDrawingBufferSize(w,h,ratio)
  }
  function draw(s) {
    const inside = s.mode === 'inside'
    if (savedMode !== s.mode) {
      const plan = s.mode==='plan'
      base.visible = !inside
      shadow.visible = !inside && !plan
      for(const obj of model.children) {
        obj.visible = plan ? (obj===planWalls || ['slab','floor','wet','terrace'].includes(obj.name)) :
          obj!==planWalls
        // 鸟瞰隐藏顶板的颜色和深度，仍让它在阴影贴图中挡光。
        if(obj.name==='ceiling') obj.material.colorWrite = obj.material.depthWrite = inside
      }
      scene.background = inside ? sky : null
    }
    if(savedMode !== s.mode || savedLight !== s.daylight) {
      light(s.daylight, s.mode)
      savedLight = s.daylight
      savedMode = s.mode
    }
    const cam = inside ? eye : ortho
    const aspect = width/height
    if (inside) {
      eye.aspect = aspect
      eye.fov = MathUtils.clamp(s.fov+(aspect<1 ? 12 : 0),30,94)
      eye.position.copy(s.pos)
      eye.rotation.set(s.pitch,s.yaw,0)
    } else {
      const half = s.scale/(2*s.zoom)
      Object.assign(ortho,{top:half,bottom:-half,left:-half*aspect,right:half*aspect})
      ortho.position.setFromSphericalCoords(size*2,Math.PI/2-s.pitch,s.yaw).add(s.pos)
      ortho.lookAt(s.pos)
    }
    cam.updateProjectionMatrix()
    gpu.render(scene,cam)
    return {cam, calls:gpu.info.render.calls, tris:gpu.info.render.triangles}
  }
  return {load,resize,draw}
}
