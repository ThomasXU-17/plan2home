import { prepareSurface, surfaceShader, surfaceVaryings } from './surfaces.js'

// 样板 01 灯位估算，单位米。平面 X 向右、Y 向上，Z 为离地高度。
// 单区按两列、两排给出四盏筒灯。前四项是区间边界，后六项依次是两列 X、两排 Y、灯高、灯槽边距。
// 着色器按下列分区顺序匹配洗墙灯和柜灯，编号从 0 开始。
export const zones = [
  [3.85, 8.8, 1.93, 8.4, 4.477, 8.173, 2.586, 7.763, 2.737, 0.315], // 0 客餐厅
  [3.85, 8.8, 0.1, 1.93, 4.322, 8.328, 0.583, 1.467, 2.737, 0.16], // 1 客餐厅窗前
  [0.1, 3.65, 1.5, 4.5, 0.624, 2.775, 2.034, 3.966, 2.737, 0.21], // 2 下侧次卧
  [9, 12.75, 0.1, 4.2, 9.525, 12.075, 1.243, 3.666, 2.737, 0.21], // 3 主卧
  [6.4, 8.8, 8.5, 11.45, 6.923, 8.277, 9.035, 10.913, 2.737, 0.21], // 4 书房
  [9, 11.8, 8.2, 11.45, 9.524, 11.276, 8.734, 10.913, 2.737, 0.21], // 5 上侧次卧
  [2.15, 3.75, 4.7, 6.2, 2.72656, 3.17344, 5.09318, 5.80982, 2.538, 0], // 6 玄关
  [3.7, 6.2, 8.5, 11.45, 4.60112, 5.29888, 9.34418, 10.70882, 2.514, 0], // 7 厨房
  [10.3, 12.6, 4.3, 6.2, 11.12848, 11.77052, 4.79592, 5.70408, 2.503, 0], // 8 主卫
  [10.05, 11.8, 6.4, 8.1, 10.68212, 11.16988, 6.84518, 7.65782, 2.498, 0], // 9 客卫
  [8.9, 9.95, 6.4, 8.1, 9.27976, 9.57124, 6.84518, 7.65782, 2.498, 0], // 10 洗漱区
  [9, 10.2, 4.2, 6.2, 9.4344, 9.7676, 4.72162, 5.67538, 2.523, 0], // 11 主卧过道
]

// 灯组、最小和最大 X、最小和最大 Y、灯带底标高。同柜层板从低到高排列。
export const strips = [
  [2, 3.25, 3.58, 5.008, 5.035, 0.807], // 0 玄关柜
  [2, 3.25, 3.58, 5.008, 5.035, 1.28], // 1 玄关柜
  [2, 3.25, 3.58, 5.008, 5.035, 1.723], // 2 玄关柜
  [2, 3.25, 3.58, 5.008, 5.035, 2.168], // 3 玄关柜
  [2, 3.25, 3.58, 5.008, 5.035, 2.497], // 4 玄关柜
  [2, 4.108, 4.125, 6.44, 8.32, 1.37], // 5 餐边柜
  [2, 4.108, 4.125, 6.44, 8.32, 1.89], // 6 餐边柜
  [2, 4.108, 4.125, 6.44, 8.32, 2.46], // 7 餐边柜
  [3, 3.974, 3.997, 8.695, 10.895, 1.598], // 8 厨房操作台
  [3, 8.943, 9.899, 6.513, 6.542, 1.134], // 9 洗漱区镜前灯
  [3, 12.458, 12.487, 4.361, 5.191, 1.134], // 10 主卫镜前灯
]

// 客厅洗墙灯中心 XYZ。
export const spots = [
  [8.54, 2.35, 2.538],
  [8.54, 2.93, 2.538],
]

export const presets = [
  { name:'白天关灯', period:1, power:[0,0,0] },
  { name:'白天开灯', period:1, power:[75,85,85] },
  { name:'傍晚', period:2, power:[45,100,80] },
  { name:'夜间全屋开灯', period:3, power:[100,100,100] },
]
export const circuits = [
  ['基础照明','客餐厅、卧室、厨卫筒灯'],
  ['氛围照明','吊顶灯槽、玄关柜、餐边柜'],
  ['重点照明','客厅洗墙、厨房台面、镜前灯'],
]

