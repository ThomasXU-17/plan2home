import { Vector3, MathUtils } from 'three'
import { verticalFov } from './tour.js'

// 切换镜头只改变视野和走速，保留行走后的位置、眼高与朝向。
export function setWalkMode(s, view, mode = s.walkMode ?? 'natural') {
  s.walkMode = mode
  s.fov = mode === 'wide' ? view.fov : verticalFov(27)
  s.walkSpeed = mode === 'wide' ? 1.85 : 1.15
}

export function blocked(walls,x,z,r=.18) {
  for (const [l,t,right,b] of walls) {
    const dx = x - MathUtils.clamp(x,l,right), dz = z - MathUtils.clamp(z,t,b)
    if (dx*dx+dz*dz < r*r) return true
  }
  return false
}

export function move(s,dx,dz,walls) {
  const count = Math.ceil(Math.hypot(dx,dz)/.07)
  const p = s.pos
  for (let i=0;i<count;i++) {
    if (!blocked(walls,p.x+dx/count,p.z)) p.x+=dx/count
    if (!blocked(walls,p.x,p.z+dz/count)) p.z+=dz/count
  }
}

export function controls(canvas,stick,s,refresh,reset,leave) {
  const pointers = new Map(), keys = new Set()
  let joyX=0, joyZ=0, joy=null
  function zoom(factor) {
    if (s.mode==='inside') s.fov = MathUtils.clamp(s.fov/factor,30,82)
    else s.zoom = MathUtils.clamp(s.zoom*factor,.56,4)
    refresh()
  }
  function pan(dx,dy) {
    const k = s.scale/s.zoom/canvas.clientHeight
    s.pos.x-=k*(dx*Math.cos(s.yaw)+dy*Math.sin(s.yaw))
    s.pos.z-=k*(dy*Math.cos(s.yaw)-dx*Math.sin(s.yaw))
    const limit = s.size*.65
    for(const key of ['x','z']) s.pos[key]=MathUtils.clamp(s.pos[key],s.center[key]-limit,s.center[key]+limit)
  }
  canvas.oncontextmenu=e=>e.preventDefault()
  canvas.addEventListener('wheel',e=>{
    e.preventDefault()
    zoom(Math.exp(-MathUtils.clamp(e.deltaY*(e.deltaMode?16:1),-140,140)*.0016))
  },{passive:false})
  canvas.onpointerdown=e=>{
    if(!s.center) return
    canvas.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId,[e.clientX,e.clientY])
  }
  canvas.onpointermove=e=>{
    const prev=pointers.get(e.pointerId)
    if (!prev) return
    const dx=e.clientX-prev[0], dy=e.clientY-prev[1]
    const other=[...pointers.entries()].find(([id])=>id!==e.pointerId)?.[1]
    pointers.set(e.pointerId,[e.clientX,e.clientY])
    if(other) {
      const a=Math.hypot(prev[0]-other[0],prev[1]-other[1])
      const b=Math.hypot(e.clientX-other[0],e.clientY-other[1])
      if(a>8 && b>8) zoom(b/a)
      if (s.mode!=='inside') pan(dx/2,dy/2)
    } else if(s.mode==='inside') {
      s.yaw-=dx*.004
      s.pitch=MathUtils.clamp(s.pitch-dy*.004,-1.46,1.46)
    } else if(s.mode==='plan'||e.buttons!==1||e.shiftKey) {
      pan(dx,dy)
    } else {
      s.yaw-=dx*.006
      s.pitch=MathUtils.clamp(s.pitch+dy*.006,.18,1.569)
    }
    refresh()
  }
  canvas.onlostpointercapture=canvas.onpointercancel=canvas.onpointerup=e=>pointers.delete(e.pointerId)
  stick.onpointerdown=e=>{
    if(joy!==null) return
    joy=e.pointerId
    stick.setPointerCapture(joy)
    stick.onpointermove(e)
  }
  stick.onpointermove=e=>{
    if(joy!==e.pointerId) return
    const {x,y,width:w,height:h}=stick.getBoundingClientRect()
    const dx=e.clientX-x-w/2, dz=e.clientY-y-h/2
    const max=Math.max(32,Math.hypot(dx,dz))
    joyX=dx/max;joyZ=dz/max
    stick.firstElementChild.style.translate=joyX*32+'px '+joyZ*32+'px'
    refresh()
  }
  function releaseStick(){
    joy=null;joyX=joyZ=0;stick.firstElementChild.style.translate=''
    refresh()
  }
  stick.onlostpointercapture=releaseStick
  const accepted=['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight']
  window.addEventListener('keydown',e=>{
    if(!s.center || e.metaKey || e.ctrlKey || e.altKey || document.querySelector('dialog[open]')) return
    if(e.code==='KeyR') return reset()
    if(e.code==='Escape') return leave()
    if(s.mode!=='inside'||!accepted.includes(e.code)) return
    e.preventDefault();keys.add(e.code);refresh()
  })
  window.addEventListener('keyup',e=>keys.delete(e.code))
  function cancel() {
    keys.clear()
    pointers.clear()
    releaseStick()
  }
  window.addEventListener('blur',cancel)
  function tick(dt,walls){
    if(s.mode!=='inside'||(!keys.size&&!joyX&&!joyZ)) return false
    const active=(a,b)=>Number(keys.has(a)||keys.has(b))
    const x=active('KeyD','ArrowRight')-active('KeyA','ArrowLeft')+joyX
    const z=active('KeyS','ArrowDown')-active('KeyW','ArrowUp')+joyZ
    const v=new Vector3(x,0,z).clampLength(0,1).multiplyScalar(dt*s.walkSpeed)
    const c=Math.cos(s.yaw), sn=Math.sin(s.yaw)
    move(s,v.x*c+v.z*sn,v.z*c-v.x*sn,walls)
    return true
  }
  return {zoom,tick,cancel}
}
