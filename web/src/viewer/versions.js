import { createComparison } from './sample.js'
import { createSample02 } from './sample-02.js'

// 只登记当前构建允许展示的场景。装修分支另填设计最后修改时间 modifiedAt（含时区）。
const versions = [
  { id:'shell', kind:'shell', label:'毛坯房', parentId:null, create:()=>createComparison(false) },
  { id:'sample', kind:'sample', label:'样板 01', parentId:'shell', create:()=>createComparison(true) },
]

// 两套样板都直接来自毛坯。修正版为本机方案，不依赖装修模型是否加载成功。
export function localVersionTree(renovations=[]) {
  return versionTree([...versions,
    { id:'sample-02', kind:'sample', label:'样板 02', parentId:'shell', create:createSample02 },
    ...renovations,
  ])
}

// 仅本机成功读取装修副本后调用。重复切换复用字节，每次重新创建 Three.js 场景。
export function studyVersionTree(buffer,create,auto) {
  const entries=[{
    id:'quiet-luxury', kind:'renovation', label:'装修 01 · 静奢', parentId:'sample',
    modifiedAt:'2026-12-27T23:26:00+08:00', bytes:buffer.byteLength, create:()=>create(buffer),
  }]
  if(auto) entries.push({
    id:'quiet-luxury-auto', kind:'renovation', label:'装修 02 · 静奢auto', parentId:'quiet-luxury',
    modifiedAt:'2026-12-29T23:30:22+08:00', bytes:buffer.byteLength+auto.buffer.byteLength,
    create:()=>auto.create(buffer,auto.buffer),
  })
  return localVersionTree(entries)
}

export function versionTree(entries=versions) {
  const index=new Map(), children=new Map()
  let latest
  for(const entry of entries) {
    const {id,kind,label,parentId,modifiedAt,create}=entry
    if(!id || index.has(id) || !label || typeof create!=='function')
      throw new Error('版本编号重复或资料不完整：'+id)
    const node={...entry}
    if(kind==='renovation') {
      node.time=Date.parse(modifiedAt)
      if(!Number.isFinite(node.time) || !/(Z|[+-]\d\d:\d\d)$/.test(modifiedAt))
        throw new Error('装修版本缺少带时区的修改时间：'+id)
      if(!latest || node.time>latest.time || (node.time===latest.time && id<latest.id)) latest=node
    } else if(kind==='sample') {
      if(parentId!=='shell') throw new Error('样板必须基于毛坯房')
    } else if(kind!=='shell' || id!=='shell') {
      throw new Error('未知版本类型：'+kind)
    }
    index.set(id,node)
    if(!children.has(parentId)) children.set(parentId,[])
    children.get(parentId).push(node)
  }
  const shell=index.get('shell'), sample=index.get('sample')
  if(shell?.kind!=='shell' || shell.parentId!==null || sample?.kind!=='sample' || sample.parentId!==shell.id)
    throw new Error('样板必须基于毛坯房')

  // 叶节点按清单顺序排开，父节点放在首尾子节点中间。尺寸由树决定。
  const nodes=[]
  let levels=0, leaves=0
  function visit(node,parent,level) {
    node.parent=parent
    node.level=level
    levels=Math.max(levels,level+1)
    nodes.push(node)
    const next=children.get(node.id)
    if(!next) node.row=leaves++
    else {
      for(const child of next) visit(child,node,level+1)
      node.row=(next[0].row+next.at(-1).row)/2
    }
  }
  visit(shell,null,0)
  if(nodes.length!==index.size) throw new Error('版本来源缺失或存在循环')

  function shortcut(kind,lastId) {
    const last=index.get(lastId)
    if(last?.kind===kind && (kind==='sample' || kind==='renovation')) return last
    return kind==='renovation' ? latest ?? sample : index.get(kind)
  }
  return {nodes,levels,leaves,shortcut}
}
