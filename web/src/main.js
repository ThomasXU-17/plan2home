import './styles/main.css'
import { Box3, Vector3 } from 'three'
import { makeWorld } from './viewer/world.js'
import { loadModel, MAX_MODEL_BYTES, validateTour } from './viewer/model.js'
import { blocked, controls, setWalkMode } from './viewer/controls.js'
import { icon, roomIcon } from './components/icons.js'
import { sunPanel } from './components/sun-panel.js'
import { versionTree, localVersionTree, studyVersionTree } from './viewer/versions.js'
import { branchPanel } from './components/branch-panel.js'
import { lightingPanel } from './components/lighting-panel.js'

const $=id=>document.getElementById(id)
const all=selector=>[...document.querySelectorAll(selector)]
const show=(id,on)=>$(id).hidden=!on
const text=(id,value)=>$(id).textContent=value
const toggle=(node,on)=>node.setAttribute('aria-pressed',String(on))
const dialog=document.querySelector('dialog'), body=document.body
const small=matchMedia('(max-width:960px)'), touch=matchMedia('(pointer:coarse)')
const canvas=$('scene'), stage=$('stage')
const s={mode:'orbit',pos:new Vector3(),zoom:1}
let renderer, tour, orbiting=false, active=0, labels=true, quality='medium'
let pins=[], width=1,height=1, frame=0, last=0, sampling=null, idleTimer=0
let updateTime, startTime, sceneFrames, needsTiming, modelStart=0, noticeTimer
let manualFold=small.matches
body.classList.toggle('folded',manualFold)
for (const el of all('[data-i]')) el.insertAdjacentHTML('afterbegin',icon(el.dataset.i))
function toast(msg) {
  text('message',msg)
  show('message',true)
  clearTimeout(noticeTimer)
  noticeTimer=setTimeout(()=>show('message',false),3400)
}
function panel(open) {
  show('metrics',open)
  $('stats').setAttribute('aria-expanded',String(open))
}
function setSpin(on){
  orbiting=on
  toggle($('turn'),on)
  if(on) invalidate()
}
function stopTest(cancelled) {
  if(!sampling) return
  const {yaw,times} = sampling
  s.yaw=yaw
  sampling=null
  if(!cancelled && times.length>1) {
    const elapsed=times.at(-1)-times[0]
    const gaps=times.slice(1).map((t,i)=>t-times[i]).sort((a,b)=>a-b)
    const fps=(gaps.length*1000/elapsed).toFixed(1)
    text('result','平均 '+fps+' FPS · P95 帧间隔 '+gaps[Math.ceil(.95*gaps.length)-1].toFixed(1)+' ms · '+gaps.length+' 帧')
  } else text('result','已取消。测试期间请让本页保持可见，避免操作视角。')
  $('test').innerHTML=icon('activity')+'重新测试'
  invalidate()
}
function interrupt() {
  stopTest(true)
  setSpin(false)
  invalidate()
}
async function loadFurniture(path) {
  const res=await fetch(path)
  if(!res.ok || Number(res.headers.get('content-length'))>MAX_MODEL_BYTES) throw Error()
  const data=await res.arrayBuffer()
  if(!data.byteLength || data.byteLength>MAX_MODEL_BYTES) throw Error()
  return data
}
async function loadStudy() {
  try {
    const [data,{createRenovation,createAuto},extra]=await Promise.all([
      loadFurniture('./study.glb'), import('./viewer/renovation.js'),
      __AUTO__ ? loadFurniture('./auto.glb').catch(()=>null) : null,
    ])
    if(__AUTO__ && !extra) toast('未能读取全屋模型，仍可查看书房方案。')
    return studyVersionTree(data,createRenovation,extra && {buffer:extra,create:createAuto})
  } catch {
    toast('未能读取本机书房模型，装修暂用样板。')
    return localVersionTree()
  }
}
const versions=__STUDY__ ? await loadStudy() : __LOCAL__ ? localVersionTree() : versionTree()
const lastVersion=new Map()
let indoor, version, localShell=false
const sunlight=sunPanel(day=>{
  indoor?.time(day.period)
  s.daylight=day
  invalidate()
},interrupt)
indoor=lightingPanel({sunlight,interrupt,invalidate})
const branches=branchPanel(versions,()=>{
  input.cancel()
  qualityPanel(false)
  panel(false)
  indoor.close()
  sunlight.close()
  if(small.matches) fold(true)
},chooseVersion)
const input=controls(canvas,$('joystick'),s,interrupt,()=>select(s.mode,active),()=>{
  if(branches.close(true)) return
  if(!$('quality').hidden) return qualityPanel(false,true)
  if(indoor.close(true)) return
  if(!$('sunPanel').hidden) return sunlight.close(true)
  if(sampling) return stopTest(true)
  if(!$('metrics').hidden) return panel(false)
  if (s.mode==='inside') select('orbit')
})
function fit() {
  if(!s.center) return
  const plan=s.mode==='plan'
  const usableW=width - (width<650 ? 30 : 126)
  const usableH=height - (width<650 ? 118 : 114)
  const span=plan ? {w:s.size,h:s.size} : s.fit
  s.scale=Math.max(span.w*height/Math.max(usableW,200),span.h*height/Math.max(usableH,200))
}

