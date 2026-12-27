import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Box3, Raycaster, Vector3 } from 'three'
import { createComparison } from '../src/viewer/sample.js'
import { blocked } from '../src/viewer/controls.js'
import { zones, strips, spots } from '../src/viewer/lighting.js'

const shell = createComparison(false)
const sample = createComparison(true)
const { views, floors, walls } = sample.userData.tour
sample.updateMatrixWorld()

test('对照版共用原户型和 18 个视点，装修灯组与新增边界只属于样板', () => {
  const base = shell.userData.tour
  assert.equal(base.walls.length,107)
  assert.equal(walls.length,153)
  assert.deepEqual(walls.slice(0,base.walls.length),base.walls)
  assert.deepEqual(floors,base.floors)
  assert.equal(views.length,18)
  assert.deepEqual(views,base.views)
  assert.equal(new Set(views.map(v=>v.id)).size,18)
  assert.equal(sample.children.length,14)
  for(const obj of shell.children){
    assert(!obj.userData.finish)
    assert(!obj.geometry.attributes.fixture)
  }
  for(const obj of sample.children){
    const {attributes,index} = obj.geometry
    assert.equal(obj.userData.finish.length,3)
    for(const attr of Object.values(attributes))assert.ok(attr.array.every(Number.isFinite))
    const flags = attributes.fixture.array
    assert.equal(flags.length,attributes.position.count)
    assert(index.array.every(i=>i<flags.length))
    const ids=index.array
    for(let i=0;i<ids.length;i+=3){
      assert.equal(flags[ids[i]],flags[ids[i+1]])
      assert.equal(flags[ids[i]],flags[ids[i+2]])
    }
  }
  assert(blocked(walls,4,-9.52))
  assert(!blocked(base.walls,4,-9.52))
})

test('灯位处实际命中发光面，筒灯、灯带和重点灯的分组正确', () => {
  function probe(x,y,height,kind) {
    const ray=new Raycaster(new Vector3(x,height-.05,-y),new Vector3(0,1,0),0,.085)
    const hit=ray.intersectObject(sample,true)[0]
    assert.equal(hit?.object.geometry.attributes.fixture.getX(hit.face.a),kind,[x,y,height].join(','))
  }
  for(const [,,,,x,X,y,Y,h] of zones){
    for(const a of [x,X])for(const b of [y,Y])probe(a,b,h,1)
  }
  for(const [k,x,X,y,Y,h] of strips)probe((x+X)/2,(y+Y)/2,h,k)
  for(const [x,y,h] of spots)probe(x,y,h,3)
  const flags=sample.getObjectByName('ceiling').geometry.attributes.fixture.array
  assert(flags.includes(2) && flags.includes(4),'顶板缺少灯槽或暗圈')
})

test('样板从玄关可走到 18 个机位，机位脚下为地面，头顶为吊顶', () => {
  const bounds=new Box3().setFromObject(sample)
  const grid=(x,z)=>[Math.round(x*25),Math.round(z*25)]
  const queue=[grid(views[2].position[0],views[2].position[2])]
  const visited=new Set()
  while(queue.length){
    const [i,j]=queue.pop()
    const x=i/25,z=j/25,key=[i,j].join(',')
    if(visited.has(key)||blocked(walls,x,z))continue
    assert(bounds.containsPoint(new Vector3(x,0,z)),'外墙或栏杆缺口')
    visited.add(key)
    queue.push([i-1,j],[i+1,j],[i,j-1],[i,j+1])
  }
  for(const {name,roomId,position} of views){
    const [x,,z]=position
    assert(floors.some(f=>f.id===roomId),name)
    assert(!blocked(walls,x,z)&&visited.has(grid(x,z).join(',')),name)
    const ray=d=>new Raycaster(new Vector3(...position),new Vector3(0,d,0)).intersectObject(sample,true)[0]
    assert(Math.abs(ray(-1).point.y)<.011,name)
    assert.equal(ray(1)?.object.name,'ceiling',name)
  }
})
