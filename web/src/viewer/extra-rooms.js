// 样板 01 其余空间的漫反射修正。复用 roomShading 的米制接触距离和窗洞估计。
// 乘数施加在直接光与间接光的合成结果上，镜面、玻璃和灯芯另行处理。
export const extraRooms = `
float extraJoin(float u, float pitch) {
  float seam = abs(fract(u / pitch + 0.5) - 0.5) * pitch;
  return 0.43 + 0.57 * smoothstep(0.001, 0.006, seam);
}

// 书房与两间次卧，考虑窗高、下侧阳台的二次遮挡和衣柜贴地的暗部。
vec3 extraBedroom(vec3 p, vec3 n, vec4 edges, vec2 windowXZ, vec2 span,
                  float sun, float cove, bool lower) {
  float wall = 1.0 - abs(n.z);
  float dx = min(p.x - edges.x, edges.z - p.x);
  float dy = min(p.y - edges.y, edges.w - p.y);
  float side = lower ? -1.0 : 1.0;
  float windowY = lower ? edges.y : edges.w;
  float light = p2hSky(p, n, vec3(windowXZ.x,windowY,windowXZ.y), span, 2.15, side);
  float distanceY = abs(p.y - windowY);
  // 房门下方不画连续的墙脚阴影。
  float doorway = lower ? p2hArea(p.xy, vec4(0.95,1.43,3.19,1.60),0.15)
                        : p2hArea(p.xy, vec4(7.64,11.28,8.70,11.55),0.16);
  if (openStudy && !lower && edges.x < 8.90) doorway = max(doorway,1.0-smoothstep(8.5,8.9,p.y));
  if (bedroomSlider && edges.x > 8.90) doorway = p2hArea(p.xy, vec4(10.24,11.28,11.30,11.55),0.16);
  float corner = p2hCorner(n, dx, mix(dy,1.0,doorway), min(p.z,2.545-p.z));
  float above = smoothstep(1.90, 2.57, p.z);
  float tint = lower ? 0.79 : 0.94;
  tint += 0.29 * sun * light + (lower ? 0.176 : 0.052) * max(n.z, 0.0);
  tint -= wall * (0.18 * above + 0.14 * max(-side*n.y,0.0) * p2hContact(distanceY,0.42));
  vec3 result = vec3(tint) + vec3(0.0,0.018,0.105) * sun * light;
  if (!lower) {
    float jamb = p2hContact(distanceY,1.52) * abs(n.x);
    result *= 1.0 - 0.20 * jamb;
    float trim = openStudy ? 0.0 : p2hArea(p.xy,vec4(8.49,8.49,8.55,9.39),0.035);
    result += vec3(0.19,0.31,0.47)*wall*trim;
  }
  if (p.z > 2.45 && n.z < -0.7) {
    float ledge = smoothstep(2.544, 2.748, p.z);
    float weight = (lower ? 0.485 : 0.562) + 0.033 * ledge + cove * 0.034;
    result = vec3(1.04,1.0,1.05) * weight * (1.0 - 0.19 * p2hContact(distanceY,0.76));
    result = mix(result, vec3(1.0), smoothstep(2.76,2.797,p.z));
  }
  if (lower && p.y > 4.24 && p.x < 2.16) {
    float closet = p2hArea(p.xy, vec4(0.12,4.56,1.934,5.18), 0.22);
    float front = closet * smoothstep(4.47,4.56,p.y) * max(-n.y,0.0);
    result += front * vec3(0.16,0.19,0.22) * smoothstep(0.0,0.85,p.z);
    result *= 1.0 - 0.27 * closet * p2hContact(p.z,0.20);
    result *= mix(1.0, extraJoin(p.x-0.12,0.4535), front * (1.0-smoothstep(2.23,2.27,p.z)));
  }
  return result * (1.0 - 0.76 * corner);
}

vec3 extraFoyer(vec3 p, vec3 n, vec3 power) {
  float dx = min(p.x - 2.15, mix(3.75,5.0,smoothstep(4.96,5.12,p.y)) - p.x);
  float dy = min(p.y - 4.70, 6.20 - p.y);
  float ao = p2hCorner(n, dx, dy, min(p.z,2.55-p.z));
  float front = p2hArea(p.xy, vec4(2.17,4.71,3.624,5.068), 0.19);
  vec3 result = vec3(1.06, 1.09, 1.14);
  result *= 1.0 - 0.39 * front * p2hContact(p.z,0.24);
  result *= 1.0 - 0.38 * max(-n.z,0.0) * smoothstep(2.17,2.52,p.z);
  result *= 1.0 - 0.22 * smoothstep(1.69,2.55,p.z) * (1.0-abs(n.z));
  // 顶部筒灯在玄关柜门形成向下衰减的宽光斑，贴地一段由地板补光。
  float lift = clamp(p.z / 2.54,0.0,1.0);
  float gradient = 0.57 + 1.49 * lift * lift;
  float lit = clamp(power.x + 0.24, 0.0, 1.0);
  float panel = front * (1.0 - abs(n.z)) * (1.0-smoothstep(3.213,3.239,p.x));
  result *= 1.0 + panel * (gradient-1.0) * lit;
  float slats = p2hArea(p.xy, vec4(2.15,5.08,2.174,6.18),0.036);
  result *= mix(1.0,0.62 + 0.93 * lift,slats * lit);
  result *= 1.0 + 0.14 * max(-n.y,0.0) * smoothstep(6.04,6.20,p.y);
  if (p.x < 3.24 && p.y < 5.09) {
    float groove = p2hContact(p.x-2.6995,0.008) * abs(n.y);
    result *= 1.0 - 0.59 * groove;
  }
  // 玄关开放格背板比门板内缩约 31 cm。仅给柜口以内的侧板和背板收暗。
  if (p.x > 3.20 && p.y < 5.14) {
    float niche = smoothstep(3.20,3.24,p.x) * (1.0-smoothstep(5.04,5.14,p.y));
    float depth = 1.0 - smoothstep(4.74,5.08,p.y);
    float shelf = min(abs(p.z-0.829),min(abs(p.z-1.302),abs(p.z-1.745)));
    shelf = min(shelf,min(abs(p.z-2.19),abs(p.z-2.519)));
    float distanceX = min(abs(p.x-3.229),abs(p.x-3.599));
    float shadow = mix(p2hContact(shelf,0.20),p2hContact(distanceX,0.11),abs(n.z));
    vec3 inner = mix(vec3(0.71,0.58,0.43),vec3(0.41,0.28,0.16),depth);
    inner += vec3(0.08,0.06,0.03) * power.y;
    float highLight = smoothstep(0.89,1.95,p.z)*(1.0-smoothstep(2.03,2.23,p.z));
    float shelfLight = 0.61 + 0.92 * highLight;
    float border = smoothstep(3.62,3.745,p.x);
    float lowDoor = (1.0-smoothstep(0.78,0.82,p.z))*smoothstep(4.998,5.05,p.y);
    inner *= (1.0-0.32 * shadow)*mix(1.0,shelfLight,lit * (1.0-border));
    inner *= 1.0 - 0.34 * border;
    inner = mix(inner,vec3(0.87,0.81,0.79),lowDoor);
    result *= mix(vec3(1.0), inner, niche * (1.0 - 0.66*max(n.z,0.0)));
  }
  return result * (1.0 - 0.72 * ao);
}

// 北向天井只引入较弱的漫射天光，取消主卫原东窗的补光。
vec3 extraBath(vec3 p, vec3 n, float sun, float lamp, bool master, bool vanity, vec4 bounds) {
  float dx = min(p.x-bounds.x,bounds.z-p.x);
  float dy = min(p.y-bounds.y,bounds.w-p.y);
  float ao = p2hCorner(n,dx,dy,min(p.z+0.006,2.51-p.z));
  bool court = courtWindow.z > 0.0;
  vec2 height = court ? courtWindow.yw : vec2(1.90,0.50);
  float sky = master && court
    ? 0.28*p2hSky(p,n,vec3(courtWindow.x,bounds.w,height.x),courtWindow.zw,1.05,1.0)
    : p2hSky(p.yxz,n.yxz,vec3(master ? 5.775 : 7.125,bounds.z,height.x),vec2(0.425,height.y),1.62,1.0);
  sky *= sun * (vanity ? 0.13 : 1.0);
  float tile = smoothstep(0.75,1.08,p.z) * (1.0-abs(n.z));
  vec3 light = vec3(1.0,1.0,1.034) + tile * vec3(0.01,0.03,0.08);
  light += (master ? vec3(0.36,0.51,0.77) : vec3(0.23,0.36,0.57)) * sky;
  light *= 1.0 - 0.36 * smoothstep(2.21,2.54,p.z);
  if (!vanity) {
    float windowWall = master && court ? smoothstep(bounds.w-0.22,bounds.w,p.y) * max(-n.y,0.0)
                                       : smoothstep(bounds.z-0.22,bounds.z,p.x) * max(-n.x,0.0);
    light *= 1.0 - (master ? 0.15 : 0.12)*windowWall;
    light *= 1.0 - 0.19*max(n.z,0.0)*(1.0-smoothstep(0.10,0.36,p.z));
    if (master) light += vec3(0.07,0.10,0.13)*max(-n.y,0.0);
  }
  if (master || vanity) {
    vec2 q = master ? vec2(p.y-4.776,12.60-p.x) : vec2(p.x-9.421,p.y-6.40);
    float basin = p2hArea(q,vec4(-0.44,0.0,0.44,0.51),0.16);
    float side = 1.0 - abs(n.z);
    float under = 1.0 - smoothstep(0.07,0.25,p.z);
    ao += basin * (0.45 * under + 0.16 * side * p2hContact(p.z-0.785,0.13));
    float led = lamp * p2hContact(p.z-0.953,0.31);
    light += basin * led * vec3(0.19,0.27,0.39);
    if (master) light *= mix(vec3(1.0),vec3(1.17,0.99,0.78),basin * side * (1.0-smoothstep(0.74,0.80,p.z)));
  }
  if (!vanity && p.z < 0.30) {
    vec2 axis = (p.xy - (master ? vec2(10.984,5.88) : vec2(10.645,6.725))) / vec2(0.16,0.268);
    ao += 0.47 * (1.0-smoothstep(0.94,2.35,dot(axis,axis))) * p2hContact(p.z,0.28);
  }
  return light * max(0.34,1.0-ao);
}

vec3 extraBounce(vec3 p, vec3 n, float rough, float metal, float sun, vec3 power) {
  if (p.z < -0.02 || p.z > 2.801 || metal > 0.70) return vec3(1.0);
  vec3 light = vec3(1.0);
  float weight = 0.0;
  if (p.y > 11.55 || (p.x < 3.55 && p.y > 10.54)) {
    // 开敞上阳台。天空在栏杆与窗台间形成偏冷的漫反射。
    weight = max(p2hArea(p.xy,vec4(3.50,11.65,11.90,13.30),0.10),
                 p2hArea(p.xy,vec4(1.35,10.6,3.5,12.7),0.05));
    float openSky = smoothstep(11.60,13.28,p.y);
    light = vec3(0.86,0.96,1.09) + vec3(0.10,0.14,0.21)*sun*openSky;
    light += vec3(0.19,0.21,0.20)*sun*max(n.z,0.0);
    light += vec3(0.05,0.10,0.17)*sun*max(-n.z,0.0);
    light *= 1.0-0.12*(1.0-abs(n.z))*p2hContact(p.z,0.46);
    light *= 1.0-0.26*p2hContact(p.y-11.65,0.25)*abs(n.z);
  } else if (p.y > 8.15 && p.x > 6.33 && (p.y > 8.45 || p.x > 8.90)) {
    bool study = p.x < 8.90;
    vec4 room = study ? vec4(6.40,8.50,8.80,11.45) : vec4(9.0,8.20,11.80,11.45);
    weight = p2hArea(p.xy,room,0.05);
    vec2 height = study || bedroomSlider ? vec2(1.15,1.15) : vec2(1.65,0.75);
    if (weight > 0.0) light = extraBedroom(p,n,room,vec2(study ? 7.55 : 10.15,height.x),
                                          vec2(1.15,height.y),sun,power.y,false);
  } else if (p.x < 3.71 && p.y > 1.45 && p.y < 5.26 && (p.y < 4.56 || p.x < 2.04)) {
    vec4 room = vec4(0.10,1.5,3.30,4.50);
    weight = max(p2hArea(p.xy,room,0.05),p2hArea(p.xy,vec4(0.1,4.50,1.95,5.2),0.05));
    weight = max(weight,p2hArea(p.xy,vec4(3.30,3.30,3.65,4.5),0.05));
    light = extraBedroom(p,n,room,vec2(2.05,1.10),vec2(1.2,1.1),sun,power.y,true);
  } else if (p.y < 1.45 && p.x < 3.80) {
    weight = max(p2hArea(p.xy,vec4(0.1,0.1,3.30,1.40),0.05),p2hArea(p.xy,vec4(3.30,0.1,3.75,1.2),0.05));
    vec2 height = fullBalcony ? vec2(1.25,1.15) : vec2(1.80,0.60);
    float sky = p2hSky(p,n,vec3(1.85,0.1,height.x),vec2(1.35,height.y),1.2,-1.0);
    float perimeter = min(min(p.x-0.1,3.75-p.x),min(p.y-0.1,1.40-p.y));
    light = vec3(0.55,0.58,0.56) + vec3(0.34,0.34,0.38) * sun * sky;
    float soffit = smoothstep(1.88,2.72,p.z);
    float back = abs(n.y) * smoothstep(0.35,0.9,p.z);
    float lateral = abs(n.x) * (0.12 + 0.52 * soffit);
    light *= 1.0 - 0.36*back - lateral - 0.40 * max(-n.z,0.0) - 0.21 * p2hContact(perimeter,0.29)*abs(n.z);
  } else if (p.x < 3.82 && p.y > 4.63 && p.y < 6.27) {
    weight = p2hArea(p.xy,vec4(2.15,4.7,3.75,6.20),0.07);
    light = extraFoyer(p,n,power);
  } else if (p.x > 2.30 && p.x < 3.40 && p.y > 6.27 && p.y < 6.40) {
    weight = p2hArea(p.xy,vec4(2.34,6.28,3.35,6.36),0.02);
    light = vec3(1.77,1.55,1.38);
  } else if (p.x > 8.85 && p.y > 4.20 && p.y < 8.15) {
    if (p.y < 6.30 && p.x < 10.25) {
      // 主卧过道向卧室和客厅两侧敞开。
      weight = p2hArea(p.xy,vec4(9.0,4.2,10.20,6.20),0.05) * smoothstep(4.20,4.32,p.y);
      float dim = 0.95 + 0.07 * power.x - 0.19 * smoothstep(1.62,2.52,p.z) - 0.16 * p2hContact(p.z,0.28)*(1.0-abs(n.z));
      light = mix(vec3(0.85,0.82,0.84),vec3(1.07,1.1,1.19),1.0-smoothstep(0.47,0.6,rough))*dim;
    } else {
      bool master = p.y < 6.30, vanity = p.x < 10.0;
      vec4 bounds = master ? vec4(10.30,4.30,12.60,6.20) :
                            (vanity ? vec4(8.90,6.40,9.95,8.10) : vec4(10.05,6.40,11.8,8.1));
      weight = p2hArea(p.xy,bounds,0.05);
      if (weight > 0.0) light = extraBath(p,n,sun,power.z,master,vanity,bounds);
    }
  } else if (p.x > 10.18 && p.y > 3.57 && p.y < 4.20 && n.y < -0.7) {
    weight = p2hArea(p.xy,vec4(10.247,3.625,12.545,3.655),0.045);
    float gradient = 0.84 + 0.53 * smoothstep(0.38,2.53,p.z);
    light = gradient * vec3(1.17,1.30,1.45) * extraJoin(p.x-10.247,0.4596);
  } else if (p.y > 6.31 && p.y < 8.43 && p.x < 7.69) {
    // 柜门与端板、背景墙格栅和柜内木格栅分别取光。
    float front = p2hArea(p.xy,vec4(4.255,6.418,4.296,8.335),0.045) * max(n.x,0.0);
    float end = p2hArea(p.xy,vec4(3.863,6.395,4.295,6.41),0.035) * max(-n.y,0.0);
    float ribs = p2hArea(p.xy,vec4(5.495,8.355,7.642,8.395),0.03) * max(-n.y,0.0);
    float top = smoothstep(0.97,2.47,p.z);
    float slats = p2hArea(p.xy,vec4(3.87,6.418,3.885,8.335),0.025)*max(n.x,0.0);
    float ledge = smoothstep(0.81,0.89,p.z);
    light += vec3(0.59,0.67,0.71)*front + vec3(1.1,1.14,1.2)*end*(1.0-0.19*top)
      + vec3(0.32,0.23,0.12)*ribs*(1.0-0.32*top) - vec3(0.12,0.23,0.44)*slats*ledge;
    light *= mix(1.0,extraJoin(p.y-6.418,0.3824),front);
    weight = 1.0;
  }
  return mix(vec3(1.0), light, weight);
}
`
