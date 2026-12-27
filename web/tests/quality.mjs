import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

import { PerspectiveCamera, ShaderLib, Vector3 } from 'three'
import { roomMirror } from '../src/viewer/room-mirror.js'
import { surfaceField } from '../src/viewer/surface-field.js'
import { qualityBudget } from '../src/viewer/world.js'
import { createComparison } from '../src/viewer/sample.js'
import { installLighting, lights } from '../src/viewer/lighting.js'
import { prepareSurface } from '../src/viewer/surfaces.js'

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8')

test('画质面板独立于性能面板，提供完整三档名称，默认高清', () => {
  const panel = html.match(/<section id="quality"[^>]*>([\s\S]*?)<\/section>/)?.[1]
  assert.ok(panel)
  assert.match(html, /id="qualityToggle"[^>]*aria-controls="quality"/)
  assert.match(html, /id="qualityName">高清模式</)
  const options = [...panel.matchAll(/<button [^>]*data-q="(\w+)"[^>]*aria-pressed="(\w+)"[^>]*>([\s\S]*?)<\/button>/g)]
  const names = options.map(([,value,selected,body]) => [
    value, selected, body.match(/<span>([^<]+)<\/span>/)?.[1], body.match(/<strong>([^<]+)<\/strong>/)?.[1],
  ])
  assert.deepEqual(names,[
    ['low','false','低','流畅模式'],
    ['medium','true','中','高清模式'],
    ['high','false','高','极致模式'],
  ])
  assert.equal((html.match(/data-q=/g) ?? []).length,3)
  assert.match(html, /id="stats"[^>]*aria-controls="metrics"/)
  assert.match(html, /<section id="metrics"[^>]*>[\s\S]*?id="test"/)
})

test('三档按需分配画布、阴影和纹理，触屏有更低的上限', () => {
  for (const coarse of [false,true]) {
    for (const [w,h,dpr] of [[360,740,2],[390,844,3],[844,390,3],[1443,902,1],[3840,2160,2]]) {
      const tiers=['low','medium','high'].map(q=>qualityBudget(q,w,h,dpr,coarse))
      for (const key of ['ratio','grain','shadowSize']) {
        assert(tiers[0][key]<tiers[1][key] && tiers[1][key]<tiers[2][key])
      }
      tiers.forEach(({ratio},i)=>{
        const limit=coarse ? [700000,1350000,2300000] : [1100000,2500000,4800000]
        assert(Math.floor(w*ratio)*Math.floor(h*ratio)<=limit[i])
      })
    }
  }
})

test('样板复用分面属性，流畅关闭局部反射，高清与极致使用不同材质程序', () => {
  const model=createComparison(true)
  const mesh=model.children.find(o=>o.name==='door')
  prepareSurface(mesh)
  const {coat,detail,position}=mesh.geometry.attributes
  assert.equal(coat.count,position.count)
  assert.equal(coat.array.byteLength+detail.array.byteLength,6*position.count)
  const keys=new Set(), sun={value:new Float32Array([1,1])}
  for(const q of ['low','medium','high']){
    const color=mesh.material.clone()
    const grain={image:{width:qualityBudget(q,390,844,3,true).grain}}
    installLighting({name:mesh.name,material:color,geometry:mesh.geometry,userData:mesh.userData},q,grain,sun)
    keys.add(color.customProgramCacheKey())
    const pbr=q!=='low'
    const shader={...(pbr?ShaderLib.standard:ShaderLib.lambert),uniforms:{}}
    color.onBeforeCompile(shader)
    assert.equal(shader.uniforms.roomPower,lights.uniform)
    assert.equal(shader.uniforms.finishGrain.value,grain)
    assert.equal(shader.fragmentShader.includes('roomReflection('),pbr)
    assert.equal(shader.fragmentShader.includes('roomOcclusion('),pbr)
    assert.equal(shader.fragmentShader.includes('#define DETAIL_HIGH'),q==='high')
    assert.equal(shader.fragmentShader.includes('float ambientField('),q==='high')
    assert.equal(shader.fragmentShader.includes('mirrorAt('),pbr)
    assert.equal(shader.fragmentShader.includes('extraBounce('),pbr)
    assert.equal(mesh.geometry.attributes.coat,coat)
    if(pbr){
      assert.equal(shader.uniforms.finishSun,sun)
      assert.match(shader.fragmentShader,/roughnessFactor=finishCoat.a/)
      assert.match(shader.fragmentShader,/metalnessFactor=finishDetail.x/)
    }
    color.dispose()
  }
  assert.equal(keys.size,3)
  assert(createComparison(false).children.every(o=>!o.geometry.attributes.coat))
})

test('高清保留上一版极致纹理和阴影精度，默认像素预算仍生效',()=>{
  for(const coarse of [true,false]) {
    const hd=qualityBudget('medium',1443,902,1,coarse)
    assert.equal(hd.grain,512)
    assert.equal(hd.shadowSize,coarse?2048:3072)
    assert(hd.ratio*hd.ratio*1443*902<=(coarse?1350000:2500000)+1e-6)
  }
})

test('极致档按真实几何生成距离场，玻璃不遮光，触屏采用较小的体素网格',()=>{
  const model=createComparison(true)
  for(const coarse of [true,false]) {
    const field=surfaceField(model,coarse)
    const {data,width,height,depth}=field.image
    assert.equal(data.length,width*height*depth)
    assert.equal(width,coarse?224:320)
    const cell=14.4/width
    function distance(x,y,z) {
      return data[Math.floor((x+.55)/cell)+width*Math.floor((y+.50)/cell)+width*height*Math.floor((z+.16)/cell)]
    }
    assert.equal(distance(6,4,.004),0)
    assert(distance(6,4,1.36)>150)
    assert(distance(5,1.91,1.6)>110)
    field.dispose()
  }
})

test('镜像相机只在可见面前绘制一次并恢复渲染目标，镜背正确裁剪',()=>{
  const mirror=roomMirror()
  const {mirrorPlane,roomMirror:color}=mirror.uniforms
  let target=null,draws=0,released=0,mirrorTarget
  const renderer={
    info:{render:{calls:14}},getRenderTarget:()=>target,setRenderTarget:t=>{target=t},
    render(_,eye) {
      assert(target && target.texture.generateMipmaps)
      mirrorTarget=target
      assert.equal(color.value,null)
      assert.equal(mirrorPlane.value.length(),0)
      if(!draws) {
        assert(Math.abs(eye.position.x-(2*12.444-10.515))<1e-5)
        assert(new Vector3(12.444,1.55,-4.72).project(eye).z < -1)
        assert(new Vector3(12.40,1.55,-4.72).project(eye).z > -1)
      }
      draws++
    },
  }
  const camera=new PerspectiveCamera(70,1.6,.035,200)
  camera.position.set(10.515,1.55,-4.685)
  camera.lookAt(12.21,1.22,-5.59)
  mirror.render(renderer,{},camera,'medium',true)
  assert.equal(draws,1)
  assert.equal(target,null)
  assert.equal(mirrorPlane.value.w,12.444)
  assert.equal(color.value,mirrorTarget.texture)
  mirrorTarget.addEventListener('dispose',()=>released++)
  mirror.dispose()
  assert.equal(released,1)
  camera.position.set(4.86,1.58,-7.696)
  camera.lookAt(6.72,1.31,-.41)
  mirror.render(renderer,{},camera,'medium',false)
  assert.equal(draws,1)
  mirror.render(renderer,{},camera,'high',false)
  assert.equal(mirrorPlane.value.w,-.004)
  assert.equal(draws,2)
  mirror.dispose()
})