// 分开保留面板选择与实际输出。毛坯和平面视图只暂停输出，关掉单路时也记住上次亮度。
export function createSettings() {
  const power = presets[1].power.slice()
  const memory = power.slice()
  let period = 1, delivery = false, mode = 'orbit'
  const uniform = {value:new Float32Array(3)}
  function apply() {
    for (let i=0; i<power.length; i++) {
      uniform.value[i] = delivery && mode !== 'plan' ? power[i]/100 : 0
    }
  }
  function set(i, value) {
    power[i] = Math.max(0, Math.min(100, Math.round(value)))
    if (power[i]) memory[i] = power[i]
    apply()
  }
  return {
    power, uniform, set,
    get delivery() { return delivery },
    get mode() { return mode },
    get period() { return period },
    get preset() {
      return presets.findIndex(p => p.period===period && p.power.every((n,i) => power[i]===n))
    },
    toggle(i) { set(i, power[i] ? 0 : memory[i]) },
    scene(i) {
      period = presets[i].period
      presets[i].power.forEach((n,j) => set(j,n))
    },
    time(i) { if (delivery) period=i },
    view(finished,next) {
      delivery = finished
      mode = next
      apply()
    },
  }
}
export const lights = createSettings()

// 每个灯组共用一个强度。调光只更新 uniform，不增加逐灯阴影和绘制次数。
export const uniforms = {
  openLounge:{value:false},
  openStudy:{value:false}, bedroomSlider:{value:false}, fullBalcony:{value:false},
  courtWindow:{value:new Float32Array(4)},
  hallBounds:{value:new Float32Array([0,-1,0,-1])},
  hallLights:{value:new Float32Array(9)},
  roomPower:lights.uniform,
  roomEdges:{value:new Float32Array(zones.flatMap(z => z.slice(0,4)))},
  roomCenters:{value:new Float32Array(zones.flatMap(z => z.slice(4,8)))},
  roomHeights:{value:new Float32Array(zones.flatMap(z => z.slice(8)))},
  washer:{value:new Float32Array(spots.flat())},
  stripEdges:{value:new Float32Array(strips.flatMap(z => z.slice(1,5)))},
  stripHeight:{value:new Float32Array(strips.map(z => z[5]))},
}
export const varyings=`
varying vec3 roomPoint;
varying vec3 roomNormal;
varying float lampKind;
`
export const shader=`
uniform bool openLounge;
uniform bool openStudy, bedroomSlider, fullBalcony;
uniform vec4 courtWindow;
uniform vec4 hallBounds;
uniform vec3 hallLights[3];
uniform vec3 roomPower;
uniform vec4 roomEdges[12], roomCenters[12], stripEdges[11];
uniform vec2 roomHeights[12];
uniform vec3 washer[2];
uniform float stripHeight[11];

float betweenEdges(vec2 xy, vec4 b){
  vec4 d=vec4(xy.x-b.x,b.y-xy.x,xy.y-b.z,b.w-xy.y);
  return min(min(d.x,d.y),min(d.z,d.w));
}
// 向下的柔边光锥。法线控制受光面，距离控制亮度与光斑大小。
float downLamp(vec3 delta,vec3 n){
  float r2=dot(delta,delta)+0.0001;
  vec3 L=delta*inversesqrt(r2);
  return max(dot(L,n),0.0)*smoothstep(0.57,0.975,L.z)/(1.0+0.63*r2);
}
float wallLamp(vec3 p,vec3 n,vec3 source){
  vec3 delta=source-p;
  float r2=dot(delta,delta)+0.0001;
  vec3 L=delta*inversesqrt(r2);
  float cone=dot(L,normalize(vec3(-0.32,0.0,1.013)));
  return smoothstep(0.891,0.985,cone)*max(dot(n,L),0.0)*2.7/(0.48+r2);
}
float cabinetLamp(vec3 p,vec3 n,int i){
  vec4 edges=stripEdges[i];
  vec2 nearest=clamp(p.xy,edges.xz,edges.yw);
  vec3 d=vec3(nearest-p.xy,stripHeight[i]-p.z);
  // 厨房吊柜距台面约 0.73 米，需要比柜格更长的照射距离。
  float reach=i==8?1.18:0.79;
  if(d.z<0.0 || d.z>reach)return 0.0;
  float r2=dot(d,d)+0.0001;
  vec3 L=d*inversesqrt(r2);
  float angle=max(0.0,dot(L,n))*smoothstep(0.0,0.56,L.z);
  return angle*(1.0-smoothstep(0.66*reach,reach,sqrt(r2)))/(1.0+6.0*r2);
}
vec3 litSurface(vec3 p,vec3 normalIn,vec3 base,vec3 outdoor,float kind){
  vec3 n=normalize(normalIn);
  // 暗圈、关闭的灯芯和开启的暖白灯芯分别绘制。
  if(kind>3.5)return outdoor*0.065;
  if(kind>0.5){
    float w=kind<1.5?roomPower.x:(kind<2.5?roomPower.y:roomPower.z);
    vec3 tint=kind<1.5?vec3(1.0,0.90,0.74):vec3(1.0,0.78,0.51);
    return outdoor*0.19+tint*(w*1.55+0.015);
  }
  if(max(roomPower.x,max(roomPower.y,roomPower.z))<=0.0)return outdoor;
  if(p.z< -0.012 || p.z>2.801)return outdoor;
  // 门外共用基础照明开关，避免把户内过道的补光带投在公区地面上。
  if(betweenEdges(p.xy,hallBounds)>-0.002){
    float level=0.064;
    for(int i=0;i<3;i++){
      vec3 delta=hallLights[i]-p;
      level+=0.79*downLamp(delta,n);
      if(n.z< -0.8 && p.z>2.75)level+=0.29*exp(-5.0*length(delta.xy));
    }
    return outdoor+base*vec3(1.0,0.94,0.86)*level*roomPower.x;
  }
  vec3 energy=vec3(0.0);
  // 每个位置仅计算本区的四盏筒灯。门槛取相邻空间的过渡区。
  for(int i=0;i<12;i++){
    // 拆隔断后可保留两组灯槽，只有合并吊顶才跳过原临窗灯区。
    if(i==1 && roomEdges[0].z==roomEdges[1].z)continue;
    vec4 b=roomEdges[i];
    float edge=betweenEdges(p.xy,b);
    if(edge< -0.002)continue;
    vec4 lightsXY=roomCenters[i];
    vec2 hm=roomHeights[i];
    float h=hm.x-p.z;
    float beam=downLamp(vec3(lightsXY.xz-p.xy,h),n)
              +downLamp(vec3(lightsXY.xw-p.xy,h),n)
              +downLamp(vec3(lightsXY.yz-p.xy,h),n)
              +downLamp(vec3(lightsXY.yw-p.xy,h),n);
    float scale=clamp((b.y-b.x)*(b.w-b.z)*0.055,0.34,1.0);
    energy.x=0.129+0.052*max(n.z,0.0)+1.02*scale*beam;
    vec2 fromLamp=abs(p.xy-0.5*(lightsXY.xz+lightsXY.yw))-0.5*(lightsXY.yw-lightsXY.xz);
    if(n.z< -0.8 && abs(h)<0.03)
      energy.x+=0.46*exp(-14.0*length(fromLamp));
    // 以样板筒灯阵列推回圆角灯槽中心线。墙面上沿和内顶得到连续反射光。
    if(hm.y>0.0){
      vec2 q=fromLamp-vec2(0.105);
      float line=length(max(q,vec2(0.0)))+min(max(q.x,q.y),0.0)-0.14;
      float dz=2.751-p.z;
      float fill=exp(-max(0.0,dz)*2.3-abs(line)*1.75);
      float rim=exp(-19.0*abs(line)-9.0*abs(dz));
      float lip=smoothstep(2.539,2.615,p.z)*(1.0-smoothstep(2.674,2.749,p.z));
      energy.y=0.073+0.51*fill+1.2*rim+0.79*lip*exp(-3.6*abs(line));
    }
    if(i==0){
      energy.z=wallLamp(p,n,washer[0])+wallLamp(p,n,washer[1]);
      if(p.x<4.9 && p.y>6.2){
        for(int j=5;j<8;j++)if(p.z<=stripHeight[j]){
          energy.y+=1.32*cabinetLamp(p,n,j);break;
        }
      }
    }
    if(i==6 && p.x>3.228 && p.x<3.602 && p.y<5.5){
      for(int j=0;j<5;j++)if(p.z<=stripHeight[j]){
        energy.y+=1.25*cabinetLamp(p,n,j);break;
      }
    }
    if(i==7)energy.z=1.86*cabinetLamp(p,n,8);
    if(i==8)energy.z=1.53*cabinetLamp(p,n,10);
    if(i==10)energy.z=1.53*cabinetLamp(p,n,9);
    break;
  }
  // 门洞、入口转角和阳台之间的过渡光，外墙背面不受装修灯直射。
  if(energy.x==0.0 && p.z<2.55){
    if((p.x>3.396 && p.x<3.852 && p.y>1.298 && p.y<3.204)
      || (p.x>0.098 && p.x<1.952 && p.y>=4.50 && p.y<5.202)
      || (p.x>=3.748 && p.x<3.852 && p.y>4.996 && p.y<6.202)
      || (p.x>=8.798 && p.x<8.902 && p.y>6.998 && p.y<8.102))
      energy=vec3(0.18,0.105,0.0);
    if((p.x>2.15 && p.x<11.8 && p.y>1.46 && p.y<11.45) && p.z<0.03 && n.z>0.7)
      energy=max(energy,vec3(0.155,0.049,0.0));
  }
  energy*=roomPower;
  vec3 addLight=energy.x*vec3(1.0,0.882,0.722)
              +energy.y*vec3(1.0,0.685,0.398)
              +energy.z*vec3(1.0,0.814,0.61);
  // 高光柔压缩，仅作用于新增照明。关闭时保持日照图原值。
  vec3 roomLight=base*addLight;
  return outdoor + roomLight/(1.0+roomLight*0.58);
}
`

