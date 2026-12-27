import assert from 'node:assert/strict'
import { test } from 'node:test'
import { BufferGeometry, Color, Mesh, MeshLambertMaterial, ShaderLib, Uint8BufferAttribute } from 'three'
import {
  circuits, createSettings, installLighting, lights, presets, setExterior, spots, strips, zones,
} from '../src/viewer/lighting.js'
import { daylight, lightingDaylight, lightingPeriods, periods, seasons } from '../src/viewer/sunlight.js'

const power = state => Array.from(state.uniform.value, n => Math.round(100*n))

test('四个预设同步切换时段和三路亮度，可以独立调光和恢复上次亮度', () => {
  const s = createSettings()
  assert.equal(s.preset,1)
  assert.deepEqual(power(s),[0,0,0])
  s.view(true,'inside')
  const levels = [[0,0,0],[75,85,85],[45,100,80],[100,100,100]]
  assert.equal(presets.length,4)
  assert.equal(circuits.length,3)
  for (const i of presets.keys()) {
    s.scene(i)
    assert.equal(s.preset,i)
    assert.equal(s.period,[1,1,2,3][i])
    assert.deepEqual(power(s),levels[i])
  }
  for (const i of circuits.keys()) {
    s.set(i,30+i)
    s.toggle(i)
    assert.equal(power(s)[i],0)
    s.toggle(i)
  }
  assert.equal(s.preset,-1)
  assert.deepEqual(power(s),[30,31,32])
  s.set(0,150)
  s.set(1,-2)
  assert.deepEqual(power(s),[100,0,32])
  for (const i of circuits.keys()) s.set(i,0)
  assert.deepEqual(power(s),[0,0,0])
  assert.equal(s.period,3)
})

test('毛坯和平面俯视暂停灯具，回到样板或装修恢复时段与自定义亮度', () => {
  const s = createSettings()
  s.view(true,'inside')
  s.scene(3)
  s.set(1,44)
  for (const [finished,mode] of [[false,'inside'],[true,'plan'],[false,'orbit']]) {
    s.view(finished,mode)
    assert.deepEqual(power(s),[0,0,0])
    if (!finished) s.time(0)
    s.view(true,'orbit')
    assert.equal(s.period,3)
    assert.deepEqual(power(s),[100,44,100])
  }
  s.time(0)
  assert.equal(s.period,0)
  assert.deepEqual(power(s),[100,44,100])
})

test('照明在三个日照档之外增加夜间，四季的 21 时均关闭太阳直射，平面俯视不受影响', () => {
  const site = {latitude:30, longitude:120}
  assert.deepEqual(lightingPeriods,[...periods,'夜间'])
  for (const i of seasons.keys()) {
    for (const j of lightingPeriods.keys()) {
      const day = lightingDaylight(site,i,j)
      assert.deepEqual(day.hours,[8,12,seasons[i].evening,21])
      assert(day.direction.every(Number.isFinite))
      if (j<3) assert.deepEqual(day.direction,daylight(site,i,j).direction)
      const sun = {intensity:2}, hemi = {intensity:2,color:new Color()}, sky = new Color()
      setExterior(day,'plan',sun,hemi,sky)
      assert.equal(sun.intensity,2)
      assert.equal(hemi.intensity,2)
      setExterior(day,'inside',sun,hemi,sky)
      if (j===3) {
        assert(day.altitude<0)
        assert.equal(sun.intensity,0)
        assert(hemi.intensity>0 && hemi.intensity<.3)
      } else if (j===2) {
        assert(sun.intensity<2 && hemi.intensity<2)
      } else {
        assert.equal(sun.intensity,2)
        assert.equal(hemi.intensity,2)
      }
    }
  }
})

test('灯位表以房间为单位组织四个筒灯、灯槽、柜灯及洗墙灯', () => {
  assert.equal(zones.length,12)
  assert.equal(zones.filter(z => z[9]>0).length,6)
  for (const [x,X,y,Y,x1,x2,y1,y2,h] of zones) {
    assert(x<x1 && x1<x2 && x2<X)
    assert(y<y1 && y1<y2 && y2<Y)
    assert(h>0)
  }
  assert.equal(spots.length,2)
  assert.equal(strips.length,11)
  for (const [i,[group,x,X,y,Y,h]] of strips.entries()) {
    assert.equal(group,i<8 ? 2 : 3)
    assert(x<X && y<Y && h>0)
  }
})

test('只有带样板饰面和灯组属性的不透明材质接入光照，保留原静态属性与材质钩子', () => {
  for (const [finish,fixture,glass] of [
    [false,false,false], [true,false,false], [false,true,false], [true,true,true], [true,true,false],
  ]) {
    const obj = new Mesh(new BufferGeometry(), new MeshLambertMaterial())
    obj.name = glass ? 'glass' : 'ceiling'
    if (finish) obj.userData.finish = [.8,.7,.6]
    const flags = new Uint8BufferAttribute([1,1,1],1)
    if (fixture) obj.geometry.setAttribute('fixture',flags)
    const prior = s => { s.uniforms.prior = {value:true} }
    obj.material.onBeforeCompile = prior
    const key = obj.material.customProgramCacheKey()
    installLighting(obj)
    assert.equal(obj.geometry.attributes.fixture,fixture ? flags : undefined)
    if (!finish || !fixture || glass) {
      assert.equal(obj.material.onBeforeCompile,prior)
      assert.equal(obj.material.customProgramCacheKey(),key)
      continue
    }
    assert.notEqual(obj.material.customProgramCacheKey(),key)
    const compiled = {...ShaderLib.lambert,uniforms:{}}
    obj.material.onBeforeCompile(compiled)
    assert(compiled.uniforms.prior.value)
    assert.equal(compiled.uniforms.roomPower,lights.uniform)
    assert.equal(compiled.uniforms.roomEdges.value.length,zones.length*4)
    assert.equal(compiled.uniforms.washer.value.length,spots.length*3)
    assert.equal(compiled.uniforms.stripHeight.value.length,strips.length)
    assert.match(compiled.vertexShader,/lampKind=fixture/)
    assert.match(compiled.fragmentShader,/outgoingLight=litSurface/)
  }
})
