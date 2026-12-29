import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Box3, Raycaster, Vector3 } from 'three'
import { createComparison } from '../src/viewer/sample.js'
import { createSample02 } from '../src/viewer/sample-02.js'
import { validateTour } from '../src/viewer/model.js'
import { blocked } from '../src/viewer/controls.js'
import { zones, strips, spots } from '../src/viewer/lighting.js'
import { surfaceField } from '../src/viewer/surface-field.js'

const shell = createComparison(false)
const sample = createComparison(true)
const revised = createSample02()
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

for (const [id,model,count] of [['01',sample,18],['02',revised,20]]) test('样板 '+id+' 从玄关可走到 '+count+' 个机位，机位脚下为地面，头顶为吊顶', () => {
  const {floors,views,walls}=model.userData.tour
  validateTour(model.userData.tour)
  assert.equal(views.length,count)
  const bounds=new Box3().setFromObject(model)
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
    const ray=d=>new Raycaster(new Vector3(...position),new Vector3(0,d,0)).intersectObject(model,true)[0]
    assert(Math.abs(ray(-1).point.y)<.011,name)
    assert.equal(ray(1)?.object.name,'ceiling',name)
  }
})

// 沿图纸 X、Y 的正方向穿过墙厚，同时检查窗下墙、玻璃、门框和饰面。
function probe(model,x,y,h,east=false,range=.32) {
  const dir = east ? new Vector3(1,0,0) : new Vector3(0,0,-1)
  const ray = new Raycaster(new Vector3(x,h,-y),dir,0,range)
  return ray.intersectObject(model,true).map(hit=>hit.object.name)
}

test('样板 02 的 1、2 号为同高落地窗，3 号飘窗不变，4、9 号双轨门右侧通阳台',()=>{
  const next = revised.userData.tour
  assert.deepEqual(next.floors.slice(0,12),floors)
  assert.deepEqual(next.views.slice(0,18).map(v=>v.position),views.map(v=>v.position))
  for(const x of [1.55,5.95]) {
    assert(probe(revised,x,-.15,.08).includes('wall'))
    assert(probe(revised,x,-.15,.2).includes('glass'))
    assert(probe(revised,x,-.15,2.28).includes('glass'))
    assert(probe(revised,x,-.15,1.13,false,.36).includes('seal'))
    assert(blocked(next.walls,x,0))
  }
  assert(probe(sample,1.55,-.15,.2).includes('wall'))
  assert(probe(revised,10.8,-.15,.32).includes('wall'))
  for (const start of [6.4,9]) {
    assert.equal(probe(revised,start+.5,11.34,.14).filter(m=>m==='glass').length,2)
    assert(blocked(next.walls,start+.5,-11.55))
    for (const h of [.1,1.01,2.2]) assert.deepEqual(probe(revised,start+1.7,11.34,h),[])
    assert(!blocked(next.walls,start+1.7,-11.55))
  }
  assert(blocked(walls,10.7,-11.55))
})

test('样板 02 书房全宽开敞，客厅无隔断、门框或上下轨，旧版仍有阻挡',()=>{
  const next=revised.userData.tour.walls
  assert(blocked(walls,7.05,-8.45) && blocked(walls,5,-1.91))
  for(const [y,xs] of [[8.45,[6.65,7.05,7.71,8.15,8.55]],[1.94,[3.8,5,5.59,6.9,8.48]]]) {
    for(const x of xs) {
      assert(!blocked(next,x,-y))
      for(const h of [.008,.12,1.05,2.4,2.542]) assert.deepEqual(probe(revised,x,y-.15,h),[])
      const down=new Raycaster(new Vector3(x,1.5,-y),new Vector3(0,-1,0)).intersectObject(revised,true)[0]
      assert(Math.abs(down.point.y-.004)<.0005)
    }
  }
  assert(!blocked(next,8.54,-9.12))
  assert(blocked(next,6.1,-8.45))
  assert(!next.some(([l,t,r,b])=>l<8.8 && r>6.4 && t< -8.4 && b> -8.5))
  assert(!next.some(([l,t,r,b])=>l<8.77 && r>3.45 && t< -1.87 && b> -2))
})

