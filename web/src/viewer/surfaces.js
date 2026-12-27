import { fieldShader } from './surface-field.js'
import { extraRooms } from './extra-rooms.js'
import { Uint8BufferAttribute } from 'three'
import { roomShading } from './room-shading.js'

// 线性底色、粗糙度、金属度和纹理号合计 6 字节/顶点，不按材质拆绘制批次。
const patterns = ['none','wood','oak','silk','tile','band','vein']
export function setSurfaceAttributes(geometry, materials, indexAt) {
  const count = geometry.attributes.position.count
  const coat = new Uint8BufferAttribute(count*4,4,true)
  const detail = new Uint8BufferAttribute(count*2,2,true)
  for (let i=0;i<count;i++) {
    const {baseColor,roughness,metalness,pattern} = materials[indexAt(i)]
    coat.setXYZW(i,...baseColor,roughness)
    const code = patterns.indexOf(pattern)
    if (code<0) throw Error('无法识别表面纹理')
    detail.setXY(i,metalness,code/255)
  }
  geometry.setAttribute('coat',coat)
  geometry.setAttribute('detail',detail)
}

// 程序家装沿用原批次，按饰面类型赋值。本机模型由导出清单提供更细的分面属性。
const finishes = {
  wall:['silk',.70], cap:['vein',.22], floor:['tile',.09], terrace:['wood',.42],
  door:['oak',.12], sill:['oak',.46], wet:['band',.28], steel:['none',.21,.8],
  frame:['none',.31,.48], seal:['none',.38], railing:['none',.31,.5],
}
export function prepareSurface(obj) {
  if (obj.geometry.attributes.coat) return
  const [pattern,roughness,metalness=0] = finishes[obj.name] ?? ['none',.78]
  setSurfaceAttributes(obj.geometry,[{baseColor:obj.userData.finish,roughness,metalness,pattern}],()=>0)
}

export const surfaceVaryings = `
varying vec4 finishCoat;
varying vec2 finishDetail;
`

// 空间投影以米为单位，不依赖模型 UV。共用一张可平铺的单通道噪声，斜看时使用 mipmap。
const textureCode = `
uniform sampler2D finishGrain;
uniform vec2 finishSun;
float noiseAt(vec2 uv) {
  return texture2D(finishGrain,uv/float(GRAIN_SIZE)).r-0.5;
}
vec3 surfaceColor(vec3 p,vec3 n,vec3 base,float type) {
  vec3 a=abs(n);
  vec2 uv=a.z>0.65?p.xy:vec2(a.x>0.65?p.y:p.x,p.z);
  if(type<0.5)return base;
  if(type<2.5) {
    // 地板顺板长排布，柜门按立面竖纹。低频偏移打散连续的直线。
    vec2 board=type<1.5?uv:uv.yx;
    if(type<1.5)board.x+=floor(board.y/0.185)*1.348;
    float knot=noiseAt(board*vec2(2.4,6.0));
    board.y+=knot*0.006;
    float grain=0.116*noiseAt(board*vec2(1.6,97.0))+0.079*noiseAt(board*vec2(3.6,285.0));
    grain+=0.065*noiseAt(board*vec2(7.8,581.0));
    if(type<1.5)base=mix(base,vec3(0.52,0.438,0.372),0.52);
    return base*(1.0+grain+0.042*knot);
  }
  float cloud=noiseAt(uv*5.7);
  float mottling=noiseAt(uv*23.0);
  if(type<3.5) {
    float fibre=noiseAt(uv*95.0);
    fibre+=noiseAt(uv*vec2(173.0,365.0));
    return base*(1.0+0.096*cloud+0.067*mottling+0.043*fibre);
  }
  // 有方向的云纹与横纹石，不在几何砖缝上重复勾线。
  if(type>4.5 && type<5.5 && abs(n.z)<0.5) {
    vec2 bed=vec2(uv.x,uv.y+0.007*cloud);
    float strata=noiseAt(bed*vec2(4.4,68.0))+0.51*noiseAt(bed*vec2(8.7,123.0));
    #ifdef DETAIL_HIGH
      strata+=0.32*noiseAt(bed*vec2(12.2,245.0));
    #endif
    return base*(1.0+0.41*strata+0.11*cloud)*vec3(1.03,1.04,1.12);
  }
  if(type>4.5 && type<5.5 && n.z>0.9 && p.z>0.003 && p.z<0.005)
    return mix(base,vec3(0.495,0.436,0.372),0.81);
  vec2 stone=uv;
  float v=noiseAt(stone*5.4+0.46*cloud+0.24*mottling)+0.46*noiseAt(stone*10.3)+0.26*mottling+0.19*noiseAt(stone*69.0);
  #ifdef DETAIL_HIGH
    v+=0.085*noiseAt(stone*vec2(187.0,315.0));
  #endif
  v+=0.079*noiseAt(stone*87.0)+0.064*noiseAt(stone*182.0);
  float vein=1.0-smoothstep(0.0,0.044,abs(v-0.28));
  float strength=type<4.5?0.76:1.0;
  return base*(1.0+strength*(0.152*v-0.127*smoothstep(0.29,0.42,v)+0.093*vein));
}
`

