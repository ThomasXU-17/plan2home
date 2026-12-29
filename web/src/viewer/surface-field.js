import { Data3DTexture, LinearFilter, RedFormat } from 'three'

// 只在极致档加载样板时计算。将静态不透明三角面投到规则体素，记录到最近表面的
// 近似距离。遮蔽不含固定太阳或灯光颜色，漫游、时段和亮度变化均可复用。
export function surfaceField(model,coarse) {
  const size=coarse ? 224 : 320
  const depth=coarse ? 52 : 72
  const solids=model.children.filter(o=>o.userData.finish && o.name!=='glass')
  // 门外空间可延伸到原点西侧。沿用体素预算，采样范围与着色器同步。
  const left=Math.min(-.55,...model.userData.tour.walls.map(([x])=>x-.45))
  const span=13.85-left
  const field=distanceField(solids,size,depth,size/span,[left,-.5,-.16])
  field.userData.range=[left,span]
  return field
}

// 房间增量和整屋使用同一套采样，原点按 Blender 米制坐标给出。
export function distanceField(solids,size,depth,scale,[x,y,z]) {
  const slice=size*size
  const data=new Uint8Array(slice*depth).fill(255)
  const point=(v,i)=>[(v[i]-x)*scale,(-v[i+2]-y)*scale,(v[i+1]-z)*scale]
  // 对窄长三角形按实际扫描线长度取样，避免按外接长方体遍历空体素。
  function triangle(a,b,c) {
    const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2]
    const ex=c[0]-a[0],ey=c[1]-a[1],ez=c[2]-a[2]
    const rows=Math.max(1,Math.ceil(1.25*Math.max(
      Math.abs(dx),Math.abs(dy),Math.abs(dz),Math.abs(ex),Math.abs(ey),Math.abs(ez))))
    const base=1.25*Math.max(Math.abs(dx-ex),Math.abs(dy-ey),Math.abs(dz-ez))
    for(let row=0;row<=rows;row++) {
      const t=row/rows, count=Math.max(1,Math.ceil(t*base))
      const x=a[0]+dx*t,y=a[1]+dy*t,z=a[2]+dz*t
      const sx=(ex-dx)*t/count,sy=(ey-dy)*t/count,sz=(ez-dz)*t/count
      for(let j=0;j<=count;j++) {
        const u=Math.floor(x+j*sx),v=Math.floor(y+j*sy),w=Math.floor(z+j*sz)
        if(u>=0 && v>=0 && w>=0 && u<size && v<size && w<depth)data[u+size*v+slice*w]=0
      }
    }
  }
  for(const o of solids) {
    const g=o.geometry
    const p=g.attributes.position.array,idx=g.index?.array
    const count=idx?.length??g.attributes.position.count
    for(let i=0;i<count;i+=3) {
      triangle(point(p,3*(idx?idx[i]:i)),point(p,3*(idx?idx[i+1]:i+1)),point(p,3*(idx?idx[i+2]:i+2)))
    }
  }
  // 沿 X、Y、Z 正反两次传播曼哈顿距离，每格占 16 个灰阶。
  for(let i=slice+size+1;i<data.length;i++)
    data[i]=Math.min(data[i],16+Math.min(data[i-1],data[i-size],data[i-slice]))
  for(let i=data.length-slice-size-2;i>=0;i--)
    data[i]=Math.min(data[i],16+Math.min(data[i+1],data[i+size],data[i+slice]))
  const result=new Data3DTexture(data,size,size,depth)
  result.format=RedFormat
  result.minFilter=result.magFilter=LinearFilter
  result.needsUpdate=true
  return result
}

export const fieldShader=`
uniform highp sampler3D roomField;
uniform vec2 fieldRange;
float ambientField(vec3 p,vec3 n) {
  vec3 dims=vec3(textureSize(roomField,0));
  float cell=fieldRange.y/dims.x;
  vec3 origin=(p+vec3(-fieldRange.x,0.50,0.16))/cell;
  // 沿法线由近及远估计半球开放度。偏移半个体素防止平整面压暗自身。
  float ao=0.0;
  for(int i=0;i<4;i++) {
    float radius=1.9+float(i*i)*1.08;
    float dist=texture(roomField,(origin+radius*n)/dims).r*(255.0/16.0);
    ao+=clamp(1.0-(dist+0.62)/radius,0.0,1.0)*(0.21-0.028*float(i));
  }
  return max(0.48,1.0-ao);
}
`
