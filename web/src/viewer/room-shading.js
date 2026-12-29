// 样板 01 的局部间接光近似。点和法线使用建模坐标，单位米，Z 向上。
// 遮蔽系数供线性漫反射使用。灯芯和玻璃由各自材质处理。
export const roomShading = `
// 接触处保留窄暗部，向外平滑过渡。轮廓外的值为零。
float p2hContact(float d, float radius) {
  float v = 1.0 - smoothstep(0.0, radius, abs(d));
  return v * v;
}

float p2hArea(vec2 xy, vec4 limits, float fade) {
  vec2 outside = max(limits.xy - xy, xy - limits.zw);
  return 1.0 - smoothstep(0.0, fade, max(outside.x, outside.y));
}

// 只对垂直于受光面的交界加深，避免墙面给自身投下一整片暗色。
float p2hCorner(vec3 n, float dx, float dy, float dz) {
  vec3 edge = vec3(p2hContact(dx, 0.32), p2hContact(dy, 0.32), p2hContact(dz, 0.26));
  return dot(edge * (1.0 - abs(n)), vec3(0.21, 0.21, 0.29));
}

float p2hKitchenAO(vec3 p, vec3 n) {
  // U 形地柜的踢脚内缩，沿地面向过道散开。入口范围不加门槛暗线。
  float dx = min(p.x - 3.704, 6.196 - p.x);
  float dy = 11.444 - p.y;
  float ao = p2hCorner(n, dx, dy, min(p.z - 0.004, 2.526 - p.z));
  if (p.z < 0.28) {
    float apron = min(min(p.x - 4.265, 5.629 - p.x), 10.88 - p.y);
    ao += 0.39 * (1.0 - smoothstep(-0.08, 0.26, apron)) * p2hContact(p.z, 0.28);
  }
  // 台面、挡水板、吊柜及烟机的交界。
  float side = 1.0 - abs(n.z);
  float highCabinet = 1.0 - smoothstep(10.78, 10.96, p.y);
  float worktop = p2hContact(p.z - 0.867, 0.20);
  float corner = min(min(p.x - 3.725, dy), mix(6.19, 5.63, highCabinet) - p.x);
  float alongTop = 1.0 - smoothstep(0.0, 0.15, min(p.x - 4.29, 10.85 - p.y));
  ao += worktop * alongTop * (0.29 * p2hContact(corner, 0.24) * abs(n.z) + 0.25 * side);
  float upper = p2hArea(p.xy, vec4(3.70, 8.64, 4.026, 10.93), 0.25);
  float hood = p2hArea(p.xy, vec4(3.72, 9.03, 4.10, 9.90), 0.12);
  ao += upper * side * 0.26 * p2hContact(p.z - 1.605, 0.37);
  ao += hood * side * 0.13 * p2hContact(p.z - 1.543, 0.25);
  // 灶具外沿和水槽四周的小尺度接触阴影。只作用在向上的台面。
  if (worktop > 0.0 && n.z > 0.0) {
    float stove = p2hArea(p.xy, vec4(3.798, 9.105, 4.226, 9.86), 0.06);
    float sink = p2hArea(p.xy, vec4(4.630, 10.942, 5.345, 11.353), 0.05);
    ao += n.z * p2hContact(p.z - 0.867, 0.028) * (0.27 * stove + 0.23 * sink);
  }
  return ao;
}

float p2hBedroomAO(vec3 p, vec3 n) {
  float dx = min(p.x - 9.005, 12.548 - p.x);
  // 主卧门内侧保留通往主卫的过道，地板只在飘窗台及衣柜下方收暗。
  float wardrobe = smoothstep(10.06, 10.26, p.x);
  float dy = min(p.y - 0.103, mix(5.0, 4.196, wardrobe) - p.y);
  float ao = p2hCorner(n, dx, dy, min(p.z - 0.006, 2.545 - p.z));
  float bay = 1.0 - smoothstep(0.71, 0.96, p.y);
  ao += 0.29 * bay * p2hContact(p.z - 0.466, 0.21) * (1.0 - abs(n.z));
  ao += 0.31 * p2hContact(p.y - 0.708, 0.26) * p2hContact(p.z, 0.18) * max(n.z, 0.0);
  float closet = p2hArea(p.xy, vec4(10.247, 3.625, 12.545, 4.186), 0.29);
  ao += closet * (0.34 * p2hContact(p.z, 0.24) + 0.18 * p2hContact(p.z - 2.54, 0.23));
  return ao;
}

float p2hLivingAO(vec3 p, vec3 n) {
  // 收口随窗前墙面退让，避开玄关和房门洞口。
  float alcove = p2hArea(p.xy, vec4(3.40, 1.30, 3.86, 3.20), 0.12);
  float west = p.x - mix(3.853, 3.437, alcove);
  float east = 8.78 - p.x;
  float wall = 1.0 - p2hArea(p.xy, vec4(3.38, 5.05, 3.98, 6.14), 0.19)
                   - p2hArea(p.xy, vec4(3.38, 3.51, 3.98, 4.29), 0.19);
  float eastDoor = max(p2hContact(p.y - 5.05, 0.76), p2hContact(p.y - 7.55, 0.91));
  float dx = min(mix(1.0, west, wall), mix(east, 1.0, eastDoor));
  float back = 8.39 - p.y;
  vec4 study = openStudy ? vec4(6.4, 8.03, 8.8, 8.5) : vec4(7.74, 8.03, 8.56, 8.5);
  float opening = p2hArea(p.xy, vec4(4.49, 8.03, 5.41, 8.5), 0.15) + p2hArea(p.xy, study, 0.15);
  float dy = min(p.y - 0.103, mix(back, 1.0, opening));
  float ao = p2hCorner(n, dx, dy, min(p.z - 0.004, 2.545 - p.z));
  if (p.x < 4.60 && p.y > 6.07) {
    float cabinet = p2hArea(p.xy, vec4(3.85, 6.395, 4.295, 8.356), 0.29);
    ao += cabinet * 0.43 * p2hContact(p.z, 0.24);
    // 餐边柜背板与层板相交的阴影随进深衰减，避免给层板本身整面加黑。
    float shelf = min(abs(p.z - 1.390), min(abs(p.z - 1.910), abs(p.z - 2.480)));
    float joint = min(shelf, abs(p.z - 0.866));
    float inner = p2hArea(p.xy, vec4(3.85, 6.414, 4.17, 8.335), 0.13);
    float edge = min(abs(p.x - 3.885), min(abs(p.y - 6.416), abs(p.y - 8.335)));
    float board = mix(p2hContact(joint, 0.18), p2hContact(edge, 0.17), abs(n.z));
    ao += 0.33 * inner * board * smoothstep(0.70, 0.866, p.z);
  }
  return ao;
}

float roomOcclusion(vec3 point, vec3 normal) {
  if (point.z < -0.02 || point.z > 2.801) return 1.0;
  float kitchen = p2hArea(point.xy, vec4(3.70, 8.50, 6.20, 11.45), 0.06);
  float bedroom = p2hArea(point.xy, vec4(9.00, 0.10, 12.60, 4.20), 0.09);
  float living = p2hArea(point.xy, vec4(3.40, 0.10, 8.80, 8.40), 0.06);
  // 客厅西墙的凹位只沿临窗段延伸，不跨到相邻卧室。
  float recess = smoothstep(1.20, 1.33, point.y) * (1.0 - smoothstep(3.17, 3.30, point.y));
  living *= max(recess, smoothstep(3.73, 3.85, point.x));
  float shade = 0.0;
  if (kitchen > 0.0) shade += kitchen * p2hKitchenAO(point, normal);
  if (bedroom > 0.0) shade += bedroom * p2hBedroomAO(point, normal);
  if (living > 0.0) shade += living * p2hLivingAO(point, normal);
  return clamp(1.0 - shade, 0.42, 1.0);
}

// 用窗洞在 XZ 平面上的宽高近似柔和天光。只算可见天光比例，日夜和直射另算。
float p2hSky(vec3 p, vec3 n, vec3 center, vec2 halfSize, float reach, float side) {
  vec3 delta = center - p;
  vec2 offset = max(abs(delta.xz) - halfSize, vec2(0.0));
  float depth = abs(delta.y) / reach;
  vec3 incoming = normalize(vec3(delta.x * 0.45, side * (0.55 + abs(delta.y)), delta.z));
  float exposure = 0.38 + 0.62 * max(0.0, dot(incoming, n));
  return exposure / (1.0 + depth * depth + dot(offset, offset));
}

float roomDaylight(vec3 point, vec3 normal) {
  if (point.z < -0.02 || point.z > 2.801) return 0.0;
  float sky = 0.0;
  if (point.y > 8.15) {
    float area = p2hArea(point.xy, vec4(3.70, 8.50, 6.20, 11.45), 0.18);
    sky = area * p2hSky(point, normal, vec3(5.025, 11.45, 1.70), vec2(0.775, 0.70), 1.65, 1.0);
    sky *= smoothstep(8.15, 8.80, point.y);
  } else if (point.x > 8.90) {
    float area = p2hArea(point.xy, vec4(9.0, 0.1, 12.6, 4.2), 0.10);
    sky = area * p2hSky(point, normal, vec3(10.8, 0.1, 1.425), vec2(1.8, 0.975), 2.35, -1.0);
  } else {
    float area = p2hArea(point.xy, vec4(3.40, 0.1, 8.80, 7.50), 0.10);
    area *= max(smoothstep(3.68, 3.85, point.x), p2hArea(point.xy, vec4(3.4,1.3,3.85,3.2), 0.10));
    sky = area * p2hSky(point, normal, vec3(6.625, 0.1, 1.25), vec2(2.175, 1.15), 3.1, -1.0);
    sky *= 1.0 - smoothstep(5.65, 7.50, point.y);
  }
  return clamp(sky, 0.0, 1.0);
}
`