// 将反射方向投影到窗洞、隔断及对侧柜面。粗糙度控制模糊范围和能量，移动时视差连续变化。
// 在未命中实时平面时，用局部环境近似代替额外绘制。
const reflectionCode = `
float edgeSoft(float x,float startAt,float stopAt,float blur) {
  return smoothstep(startAt-blur,startAt+blur,x)*(1.0-smoothstep(stopAt-blur,stopAt+blur,x));
}
float muntin(float x,float blur) {
  return 1.0-smoothstep(0.012,0.035+blur,abs(x));
}
vec3 roomReflection(vec3 p,vec3 r,float rough,float sun,float lamps) {
  bool kitchen=p.y>8.46 && p.x>3.68 && p.x<6.21;
  bool bedroom=p.x>8.95 && p.y<4.2;
  bool living=p.x>3.8 && p.x<8.85 && p.y<8.45;
  vec3 glow=vec3(0.24,0.196,0.148)*(sun+lamps);
  if(!(living || bedroom || kitchen))return glow;
  float signY=kitchen?1.0:-1.0;
  float back=kitchen?11.54:0.0;
  float t=(back-p.y)*signY/max(0.001,r.y*signY);
  vec3 q=p+r*t;
  float spread=0.024+rough*rough;
  float b=clamp(t*spread,0.019,0.42);
  if(bedroom && rough>0.35)b=clamp(0.55*t,0.3,0.86);
  vec4 opening=kitchen?vec4(4.29,5.76,1.0,2.37):
      (bedroom?vec4(9.03,12.57,0.485,2.39):vec4(4.49,8.76,0.07,2.37));
  float windowLight=edgeSoft(q.x,opening.x,opening.y,b)*edgeSoft(q.z,opening.z,opening.w,b);
  float bar=kitchen?muntin(q.x-5.025,b):
    (bedroom?muntin(abs(q.x-10.8)-0.882,b):
      max(muntin(abs(q.x-6.625)-1.385,b),muntin(q.x-6.625,b)));
  if(kitchen) {
    float tx=(r.x<0.0?p.x-4.21:5.65-p.x)/max(abs(r.x),0.001);
    vec3 panel=p+r*tx;
    float side=edgeSoft(panel.y,8.54,10.94,0.09)*edgeSoft(panel.z,0.09,2.49,0.06);
    float floorLight=(1.0-smoothstep(-0.105,0.092,panel.z))*abs(r.x)*0.65;
    float work=edgeSoft(panel.z,0.82,0.92,0.06);
    float splash=edgeSoft(panel.z,0.89,1.61,0.07);
    vec3 opposite=vec3(0.255,0.145,0.094)+vec3(1.75,1.63,1.48)*work;
    if(r.x<0.0)opposite+=vec3(1.35,1.22,1.11)*splash;
    glow=mix(glow,opposite*(0.52*sun+lamps),side);
    glow+=floorLight*vec3(1.47,1.25,1.09)*(0.65*sun+lamps);
    float tLight=(2.515-p.z)/max(r.z,0.001);
    vec2 at=abs(p.xy+r.xy*tLight-vec2(4.95,10.026))-vec2(0.349,0.682);
    glow+=vec3(1.58,1.39,1.26)*roomPower.x*(1.0-smoothstep(0.01,0.069,length(at)));
  }
  float yRail=kitchen?11.89:0.16;
  vec3 rail=p+r*((yRail-p.y)*signY/max(0.001,r.y*signY));
  float top=bedroom?1.056:1.108;
  float vertical=abs(fract((rail.x-opening.x)/0.123)-0.5)*0.123;
  float pickets=(1.0-smoothstep(0.0,0.015+min(b,0.045),vertical))*edgeSoft(rail.z,opening.z,top,b);
  bar=max(bar,0.51*pickets+0.44*muntin(rail.z-top,b));
  if(bedroom)bar*=1.0-smoothstep(0.16,0.45,rough);
  if(!openLounge && living && p.y>1.92 && r.y<0.0) {
    vec3 door=p+r*((p.y-1.92)/max(-r.y,0.001));
    float frame=min(abs(door.x-5.57),abs(door.x-6.65));
    bar=max(bar,0.57*muntin(frame,0.048)*edgeSoft(door.z,0.01,2.54,0.06));
  }
  vec3 skyLight=vec3(0.87,1.01,1.14)*sun*(1.0-0.86*min(bar,1.0));
  if(kitchen) {
    // 镜面烤漆上叠合窗光与对侧柜面的宽高光，消除透亮的窗形印记。
    return glow+windowLight*(skyLight*1.11);
  }
  return mix(glow,skyLight,windowLight);
}
`

