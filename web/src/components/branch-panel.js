import { icon } from './icons.js'

export function branchPanel(tree, beforeOpen, choose) {
  const byId=id=>document.getElementById(id)
  const panel=byId('branchPanel'), trigger=byId('branchToggle')
  const scroll=byId('branchScroll'), map=byId('branchMap'), svg=map.querySelector('svg')
  const error=byId('branchError'), note=byId('branchNote')
  const vertical=matchMedia('(max-width:600px)')
  const {nodes,levels,leaves}=tree
  const points=new Map()
  let selected
  panel.style.setProperty('--branch-width',Math.max(324,Math.min(620,levels*126+22))+'px')
  if(tree.shortcut('renovation').kind==='sample') {
    note.textContent='暂无独立装修方案，装修暂用样板 01。'
    note.hidden=false
  }

  for(const node of nodes) {
    const button=document.createElement('button')
    button.type='button'
    button.innerHTML='<i>'+icon('check')+'</i><span></span>'
    button.lastElementChild.textContent=node.label
    button.title=node.parent ? node.label+' · 源自'+node.parent.label : node.label
    button.setAttribute('aria-label',button.title)
    button.dataset.branch=node.id
    button.onclick=()=>{
      try {
        choose(node)
        close(true)
      } catch {
        error.textContent='无法打开“'+node.label+'”，请重试或选择其他版本。'
        error.hidden=false
      }
    }
    map.append(button)
    let edge
    if(node.parent) {
      edge=document.createElementNS(svg.namespaceURI,'path')
      svg.append(edge)
    }
    points.set(node,{button,edge})
  }

  function mark(current) {
    const path=new Set()
    for(let node=current;node;node=node.parent) path.add(node)
    for(const [node,{button,edge}] of points) {
      button.setAttribute('aria-pressed',String(node===current))
      button.classList.toggle('on-path',path.has(node))
      edge?.classList.toggle('on-path',path.has(node))
    }
    selected=points.get(current)?.button
    trigger.disabled=false
  }

  // 不压缩密集节点，超出浮窗的部分可滚动。窄屏将代际方向改为从上到下。
  function layout() {
    if(panel.hidden) return
    const down=vertical.matches
    const cols=down ? leaves : levels
    const step=Math.max(down?70:120,scroll.clientWidth/cols)
    map.style.width=cols*step+'px'
    map.style.height=(down ? levels*94 : leaves*84+16)+'px'
    map.style.setProperty('--label-width',Math.min(step-6,156)+'px')
    for(const [node,point] of points) {
      const {button}=point
      const x=point.x=((down?node.row:node.level)+.5)*step
      const y=point.y=down ? node.level*94+24 : node.row*84+32
      button.style.left=x+'px'
      button.style.top=y+'px'
    }
    // 竖排时统一测量换行后的标签高度，避免在逐个定位节点时反复触发布局。
    if(down) for(const point of points.values()) point.bottom=point.y+point.button.offsetHeight-16
    for(const [node,{x,y,edge}] of points) {
      if(!edge) continue
      const parent=points.get(node.parent)
      const from=parent.x, start=down ? parent.bottom : parent.y
      const mid=(from+x)/2, bend=(start+y)/2
      edge.setAttribute('d',down
        ? `M${from} ${start} C${from} ${bend} ${x} ${bend} ${x} ${y}`
        : `M${from} ${start} C${mid} ${start} ${mid} ${y} ${x} ${y}`)
    }
    selected?.scrollIntoView({block:'nearest',inline:'nearest'})
  }
  function close(focus=false) {
    if(panel.hidden) return false
    panel.hidden=true
    trigger.setAttribute('aria-expanded','false')
    if(focus) trigger.focus()
    return true
  }
  trigger.onclick=()=>{
    if(close()) return
    beforeOpen()
    error.hidden=true
    panel.hidden=false
    trigger.setAttribute('aria-expanded','true')
    layout()
    const target=selected??map.querySelector('button')
    target.focus({preventScroll:true})
  }
  byId('closeBranches').onclick=()=>close(true)
  panel.onkeydown=e=>{
    e.stopPropagation()
    if(e.key==='Escape') close(true)
  }
  function dismiss(e) {
    if(!panel.contains(e.target) && !trigger.contains(e.target)) close()
  }
  document.addEventListener('pointerdown',dismiss)
  document.addEventListener('focusin',dismiss)
  new ResizeObserver(layout).observe(scroll)
  vertical.addEventListener('change',layout)
  return {mark,close}
}