function inject(source, marker, replacement) {
  if (!source.includes(marker)) throw Error('请核对 Three.js 着色器片段 '+marker)
  return source.replace(marker, replacement)
}

// 玻璃仍走透明队列，不参与阴影和体素遮蔽。只有与当前反射面吻合的门扇采样镜像。
function installGlass(m,mirror,openLounge) {
  m.customProgramCacheKey=()=> 'delivery-glass-v1'
  m.onBeforeCompile=s=>{
    const common='varying vec3 glassPoint, glassNormal;\n'
    Object.assign(s.uniforms,mirror,{openLounge})
    s.vertexShader=common+inject(s.vertexShader,'#include <begin_vertex>',`
      #include <begin_vertex>
      glassPoint=position;
      glassNormal=normal;
    `)
    s.fragmentShader=common+`
      uniform bool openLounge;
      uniform mat4 mirrorMatrix;
      uniform vec4 mirrorPlane;
      uniform sampler2D roomMirror;
    `+inject(s.fragmentShader,'#include <opaque_fragment>',`
      float facing=abs(dot(normalize(glassNormal),normalize(cameraPosition-glassPoint)));
      float rim=pow(1.0-min(1.0,facing),3.0);
      diffuseColor.a=0.073+0.19*rim;
      if(!openLounge && glassPoint.x>3.4 && abs(glassPoint.z+1.94)<0.05) {
        diffuseColor.a=0.115+0.07*rim;
        outgoingLight*=vec3(0.61,0.79,0.62);
      }
      if(dot(glassNormal,mirrorPlane.xyz)>0.99 && abs(dot(mirrorPlane,vec4(glassPoint,1.0)))<0.003){
        vec4 q=mirrorMatrix*vec4(glassPoint,1.0);
        vec3 room=textureLod(roomMirror,q.xy/q.w*0.5+0.5,0.85).rgb;
        outgoingLight=mix(outgoingLight,room*vec3(0.84,0.98,1.0),0.84);
        diffuseColor.a+=0.065;
      }
      #include <opaque_fragment>
    `)
  }
}

