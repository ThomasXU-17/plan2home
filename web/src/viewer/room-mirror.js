import {
  Box3, Frustum, LinearMipmapLinearFilter, Matrix4, PerspectiveCamera, Plane,
  Vector3, Vector4, WebGLRenderTarget,
} from 'three'

// 反射面沿用样板的柜门、镜柜和铺装尺寸。坐标为 Three.js 世界坐标。
function panel(normal, constant, min, max) {
  return {plane:new Plane(new Vector3(...normal),constant), box:new Box3(new Vector3(...min),new Vector3(...max))}
}
const bath=panel([-1,0,0],12.444,[12.443,1.147,-5.209],[12.445,2.22,-4.343])
const wash=panel([0,0,-1],-6.556,[8.925,1.147,-6.557],[9.917,2.22,-6.555])
const tall=panel([-1,0,0],5.629,[5.628,.08,-10.27],[5.63,2.52,-8.524])
const upper=panel([1,0,0],-4.027,[4.026,1.605,-10.93],[4.028,2.518,-8.634])
const sill=panel([0,1,0],-.466,[9.009,.465,-.708],[12.731,.467,-.109])
const lowerDoor=panel([0,0,-1],-1.475,[.965,.066,-1.476],[2.047,2.11,-1.474])
const lowerBack=panel([0,0,1],1.425,[.94,.066,-1.426],[2.022,2.11,-1.424])
const studyDoor=panel([0,0,1],11.525,[6.49,.066,-11.526],[7.522,2.21,-11.524])
const studyBack=panel([0,0,-1],-11.575,[6.515,.066,-11.576],[7.547,2.21,-11.574])
const floor=panel([0,1,0],-.004,[.1,-.015,-11.45],[12.6,.015,-.1])

// 每帧至多增加一次场景绘制。仅当目标在视锥中并且站在正面时启用。
function pick(eye,quality,frustum) {
  const {x,z}=eye.position,y=-z
  function visible(item) {
    return item.plane.distanceToPoint(eye.position)>.06 && frustum.intersectsBox(item.box)
  }
  if(x>9.0 && y>4.16 && y<6.25 && visible(bath))return bath
  if(x>8.38 && x<10.3 && y<8.23 && y>6.55 && visible(wash))return wash
  if(quality!=='high')return null
  if(y>8.19 && y<11.46 && x>3.69 && x<6.21) {
    if(visible(tall))return tall
    if(visible(upper))return upper
  }
  if(x>8.94 && y<4.25 && visible(sill))return sill
  if(x<3.76 && y<4.6) {
    if(visible(lowerDoor))return lowerDoor
    if(visible(lowerBack))return lowerBack
  }
  if(y>8.38 && x>6.36 && x<8.9 && visible(studyDoor))return studyDoor
  if(y>11.61 && visible(studyBack))return studyBack
  return visible(floor) ? floor : null
}

export function roomMirror() {
  const eye=new PerspectiveCamera()
  const plane=new Plane(), clip=new Vector4(), corner=new Vector4()
  const forward=new Vector3(), frustum=new Frustum(), vp=new Matrix4()
  const uniforms={
    roomMirror:{value:null},
    mirrorPlane:{value:new Vector4(0,0,0,0)},
    mirrorMatrix:{value:new Matrix4()},
  }
  let target
  function reset() {
    uniforms.roomMirror.value=null
    uniforms.mirrorPlane.value.set(0,0,0,0)
  }
  function dispose() {
    reset()
    target?.dispose()
    target=null
  }
  function render(renderer,scene,camera,quality,coarse) {
    reset()
    camera.updateMatrixWorld()
    vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    frustum.setFromProjectionMatrix(vp)
    const item=pick(camera,quality,frustum)
    if(!item)return
    const {normal,constant}=item.plane
    eye.position.copy(camera.position).addScaledVector(normal,-2*item.plane.distanceToPoint(camera.position))
    eye.up.set(0,1,0).applyQuaternion(camera.quaternion).reflect(normal)
    camera.getWorldDirection(forward).reflect(normal)
    eye.lookAt(forward.add(eye.position))
    eye.updateMatrixWorld()
    eye.projectionMatrix.copy(camera.projectionMatrix)

    // 将反射面变成镜像相机的近裁剪面，排除镜后墙体、楼板和反射面自身。
    plane.copy(item.plane)
    plane.constant-=.012
    plane.applyMatrix4(eye.matrixWorldInverse)
    clip.set(...plane.normal.toArray(),plane.constant)
    corner.set(Math.sign(clip.x),Math.sign(clip.y),1,1).applyMatrix4(camera.projectionMatrixInverse)
    const denom=clip.dot(corner)
    if(denom<.00001)return
    clip.multiplyScalar(2/denom)
    const e=eye.projectionMatrix.elements
    e[2]=clip.x; e[6]=clip.y; e[10]=clip.z+1; e[14]=clip.w
    eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert()
    const budget=quality==='medium' ? (coarse?145000:320000) : (coarse?320000:920000)
    const h=Math.max(1,Math.floor(Math.sqrt(budget/camera.aspect)))
    const w=Math.max(1,Math.floor(h*camera.aspect))
    if (!target) target=new WebGLRenderTarget(w,h,{
      minFilter:LinearMipmapLinearFilter,generateMipmaps:true,
    })
    target.setSize(w,h)
    const previous=renderer.getRenderTarget()
    try {
      renderer.setRenderTarget(target)
      renderer.render(scene,eye)
    } finally {
      renderer.setRenderTarget(previous)
    }
    uniforms.mirrorMatrix.value.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse)
    uniforms.mirrorPlane.value.set(normal.x,normal.y,normal.z,constant)
    uniforms.roomMirror.value=target.texture
    return renderer.info.render
  }
  return {render,uniforms,reset,dispose}
}
