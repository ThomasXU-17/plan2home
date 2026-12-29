import { test } from 'node:test'
import assert from 'node:assert/strict'
import { versionTree, localVersionTree, studyVersionTree } from '../src/viewer/versions.js'
import { validateTour } from '../src/viewer/model.js'

const shell={id:'shell',kind:'shell',parentId:null,label:'毛坯',create:()=>null}
const sample={id:'sample',kind:'sample',parentId:'shell',label:'样板',create:()=>null}
const base=[shell,sample]
function branch(id,parentId,modifiedAt='2026-12-01T00:00:00Z') {
  return {id,kind:'renovation',label:id,parentId,modifiedAt,create:()=>id}
}
const entries=[...base,
  branch('a','sample'), branch('a1','a'), branch('a2','a','2026-12-25T09:00:00+08:00'),
  branch('b','sample'), branch('b1','b','2026-12-27T09:00:00+08:00'),
]

test('内置清单为每个真实版本生成独立场景，共用对照机位',()=>{
  const tree=versionTree()
  const views=tree.shortcut('shell').create().userData.tour.views
  for(const node of tree.nodes) {
    const scene=node.create()
    validateTour(scene.userData.tour)
    assert.deepEqual(scene.userData.tour.views,views)
    assert.ok(scene.children.length)
    assert.notEqual(node.create(),scene)
  }
})

test('没有装修时回落到真实样板，不把占位名称当成新节点',()=>{
  const tree=versionTree(base)
  assert.equal(tree.nodes.length,2)
  assert.equal(tree.shortcut('renovation'),tree.shortcut('sample'))
  assert.equal(tree.shortcut('sample').parent,tree.shortcut('shell'))
})

test('本机两份样板在毛坯下同级，独立记忆选择，装修分支仍基于样板 01',()=>{
  const data = new ArrayBuffer(8)
  for (const tree of [localVersionTree(), studyVersionTree(data,()=>null,{buffer:data,create:()=>null})]) {
    const first=tree.shortcut('sample'), second=tree.shortcut('sample','sample-02')
    assert.equal(first.id,'sample')
    assert.equal(second.label,'样板 02')
    assert.equal(second.kind,'sample')
    assert.equal(second.parent,tree.shortcut('shell'))
    assert.equal(first.level,second.level)
    assert.notEqual(first.row,second.row)
    assert.notEqual(second.create(),second.create())
    assert.equal(tree.shortcut('renovation',second.id),tree.shortcut('renovation'))
    assert.equal(tree.shortcut('sample','quiet-luxury'),first)
    for(const node of tree.nodes.filter(n=>n.kind==='renovation')) assert.notEqual(node.parent,second)
  }
  assert.deepEqual(versionTree().nodes.map(n=>n.id),['shell','sample'])
  assert.throws(()=>versionTree([...base,{...sample,id:'sample-02',parentId:'sample'}]),/样板必须/)
})

test('本机书房从样板分支，切换时复用数据但重建场景，不改变公开清单',()=>{
  const buffer=new ArrayBuffer(32)
  const tree=studyVersionTree(buffer,data=>({data}))
  const node=tree.shortcut('renovation')
  assert.equal(node.kind,'renovation')
  assert.equal(node.id,'quiet-luxury')
  assert.equal(node.label,'装修 01 · 静奢')
  assert.equal(node.parent,tree.shortcut('sample'))
  assert.equal(node.bytes,buffer.byteLength)
  const first=node.create(), second=node.create()
  assert.notEqual(first,second)
  assert.equal(first.data,buffer)
  assert.equal(second.data,buffer)
  assert.equal(versionTree().shortcut('renovation').kind,'sample')
})

test('全屋版本继承书房，装修首次选最新，之后可回到独立的书房方案',()=>{
  const study=new ArrayBuffer(32), buffer=new ArrayBuffer(64)
  const tree=studyVersionTree(study,data=>({data}),{buffer,create:(base,extra)=>({base,extra})})
  const node=tree.shortcut('renovation')
  assert.equal(node.id,'quiet-luxury-auto')
  assert.equal(node.label,'装修 02 · 静奢auto')
  assert.equal(node.parent.id,'quiet-luxury')
  assert.equal(node.bytes,96)
  assert.equal(node.create().base,study)
  assert.equal(node.create().extra,buffer)
  assert.equal(tree.shortcut('renovation',node.parent.id).create().data,study)
  assert.equal(versionTree().nodes.length,2)
})

test('稳定编号连接多级分叉，父版本可独立查看，叶节点互不覆盖',()=>{
  const tree=versionTree([...entries,branch('a21','a2'),branch('a22','a2')].reverse())
  assert.equal(tree.levels,5)
  assert.equal(tree.leaves,4)
  const positions=new Set(tree.nodes.map(n=>n.level+':'+n.row))
  assert.equal(positions.size,tree.nodes.length)
  const a21=tree.nodes.find(n=>n.id==='a21')
  assert.equal(a21.parent.create(),'a2')
  assert.equal(a21.parent.parent.id,'a')
  assert.equal(a21.parent.parent.parent.id,'sample')
  assert.equal(tree.shortcut('renovation','a2'),a21.parent)
})

test('最近修改的方案优先，本次选过的版本覆盖默认，缺失或非装修编号不覆盖',()=>{
  const tree=versionTree(entries)
  assert.equal(tree.shortcut('renovation').id,'b1')
  assert.equal(tree.shortcut('renovation','a2').id,'a2')
  assert.equal(tree.shortcut('shell','a2').id,'shell')
  assert.equal(tree.shortcut('sample','a2').id,'sample')
  assert.equal(tree.shortcut('renovation','removed').id,'b1')
  assert.equal(tree.shortcut('renovation','shell').id,'b1')
  assert.equal(versionTree(entries).shortcut('renovation').id,'b1')
})

test('跨时区按实际时刻比较，同一时刻按稳定编号选择，不依赖清单顺序',()=>{
  const tied=[...entries,branch('a3','a','2026-12-27T01:00:00Z')]
  assert.equal(versionTree(tied).shortcut('renovation').id,'a3')
  assert.equal(versionTree(tied.reverse()).shortcut('renovation').id,'a3')
  assert.equal(versionTree([...tied,branch('c','shell','2026-12-27T01:01:00Z')]).shortcut('renovation').id,'c')
})

test('拒绝来源不明、重复、循环、缺少场景或修改时间无效的版本',()=>{
  assert.throws(()=>versionTree([...base,branch('x','absent')]),/来源/)
  assert.throws(()=>versionTree([...entries,branch('a','shell')]),/重复/)
  assert.throws(()=>versionTree([...base,branch('x','y'),branch('y','x')]),/循环/)
  assert.throws(()=>versionTree([...base,{...branch('x','sample'),create:null}]),/不完整/)
  for(const time of ['2026-12-27','无效','2026-12-27T12:30:00']) {
    assert.throws(()=>versionTree([...base,branch('x','sample',time)]),/时间/)
  }
})