test('样板 02 双卫窗台降至 900 mm，8 号仅开在北面外凸段，原东墙完整',()=>{
  for(const [x,y,east] of [[11.75,7.125,true],[12.395,6.16,false]]) {
    assert(probe(revised,x,y,.8,east).includes('wall'))
    for(const h of [1.08,2.28]) assert(probe(revised,x,y,h,east).includes('glass'))
    assert(blocked(revised.userData.tour.walls,east?11.9:x,east?-y:-6.3))
  }
  assert(probe(sample,11.75,7.125,1.08,true).includes('wall'))
  assert(probe(sample,12.59,5.75,1.65,true).includes('glass'))
  for(const y of [5.45,5.75,6.05]) assert(probe(revised,12.59,y,1.65,true).includes('wall'))
  for(const x of [11.72,12.15,12.58]) assert(probe(revised,x,6.18,1.55).includes('wall'))
  assert.equal(sample.userData.lighting,undefined)
  assert(revised.userData.lighting.courtWindow.value[2] < .3)
})

test('门外经两处折角可达两部电梯，主扇外开，副扇、井道、楼梯和邻户保持封闭',()=>{
  const tour = revised.userData.tour
  assert.equal(tour.floors.length,13)
  assert.equal(tour.floors.at(-1).id,'R13')
  assert.deepEqual(tour.views.slice(18).map(v=>[v.id,v.roomId]),[[19,'R13'],[20,'R13']])
  assert(blocked(walls,2.94,-6.3))
  assert.deepEqual(probe(revised,2.94,6.15,1.1),[])
  assert(probe(revised,2.45,6.15,1.1).includes('door'))
  assert(probe(revised,3.2,6.9,1.1,true).includes('door'))
  assert(blocked(tour.walls,3.37,-6.9))
  for (const [x,y] of [[2.425,8.8],[-2.55,8.4]]) {
    assert(probe(revised,x+.1,y-.1,1.2).includes('steel'))
    assert(probe(revised,x,y-.1,2.4).includes('wall'))
    assert(probe(revised,x,10.3,1.1).includes('wall'))
    assert(blocked(tour.walls,x,-y))
    assert(!blocked(tour.walls,x,-y+.32))
    for(let a=7.25;a<y-.18;a+=.08)assert(!blocked(tour.walls,x,-a))
  }
  for (const [x,y] of [[-.65,7.9],[-2.85,6.3],[1.35,6.3],[3.7,7.5],[-3.75,7.5]])
    assert(blocked(tour.walls,x,-y))
  for(let a=5.6;a<7.32;a+=.04)assert(!blocked(tour.walls,2.94,-a))
  for(let a=-2.55;a<2.95;a+=.04)assert(!blocked(tour.walls,a,-7.25))
})

test('门厅和梯前区铺地连续且有顶板，体素覆盖原点以西的墙面',()=>{
  for (const [x,y] of [[2.91,6.42],[3.55,8.34],[3.42,8.69],[2.49,8.42],[1.12,8.38],
    [.2,7.64],[-1.51,8.25],[-2.43,8.11],[-3.5,6.59]]) {
    const hits=d=>new Raycaster(new Vector3(x,1.4,-y),new Vector3(0,d,0)).intersectObject(revised,true)
    const ground=hits(-1).find(h=>h.object.name==='floor')
    assert(ground && Math.abs(ground.point.y)<.001)
    assert.equal(hits(1)[0].object.name,'ceiling')
  }
  const field=surfaceField(revised,true)
  const [start,span]=field.userData.range
  assert(start<-3.85 && start+span>12.95)
  const {width,data}=field.image
  const grid=d=>Math.floor(d*width/span)
  const distance=x=>data[grid(x-start)+width*(grid(7.3+.5)+width*grid(1.3+.16))]
  assert.equal(distance(-3.65),0)
  assert(distance(-2.5)>110)
  field.dispose()
})