// 凹形户型按默认视角可见的投影范围居中，避免过度留白或遮住外墙。
function framing(group,center) {
  const yaw=.39,pitch=1.015
  const u=new Vector3(Math.cos(yaw),0,-Math.sin(yaw))
  const v=new Vector3().setFromSphericalCoords(1,-pitch,yaw)
  let l=Infinity,r=-Infinity,t=-Infinity,b=Infinity
  const p=new Vector3()
  for(const obj of group.children){
    if(!obj.name||obj.name==='ceiling') continue
    const positions=obj.geometry.attributes.position
    for(let i=0;i<positions.count;i++){
      p.fromBufferAttribute(positions,i).sub(center)
      const x=p.dot(u), y=p.dot(v)
      l=Math.min(x,l);r=Math.max(x,r);t=Math.max(y,t);b=Math.min(y,b)
    }
  }
  return {yaw,pitch,w:r-l,h:t-b,center:center.clone().addScaledVector(u,(l+r)/2).addScaledVector(v,(t+b)/2)}
}
function resize(){
  if (!renderer) return
  width=Math.max(1,stage.clientWidth)
  height=Math.max(1,stage.clientHeight)
  renderer.resize(width,height,quality)
  fit()
  text('dimensions',canvas.width+' × '+canvas.height)
  invalidate()
}
function fold(on) {
  body.classList.toggle('folded',on)
  resize()
}
function hints() {
  const items=s.mode==='inside' ?
    [['drag','拖动环顾'],['keyboard','W A S D 移动'],['exit','Esc 返回鸟瞰']] :
    s.mode==='orbit' ? [['mouse','左键旋转'],['pan','右键平移'],['scroll','滚轮缩放']] :
      [['pan','拖动平移'],['scroll','滚轮缩放']]
  $('hint').innerHTML=items.map(([k,t])=>'<span>'+icon(k)+t+'</span>').join('')
}
function applyWalkMode(mode) {
  setWalkMode(s,tour.views[active],mode)
  for(const button of all('[data-walk]')) toggle(button,button.dataset.walk===s.walkMode)
}
function select(mode,id=active) {
  if(!tour) return
  interrupt()
  const interior=mode==='inside'
  const before=s.mode
  s.mode=mode
  indoor.view(s.finished,mode)
  body.classList.toggle('interior',interior)
  if(interior) {
    active=(id+tour.views.length)%tour.views.length
    const view=tour.views[active]
    s.pos.fromArray(view.position)
    const delta=new Vector3(...view.target).sub(s.pos).normalize()
    s.yaw=Math.atan2(-delta.x,-delta.z)
    s.pitch=Math.asin(delta.y)
    applyWalkMode()
    text('current',view.name)
  } else {
    s.pos.copy(mode==='plan'?s.center:s.fit.center)
    s.yaw=mode==='plan'?0:s.fit.yaw
    s.pitch=mode==='plan'?Math.PI/2-.00001:s.fit.pitch
    s.zoom=1
  }
  if(before!==mode || small.matches) fold(small.matches || manualFold)
  show('walkTitle',interior)
  show('walkMode',interior)
  show('joystick',interior&&(touch.matches||small.matches))
  show('tag',!interior)
  show('turn',mode!=='plan')
  show('light',mode!=='plan')
  if(mode==='plan') sunlight.close()
  show('labels',!interior&&labels)
  for(const button of all('nav button')) toggle(button,button.dataset.mode===mode)
  for(const [i,button] of all('#roomList button').entries()) toggle(button,interior&&active===i)
  hints()
  resize()
  if (small.matches) panel(false)
}
function makeNavigation() {
  const list=$('roomList')
  list.replaceChildren()
  text('count',tour.views.length)
  tour.views.forEach((view,i)=>{
    const button=document.createElement('button')
    button.innerHTML=roomIcon(view.name)+'<span></span>'+icon('right')
    button.querySelector('span').textContent=view.name
    button.onclick=()=>select('inside',i)
    list.append(button)
  })
  $('labels').replaceChildren()
  pins=tour.floors.map(room=>{
    const button=document.createElement('button')
    button.className='pin'
    button.textContent=room.name
    const [x,z]=room.center
    let i=tour.views.findIndex(v=>v.roomId===room.id)
    // 共用视点时先找朝向该房间的命名机位，例如“洗漱区看客卫”。
    if(i===-1) i=tour.views.findIndex(v=>v.name.endsWith('看'+room.name))
    if(i===-1) {
      const rank=tour.views.map(v=>Math.hypot(x-v.position[0],z-v.position[2]))
      i=rank.indexOf(Math.min(...rank))
    }
    button.title='进入 · '+tour.views[i].name
    button.onclick=()=>select('inside',i)
    $('labels').append(button)
    return {button, point:new Vector3(x,1.55,z),w:0,h:0}
  })
}
const projection=new Vector3()
function project(cam){
  if(!labels||s.mode==='inside') return
  const boxes=[]
  for(const item of pins){
    const {point,button}=item
    if(!item.w) {
      item.w=button.offsetWidth
      item.h=button.offsetHeight
    }
    const p=projection.copy(point).project(cam)
    const x=Math.round((1+p.x)*width/2),y=Math.round((1-p.y)*height/2)
    const clash=boxes.some(b=>Math.abs(b.x-x)<(b.w+item.w)/2+3&&Math.abs(b.y-y)<item.h+3)
    const visible=!clash && x>item.w/2 && x<width-item.w/2 && y>item.h/2 && y<height-item.h/2 && s.pitch>.42
    button.style.visibility=visible?'visible':'hidden'
    if(visible){
      boxes.push({x,y,w:item.w})
      button.style.transform='translate3d('+x+'px,'+y+'px,0) translate(-50%,-50%)'
    }
  }
}
function invalidate(){
  if(tour&&!frame&&!document.hidden) frame=requestAnimationFrame(draw)
}
function draw(now){
  frame=0
  if(!tour) return
  // 自动展示无需跑满高刷屏，测速和直接操作不受此限制。
  if(orbiting && now-last<16) return invalidate()
  const dt=Math.min(.06,(now-last)/1000)
  const moving=input.tick(dt,tour.walls)
  if(orbiting) s.yaw+=dt*(s.mode==='inside'?.26:.17)
  if(sampling) {
    const t=sampling.times
    t.push(now)
    const elapsed=now-t[0]
    s.yaw=sampling.yaw+Math.sin(Math.PI*2*elapsed/5000)*.7
    if(elapsed>=5000) stopTest(false)
  }
  const {cam,calls,tris}=renderer.draw(s)
  project(cam)
  if(needsTiming) {
    needsTiming=false
    const ms=Math.round(performance.now()-modelStart)
    text('ready',ms+' ms')
    show('loading',false)
  }
  if(calls!==sceneFrames?.calls||tris!==sceneFrames?.tris){
    text('calls',calls)
    text('tris',tris.toLocaleString('zh-CN'))
    sceneFrames={calls,tris}
  }
  if(now-last>350||!startTime){
    updateTime=0
    startTime=now
  } else {
    updateTime++
    if(now-startTime>=400) {
    text('live',Math.round(1000*updateTime/(now-startTime))+' FPS')
    updateTime=0;startTime=now
    }
  }
  last=now
  clearTimeout(idleTimer)
  if(orbiting||moving||sampling) invalidate()
  else idleTimer=setTimeout(()=>{text('live','已静止');startTime=0},550)
}