const roomCode = `
uniform mat4 mirrorMatrix;
uniform vec4 mirrorPlane;
uniform sampler2D roomMirror;

// 镜面相机输出线性色。粗糙度控制采样层级，镜门保留清晰细节，木作和石面随距离变模糊。
vec4 mirrorAt(vec3 p,vec3 n,float rough) {
  if(dot(n,mirrorPlane.xyz)<0.975 || abs(dot(mirrorPlane,vec4(p,1.0)))>0.008)return vec4(0.0);
  vec4 q=mirrorMatrix*vec4(p,1.0);
  if(q.w<0.001)return vec4(0.0);
  vec2 uv=0.5+0.5*q.xy/q.w;
  float edge=0.5-max(abs(uv.x-0.5),abs(uv.y-0.5));
  float blur=rough<0.045?0.0:clamp(0.79+rough*11.0+0.47*log2(1.0+q.w),0.0,5.3);
  if(n.y>0.99 && p.y<0.024)blur+=0.68;
  return vec4(textureLod(roomMirror,uv,blur).rgb,smoothstep(0.0,0.006,edge));
}

// 以房间开口和表面朝向估计漫反射间接光。只调节室内环境项，日照阴影仍由实时太阳计算。
vec3 bounceWeight(vec3 p,vec3 n,float rough,float metal) {
  float top=smoothstep(1.22,2.58,p.z);
  float under=max(-n.z,0.0);
  float side=1.0-abs(n.z);
  float foot=smoothstep(0.0,0.44,p.z);
  vec3 tint=vec3(1.0,0.966,0.988);
  if(p.y>8.47 && p.x>3.695 && p.x<6.206 && p.y<11.46) {
    float edge=min(p.x-4.024,5.632-p.x);
    float ceiling=0.315+0.165*smoothstep(0.0,0.91,edge);
    if(p.z>2.5 && under>0.8)return tint*ceiling;
    if(p.z<0.079) {
      float kick=min(min(p.x-4.236,5.664-p.x),10.925-p.y);
      return vec3(0.88,0.875,0.91)*mix(0.05,1.0,smoothstep(-0.05,0.03,kick));
    }
    if(metal>0.35)return tint*0.92;
    if(p.z<0.87 && p.z>0.091 && p.x<4.258 && p.y<10.87 && n.z<0.1)return tint*0.38;
    if(rough<0.155 && side>0.6) {
      float shade=0.73+0.56*smoothstep(0.85,1.78,p.z);
      shade+=0.43*smoothstep(8.68,10.38,p.y)*smoothstep(0.91,1.97,p.z);
      shade*=0.65+0.35*smoothstep(8.74,9.68,p.y);
      shade*=1.0-0.17*smoothstep(9.97,10.29,p.y);
      shade*=1.0-0.31*smoothstep(10.45,10.98,p.y)*top;
      // 门板倒角处保留细暗缝，沿板边平滑过渡。
      float pitch=p.x>5.61?0.582:(p.z>1.58?0.4592:0.5614);
      float startAt=p.x>5.61?8.524:(p.z>1.58?8.634:8.625);
      float seam=abs(fract((p.y-startAt)/pitch+0.5)-0.5)*pitch;
      if(abs(n.y)>0.9)seam=abs(fract((p.x-4.281)/0.44633+0.5)-0.5)*0.44633;
      if(p.x<5.61 || p.y<10.27)shade*=0.29+0.71*smoothstep(0.002,0.006,seam);
      shade*=1.0-0.38*smoothstep(2.23,2.55,p.z);
      if(p.x<5.61)shade*=1.0-0.32*smoothstep(0.69,0.86,p.z)*(1.0-smoothstep(0.86,1.0,p.z));
      return vec3(1.28,1.086,0.94)*shade;
    }
    if(p.z>0.86 && side>0.8){
      float back=smoothstep(10.81,11.44,p.y);
      float dim=0.94-0.42*smoothstep(1.1,1.62,p.z)-0.18*top;
      dim+=0.24*back*(1.0-smoothstep(1.7,2.31,p.z));
      dim*=0.52+0.48*smoothstep(8.82,10.22,p.y);
      if(p.x>5.52 && rough<0.25)dim*=0.43+0.50*smoothstep(1.15,1.8,p.z);
      return tint*mix(0.81,0.89,back)*max(dim,0.29);
    }
    return tint*(metal>0.1?0.81:0.82);
  }
  if(p.y<8.44 && p.y>0.06 && p.x>3.38 && p.x<12.66 &&
     (p.x>3.79 || (p.y>1.3 && p.y<3.2)) && (p.x<8.86 || p.y<4.21)) {
    bool master=p.x>8.94;
    float opening=1.0-smoothstep(0.0,master?2.1:2.66,p.y);
    if(p.z>2.45 && under>0.8) {
      float recess=smoothstep(2.54,2.76,p.z);
      return vec3(1.0,0.976,1.02)*mix(0.65,master?0.556:0.66,recess)*(1.0-0.28*opening);
    }
    if(side>0.5) {
      float edge=master?min(p.x-9.0,12.6-p.x):min(p.x-3.85,8.80-p.x);
      float loss=0.094+0.21*top+0.107*(1.0-foot);
      loss+=opening*(master?0.144:0.282);
      if(abs(n.y)>0.75)loss+=0.16*(1.0-smoothstep(0.0,0.54,edge));
      if(!master && rough>0.28 && rough<0.56) {
        loss+=0.26*smoothstep(5.9,6.46,p.y);
        if(rough<0.39)loss-=0.16*(1.0-smoothstep(0.14,0.19,p.z));
        else if(n.x< -0.7)loss-=0.09;
      }
      if(!master && rough>0.56 && n.x< -0.7)loss+=0.162;
      if(!master && rough>0.56 && n.x>0.7)loss-=0.11;
      if(master && rough>0.57)loss-=0.037*(1.0-smoothstep(1.4,1.92,p.z));
      return tint*max(0.34,1.0-loss);
    }
    if(master)return tint*vec3(1.02,1.0,1.036)*(1.0-0.19*opening);
    return vec3(1.19,1.17,1.24)*(1.0-0.56*opening);
  }
  return vec3(1.0);
}

vec3 shadeRoom(vec3 p,vec3 n,vec3 base,vec3 outdoor,vec3 direct,float kind,float rough,float metal) {
  if(kind>0.5 || finishSun.y<0.5)return litSurface(p,n,base,outdoor,kind);
  float sun=finishSun.x;
  float lamps=dot(roomPower,vec3(0.46,0.27,0.11));
  vec3 v=normalize(vec3(cameraPosition.x,-cameraPosition.z,cameraPosition.y)-p);
  float occlusion=roomOcclusion(p,n);
  #ifdef DETAIL_HIGH
    float closeShade=ambientField(p,n);
    float trim=p2hArea(p.xy,vec4(10.145,4.37,10.337,5.31),0.14);
    float weight=0.73-0.29*abs(n.z)-0.32*trim;
    occlusion=mix(occlusion,1.0,0.42)*mix(1.0,closeShade,weight);
  #endif
  float windowLight=sun*roomDaylight(p,n);
  // 室内曝光下压低直射峰值，保留移动的窗框投影。
  outdoor-=0.67*direct;
  vec3 wallBounce=vec3(1.0,0.824,0.65)*lamps;
  vec3 indirect=base*(0.36*wallBounce+vec3(0.69,0.68,0.66)*windowLight);
  vec3 interior=litSurface(p,n,base,vec3(0.0),kind);
  vec3 light=outdoor*vec3(1.09,0.985,0.865)+(indirect+0.84*interior)*(1.0-0.76*metal);
  vec3 specular=vec3(0.0);
  if(rough<0.56 || metal>0.12) {
    float cosine=clamp(dot(v,n),0.0,1.0);
    vec3 f0=mix(vec3(0.044),base,metal);
    vec3 fresnel=f0+(1.0-f0)*pow(1.0-cosine,5.0);
    vec3 r=reflect(-v,n);
    vec3 reflected=roomReflection(p,r,rough,sun,lamps);
    // 拉丝金属的顶面及侧面分别映出顶灯、窗带和地面，低亮度暗框保持深色。
    if(metal>0.48 && metal<0.94) {
      float horizon=smoothstep(-0.5,0.25,r.z);
      float glint=pow(abs(dot(r,normalize(vec3(0.49,-0.72,0.43)))),9.0);
      vec3 strip=mix(vec3(0.18,0.138,0.095),vec3(0.74,0.72,0.69),horizon);
      strip+=vec3(0.91,0.93,1.0)*glint;
      reflected=mix(reflected,strip*(0.85*sun+0.79*lamps),0.76);
    }
    vec4 mirror=mirrorAt(vec3(p.x,p.z,-p.y),vec3(n.x,n.z,-n.y),rough);
    if(mirror.a>0.0) {
      if(metal>0.95 && rough<0.04)return mix(light,mirror.rgb*vec3(0.958,0.952,0.932),mirror.a);
      // 低角度反射被墙、柜体和栏杆遮住，保留少量宽泛环境光。
      vec3 reflectedScene=mirror.rgb*(1.1+0.82*smoothstep(0.42,0.65,mirror.b));
      reflected=mix(reflected,reflectedScene,mirror.a*0.90);
      light*=1.0-0.74*mirror.a*fresnel;
    }
    specular=reflected*fresnel*(1.0-smoothstep(0.09,0.59,rough));
  }
  vec3 bounce=bounceWeight(p,n,rough,metal);
  bounce*=extraBounce(p,n,rough,metal,sun,roomPower);
  if(metal>0.31 && base.r<0.11)bounce*=vec3(0.53,0.49,0.45);
  // 立面转角和柜体内缩处减少漏光。
  if(p.x>3.69 && p.x<6.21 && p.y>8.5 && p.y<11.46 && p.z<2.54) {
    float edge=min(p.x-3.71,6.19-p.x);
    float recess=1.0-smoothstep(0.07,0.34,edge);
    float above=smoothstep(0.82,0.89,p.z)*(1.0-smoothstep(1.53,1.61,p.z));
    bounce*=1.0-0.34*recess*(1.0-above);
    if(n.x< -0.8 && p.x>5.59 && p.x<5.66 && rough<0.16) {
      bounce*=1.0-0.41*smoothstep(10.06,10.27,p.y);
    }
    if(p.x<4.32 && p.z<0.84 && p.z>0.07 && p.y<10.87 && rough<0.16) {
      float rim=smoothstep(0.675,0.835,p.z);
      bounce*=1.0-0.37*rim;
    }
  }
  if(p.x>8.77 && p.x<8.79 && p.y<3.97 && n.x< -0.7 && p.z<2.542) {
    float dy=abs(p.y-3.15);
    float dz=abs(fract((p.z-0.78)/0.65+0.5)-0.5)*0.65;
    bounce*=0.68+0.32*smoothstep(0.001,0.006,min(dy,dz));
  }
  if(p.x>3.84 && p.x<4.26 && p.y>6.415 && p.y<8.335 && p.z>0.86 && p.z<2.53) {
    // 餐边灯带照到竖肋上的局部暖光，随氛围灯亮度同步消退。
    float dy=p.y-7.38;
    float dz=min(abs(p.z-1.135),min(abs(p.z-1.645),abs(p.z-2.215)));
    float band=1.0-smoothstep(0.0,0.96,dy*dy*1.43+dz*dz*7.4);
    float inShelf=1.0-smoothstep(3.885,4.13,p.x);
    light+=base*roomPower.y*vec3(1.57,1.02,0.65)*band*inShelf;
  }
  if(p.z>2.54 && n.z< -0.7) {
    float edge=1.0-smoothstep(2.548,2.75,p.z);
    if(p.y<8.45 || p.x>6.33)light+=vec3(0.12,0.11,0.095)*roomPower.y*edge;
  }
  if(p.x>3.79 && p.x<8.81 && p.y<8.41 && n.z>0.9 && p.z<0.02) {
    float side=min(p.x-3.85,8.8-p.x);
    float dim=0.68+0.32*smoothstep(-0.28,1.23,side);
    if(!openLounge)dim*=0.79+0.23*smoothstep(1.87,4.28,p.y);
    light*=dim;
  }
  if(p.x>8.94 && p.y<4.2 && p.y>0.0 && (rough>0.38 || p.z>2.57)) {
    // 飘窗前沿与墙上沿接收窗台的漫反射，吊顶立边也会接到灯槽的暖光。
    float bay=1.0-smoothstep(0.71,1.07,p.y);
    float side=abs(n.y);
    float lip=smoothstep(2.551,2.635,p.z)*(1.0-smoothstep(2.702,2.781,p.z))*smoothstep(0.71,0.92,p.y);
    float slot=smoothstep(2.755,2.798,p.z)*max(-n.z,0.0);
    occlusion=mix(occlusion,1.0,0.76*max(bay*side,max(slot,lip)));
    light+=base*vec3(0.17,0.102,0.055)*roomPower.y*lip;
    float reach=min(min(p.y-0.71,4.2-p.y),min(p.x-9.0,12.6-p.x));
    light+=base*vec3(1.14,0.86,0.59)*roomPower.y*slot*(0.65+0.35*smoothstep(0.0,0.28,reach));
    bounce*=1.0-0.115*bay*(1.0-side)*abs(n.x);
    if(n.x< -0.96 && p.x>12.47)bounce*=vec3(0.89,0.915,0.95);
    if(n.z>0.9 && p.z<0.02)bounce*=0.976+0.049*(1.0-smoothstep(1.04,2.09,p.y));
    if(n.z< -0.96 && p.z>2.735)bounce*=vec3(0.89,0.89,0.93);
  }
  if(p.x>3.31 && p.x<8.9 && p.y<3.5 && p.y>0.0) {
    float recess=p2hArea(p.xy,vec4(3.36,1.30,3.78,3.18),0.34);
    float cove=openLounge?0.0:p2hArea(p.xy,vec4(3.85,0.16,8.77,2.2),0.68);
    bounce*=1.0-0.27*recess*(1.0-abs(n.z))-0.11*cove*max(-n.z,0.0);
    if(n.z>0.8 && p.z<0.02)bounce*=1.0+0.13*cove;
  }
  if(!openLounge && p.x>3.38 && p.x<8.84 && abs(p.y-1.94)<0.076 && p.z>0.01 && p.z<2.55) {
    float frame=1.0-smoothstep(0.057,0.076,abs(p.y-1.94));
    if(rough>0.17 && abs(n.y)>0.9)bounce*=mix(vec3(1.0),vec3(0.81,0.76,0.68),frame);
  }
  #ifdef DETAIL_HIGH
    // 恢复来自开敞面的二次漫反射，狭缝仍由距离场约束。
    float fill=0.043*(0.52*sun+0.75*lamps)*closeShade;
    if(n.z< -0.9 && p.z>2.45)fill*=0.65;
    if(n.z>0.9 && rough>0.39)fill*=1.25;
    float foyer=p2hArea(p.xy,vec4(2.15,4.7,3.75,5.17),0.18);
    float lounge=openLounge?0.0:p2hArea(p.xy,vec4(3.38,0.06,8.84,2.34),0.83);
    float dining=p2hArea(p.xy,vec4(3.8,6.37,7.69,8.45),0.14);
    fill*=1.0-max(max(foyer,dining),lounge*0.85);
    light+=base*vec3(1.0,0.944,0.826)*fill*(1.0-metal);
  #endif
  light*=bounce;
  // 局部遮蔽作用于反射，镜面窗光保留天空色。
  light=(light+specular*mix(bounce,vec3(1.0),0.61*smoothstep(0.05,0.48,bounce.r)))*occlusion;
  // 在显示变换前卷压亮部，保留台面、墙顶和灯槽之间的层次。
  vec3 highlight=max(light-0.49,vec3(0.0));
  return min(light,vec3(0.49))+highlight/(1.0+1.85*highlight);
}
`

export function surfaceShader(quality, size) {
  return (quality==='high' ? '#define DETAIL_HIGH\n' : '')+
    '#define GRAIN_SIZE '+size+'\n'+textureCode+roomShading+extraRooms+reflectionCode+(quality==='high'?fieldShader:'')+roomCode
}