// fixture 由样板几何提供，0 是受光面，1–3 是对应灯组，4 是暗圈。
// 保留原先的纹理、遮蔽和程序缓存标识，避免和毛坯或其他材质共用错误的着色器。
export function installLighting(obj, quality, grain, sun, mirror) {
  const layout = obj.parent?.userData.lighting ?? uniforms
  if (obj.name==='glass' && obj.userData.finish && (quality==='high'||quality==='medium'))return installGlass(obj.material,mirror,layout.openLounge)
  if (!obj.userData.finish || !obj.geometry.attributes.fixture || obj.name==='glass') return
  const m = obj.material
  const surfaceHook = m.onBeforeCompile
  const key = m.customProgramCacheKey()
  const pbr = quality==='medium' || quality==='high'
  if (quality) prepareSurface(obj)
  m.customProgramCacheKey = () => key+'|delivery-lighting-v1|'+(quality??'basic')
  m.onBeforeCompile = (s,r) => {
    surfaceHook.call(m,s,r)
    Object.assign(s.uniforms,layout)
    s.vertexShader = varyings+'attribute float fixture;\n'+inject(s.vertexShader,'#include <begin_vertex>',`
      #include <begin_vertex>
      roomPoint=vec3(position.x,-position.z,position.y);
      roomNormal=vec3(normal.x,-normal.z,normal.y);
      lampKind=fixture;
    `)
    if (quality) {
      s.vertexShader = surfaceVaryings+'attribute vec4 coat; attribute vec2 detail;\n'+
        inject(s.vertexShader,'#include <begin_vertex>',`
          #include <begin_vertex>
          finishCoat=coat;
          finishDetail=detail;
        `)
      s.fragmentShader = surfaceVaryings+inject(s.fragmentShader,'#include <color_fragment>',
        '#include <color_fragment>\n diffuseColor.rgb=finishCoat.rgb;')
    }
    if (pbr) {
      s.uniforms.finishGrain = {value:grain}
      s.uniforms.finishSun = sun
      Object.assign(s.uniforms,mirror)
      s.fragmentShader = varyings+shader+surfaceShader(quality,grain.image.width)+
        inject(s.fragmentShader,'#include <roughnessmap_fragment>',`
          #include <roughnessmap_fragment>
          roughnessFactor=finishCoat.a;
          diffuseColor.rgb=surfaceColor(roomPoint,roomNormal,finishCoat.rgb,floor(finishDetail.y*255.0+0.5));
        `)
      s.fragmentShader = inject(s.fragmentShader,'#include <metalnessmap_fragment>',`
        #include <metalnessmap_fragment>
        metalnessFactor=finishDetail.x;
      `)
      s.fragmentShader = inject(s.fragmentShader,'#include <opaque_fragment>',`
        outgoingLight=shadeRoom(roomPoint,normalize(roomNormal),diffuseColor.rgb,outgoingLight,reflectedLight.directDiffuse,
          lampKind,roughnessFactor,metalnessFactor);
        #include <opaque_fragment>
      `)
      return
    }
    if (quality==='low') {
      s.uniforms.finishGrain = {value:grain}
      s.fragmentShader = 'uniform sampler2D finishGrain;\n'+
        inject(s.fragmentShader,'#include <alphamap_fragment>',`
          #include <alphamap_fragment>
          vec2 surfaceUv=abs(roomNormal.z)>0.5?roomPoint.xy:
            vec2(abs(roomNormal.x)>0.5?roomPoint.y:roomPoint.x,roomPoint.z);
          float noiseValue=texture2D(finishGrain,surfaceUv*0.19).r;
          float contact=mix(0.76,1.0,smoothstep(0.0,0.35,roomPoint.z));
          diffuseColor.rgb*=(0.94+0.12*noiseValue)*mix(contact,1.0,abs(roomNormal.z));
        `)
    }
    s.fragmentShader = varyings+shader+inject(s.fragmentShader,'#include <opaque_fragment>',`
      outgoingLight=litSurface(roomPoint,roomNormal,diffuseColor.rgb,outgoingLight,lampKind);
      #include <opaque_fragment>
    `)
  }
}

export function setExterior(day, mode, sun, hemi, sky) {
  if (mode==='plan') return
  if (day.period===3) {
    sun.intensity = 0
    hemi.intensity = .24
    hemi.color.setHex(0x869ed1)
    sky.setHex(0x192641)
  } else if (day.period===2) {
    sun.intensity *= .58
    hemi.intensity *= .55
    sky.setHex(0xf0b094)
  }
}