const observers=new ResizeObserver(()=>{
  stopTest(true)
  for(const p of pins) p.w=0
  resize()
})
observers.observe(stage)
small.addEventListener('change',()=>{
  manualFold=small.matches
  fold(manualFold)
  show('joystick',s.mode==='inside'&&(touch.matches||small.matches))
})
document.addEventListener('visibilitychange',()=>{
  if(document.hidden) {
    if(frame) cancelAnimationFrame(frame)
    frame=0
    stopTest(true)
  } else invalidate()
})
for(const el of all('nav button')) el.onclick=()=>select(el.dataset.mode)
for(const el of all('[data-walk]')) el.onclick=()=>{
  if(s.walkMode===el.dataset.walk) return
  interrupt()
  applyWalkMode(el.dataset.walk)
}
function qualityPanel(open,restoreFocus=false) {
  if(open) {
    panel(false)
    indoor.close()
    sunlight.close()
    if(small.matches) fold(true)
  }
  show('quality',open)
  $('qualityToggle').setAttribute('aria-expanded',String(open))
  if(open) $('quality').querySelector('[aria-pressed=true]').focus()
  else if(restoreFocus) $('qualityToggle').focus()
}
$('qualityToggle').onclick=()=>qualityPanel($('quality').hidden)
$('closeQuality').onclick=()=>qualityPanel(false,true)
function dismissQuality(e) {
  if(!$('quality').hidden && !$('quality').contains(e.target) && !$('qualityToggle').contains(e.target)) {
    qualityPanel(false)
  }
}
document.addEventListener('pointerdown',dismissQuality)
document.addEventListener('focusin',dismissQuality)
for(const el of all('[data-q]')) el.onclick=()=>{
  if(quality!==el.dataset.q) {
    stopTest(true)
    quality=el.dataset.q
    text('qualityName',el.querySelector('strong').textContent)
    for(const other of all('[data-q]')) toggle(other,other===el)
    resize()
  }
  qualityPanel(false,true)
}
$('in').onclick=()=>input.zoom(1.18)
$('out').onclick=()=>input.zoom(1/1.18)
$('reset').onclick=()=>select(s.mode)
$('fold').onclick=()=>fold(manualFold=true)
$('drawer').onclick=()=>{panel(false);fold(manualFold=false)}
$('tag').onclick=()=>{
  labels=!labels
  show('labels',labels)
  toggle($('tag'),labels)
  invalidate()
}
$('turn').onclick=()=>{stopTest(true);setSpin(!orbiting)}
$('prev').onclick=()=>select('inside',active-1)
$('next').onclick=()=>select('inside',active+1)
$('stats').onclick=()=>{
  if(small.matches) fold(true)
  panel($('metrics').hidden)
}
$('closeStats').onclick=()=>panel(false)
$('test').onclick=()=>{
  if(sampling) return stopTest(true)
  if(s.mode==='plan') {select('orbit');panel(true)}
  setSpin(false)
  sampling={yaw:s.yaw,times:[]}
  text('result','正在测量 5 秒内的连续绘制帧率…')
  text('test','取消测试')
  invalidate()
}
$('help').onclick=()=>{interrupt();dialog.showModal()}
$('dismiss').onclick=()=>dialog.close()
dialog.onclick=e=>{if(e.target===dialog) dialog.close()}
$('expand').onclick=async()=>{
  try {
    if(document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  } catch {toast('此浏览器不支持全屏')}
}
document.onfullscreenchange=()=>{
  const full=!!document.fullscreenElement
  $('expand').innerHTML=icon(full?'exit':'expand')
  $('expand').title=full?'退出全屏':'全屏'
  $('expand').setAttribute('aria-label',$('expand').title)
}
if(!document.fullscreenEnabled) show('expand',false)
function markVersion(node,source,kind) {
  version=node
  if(node && node.kind===kind) lastVersion.set(kind,node.id)
  text('source',source)
  $('source').title=source
  $('source').dataset.fallback=String(kind==='renovation' && node?.kind==='sample')
  branches.mark(node)
  for (const button of all('[data-version]')) {
    toggle(button,button.dataset.version===kind)
    button.disabled=false
  }
}

function setupTv(tv) {
  $('moveTv')?.remove()
  if(!tv) return
  const button=document.createElement('button')
  button.id='moveTv'
  button.type='button'
  const label=()=>button.textContent=tv.parked?'推至观影位':'电视归位'
  label()
  button.onclick=()=>{
    interrupt()
    if(!tv.move(s.pos)) return toast('请先走出电视移动范围，再切换位置。')
    renderer.updatePlan()
    label()
  }
  $('walkMode').append(button)
}

function install(group,bytes,source,started,node=null,kind=node?.kind) {
  // 本机预加载的毛坯与内置方案共享坐标，手动选择的外部文件则单独处理。
  const pose=(version || localShell) && node ? {
    yaw:s.yaw,pitch:s.pitch,pos:s.pos.clone(),fov:s.fov,zoom:s.zoom,
  } : null
  const nextTour=group.userData.tour
  if(node) validateTour(nextTour)
  // 使用默认视图时按新轮廓居中，保留用户已做的平移或缩放。
  const centered=pose && s.mode!=='inside' && s.zoom===1 && s.pos.equals(s.mode==='plan'?s.center:s.fit.center)
  // 旧分支没有门外公区。即使从玄关步行出去，也不能将站位恢复在模型之外。
  const outside=__LOCAL__ && pose && s.mode==='inside' && version?.id==='sample-02'
    && s.pos.x<3.65 && s.pos.z<=-6.3 && s.pos.z>=-8.9
  const box=new Box3().setFromObject(group)
  const nextFit=framing(group,box.getCenter(new Vector3()))
  if(!(nextFit.w>0 && nextFit.h>0 && Number.isFinite(nextFit.w+nextFit.h))) throw new Error('场景范围无效')
  const {center,size,delivery}=renderer.load(group,box)
  if(__AUTO__) setupTv(group.userData.tv)
  stopTest(true)
  s.center=center;s.size=size
  s.fit=nextFit
  s.finished=delivery
  if(pose && localShell) active=Math.max(0,nextTour.views.findIndex(v=>v.id===tour.views[active].id))
  if(outside || active>=nextTour.views.length) active=Math.max(0,nextTour.views.findIndex(v=>v.id===3))
  localShell=false
  tour=nextTour
  if(!pose) active=0
  needsTiming=true;modelStart=started
  text('bytes',bytes?(bytes/1000000).toFixed(2)+' MB':'程序生成')
  text('live','就绪')
  text('result','静止时暂停绘制。测试会让当前视角转动 5 秒，再恢复原位。')
  makeNavigation()
  select(pose?s.mode:'orbit',active)
  if(pose) {
    if(centered) pose.pos.copy(s.pos)
    if(outside) {
      toast('此版本未建门外公区，已回到玄关。')
    } else if(s.mode==='inside' && blocked(tour.walls,pose.pos.x,pose.pos.z)){
      toast('此处有新增构件，已回到当前机位。')
    } else Object.assign(s,pose)
  }
  markVersion(node,source,kind)
}

function chooseVersion(node,kind=node.kind) {
  const label=kind==='renovation' && node.kind==='sample' ? '暂用样板' : node.label
  if(node===version) {
    // 从“暂用样板”回到样板，保留场景与自定义灯光。
    return markVersion(node,label,kind)
  }
  const started=performance.now()
  install(node.create(),node.bytes,label,started,node,kind)
}
text('release','v'+__VERSION__)
for(const button of all('[data-version]')){
  const kind=button.dataset.version
  if(kind==='renovation' && versions.shortcut(kind).kind==='sample') button.title='装修方案暂用样板'
  button.onclick=()=>{
    const node=versions.shortcut(kind,lastVersion.get(kind))
    try {
      chooseVersion(node,kind)
    } catch {
      toast('无法打开“'+node.label+'”，请重试或选择其他版本。')
    }
  }
}
$('upload').onclick=()=>{interrupt();$('file').click()}
$('file').onchange=async e=>{
  const file=e.target.files[0]
  if(!file) return
  e.target.value=''
  try{
    const since=performance.now()
    if(file.size>MAX_MODEL_BYTES) throw Error('文件超过 16 MiB 上限。')
    const group=await loadModel(await file.arrayBuffer())
    dialog.close()
    install(group,file.size,'本地模型',since)
    toast('已在本机打开，文件未上传')
  } catch(err) { toast(err.message) }
}
function showError(message){
  show('loading',true)
  $('loading').replaceChildren(message)
  const retry=document.createElement('button')
  retry.textContent='重新加载'
  retry.onclick=()=>location.reload()
  $('loading').append(retry)
}
canvas.addEventListener('webglcontextlost',e=>{
  e.preventDefault()
  interrupt()
  showError('图形上下文中断。请重新加载。')
})
async function boot(){
  try{
    renderer=makeWorld(canvas)
  } catch {
    showError('此设备未能启用 WebGL 2。请在支持硬件加速的新版 Chrome、Edge 或 Safari 中打开。')
    return
  }
  try{
    if(__LOCAL__){
      const query=new URLSearchParams(location.search)
      if(query.has('sample02')) {
        chooseVersion(versions.shortcut('sample','sample-02'))
        if(query.has('lobby')) {
          select('inside',tour.views.findIndex(v=>v.roomId==='R13'))
          applyWalkMode('wide')
          fold(true)
        }
        return
      }
      const auto=__AUTO__ && query.has('auto')
      const direct=__STUDY__ && (auto || query.has('study')) &&
        versions.nodes.find(node=>node.id===(auto?'quiet-luxury-auto':'quiet-luxury'))
      if(direct) {
        try {
          chooseVersion(direct)
          select('inside',tour.views.findIndex(v=>v.id===(auto?1:5)))
          applyWalkMode('wide')
          fold(true)
          return
        } catch {
          toast('无法打开“'+direct.label+'”，已返回本机毛坯。')
        }
      }
      const res=await fetch('./shell.glb')
      if(!res.ok) throw Error('未能载入本地模型，请重新构建。')
      const data=await res.arrayBuffer()
      install(await loadModel(data),data.byteLength,'毛坯房 · 本地',0)
      localShell=true
    } else {
      chooseVersion(versions.shortcut('sample'))
    }
  } catch(err) { showError(err.message) }
}
boot()
