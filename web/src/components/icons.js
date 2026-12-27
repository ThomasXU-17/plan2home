// 只拼接固定图形，房间名等外部数据不进入 SVG。
const shapes = {
  branch: '<path d="M6 7v10M6 14c0-6 12 0 12-7"/><circle cx="6" cy="5" r="2.4"/><circle cx="6" cy="19" r="2.4"/><circle cx="18" cy="5" r="2.4"/>',
  box: '<path d="m12 2 9 5v10l-9 5-9-5V7l9-5Z M3 7l9 5 9-5 M12 12v10"/>',
  plan: '<rect x="3" y="3" width="18" height="18" rx="1.5"/><path d="M3 11h5m4 0h2V3m0 8v5m0 4v1m0-7h7"/>',
  walk: '<circle cx="14" cy="4.4" r="2"/><path d="m5 13 1.5-3.5L12 8l3 4 4 1m-7-5-2 7 4.5 2.5 1.5 4M10 15l-2 5-4 1.5"/>',
  folder: '<path d="M3 18V6a2 2 0 0 1 2-2h4l2.5 3H19a2 2 0 0 1 2 2v1M3 18l2.6-6.1A1.5 1.5 0 0 1 7 11h15l-2.7 7.4A2.4 2.4 0 0 1 17 20H5a2 2 0 0 1-2-2Z"/>',
  help: '<circle cx="12" cy="12" r="9.5"/><path d="M9.2 9a2.9 2.9 0 1 1 4.4 2.5c-1.2.7-1.6 1-1.6 2.2m0 3.1v.2"/>',
  expand: '<path d="M8 3H3v5m13-5h5v5M3 16v5h5m8 0h5v-5"/>',
  exit: '<path d="M3 8h5V3m8 0v5h5M3 16h5v5m8 0v-5h5"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  fold: '<rect x="2.5" y="4" width="19" height="16" rx="2.5"/><path d="M9 4v16m7-11-3 3 3 3"/>',
  left: '<path d="m14.5 6-6 6 6 6"/>',
  right: '<path d="m9.5 6 6 6-6 6"/>',
  up: '<path d="m6 15 6-6 6 6"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  plus: '<path d="M4.5 12h15M12 4.5v15"/>',
  minus: '<path d="M4.5 12h15"/>',
  focus: '<circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="2.5"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/>',
  tag: '<path d="M19 10c0 5-7 11.5-7 11.5S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2.5"/>',
  turn: '<path d="M4.5 8.5C2.9 9.5 2 10.7 2 12c0 3.2 4.5 5.5 10 5.5S22 15.2 22 12 17.5 6.5 12 6.5H9m3-3-3 3 3 3M12 14.5v6"/>',
  sun: '<circle cx="12" cy="12" r="4.6"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
  activity: '<path d="M2 12h5l3-8 4 16 3-8h5"/>',
  close: '<path d="M5.5 5.5l13 13m0-13-13 13"/>',
  check: '<path d="m4 12 5.5 5.5L20 7"/>',
  mouse: '<rect x="5.5" y="2" width="13" height="20" rx="6.5"/><path d="M12 2v8m-6.5 0h13"/>',
  drag: '<path d="M8 13V5a1.5 1.5 0 0 1 3 0v6-4a1.5 1.5 0 0 1 3 0v4-2.6a1.5 1.5 0 0 1 3 0V12v-1.6a1.5 1.5 0 0 1 3 0v4.1a7 7 0 0 1-7 7c-3.2 0-5-1.5-6.5-4L4 13.4A1.6 1.6 0 0 1 6.6 11.5L8 13Z"/>',
  scroll: '<rect x="5.5" y="2" width="13" height="20" rx="6.5"/><path d="M12 6v4"/>',
  pan: '<path d="M2 12h20m-17-3-3 3 3 3m14-6 3 3-3 3M12 2v20M9 5l3-3 3 3M9 19l3 3 3-3"/>',
  arrows: '<path d="m6 8-4 4 4 4m12-8 4 4-4 4M2 12h20"/>',
  keyboard: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M6 9h.1M10 9h.1M14 9h.1M18 9h.1M6 12h.1M10 12h.1M14 12h.1M18 12h.1M8 15h8"/>',
  touch: '<path d="M6 9a5.5 5.5 0 1 1 10.5 0M10 15V7.5a1.5 1.5 0 0 1 3 0V12l5.2 1.3a2 2 0 0 1 1.5 2.3L18.5 22H10l-5-6a1.6 1.6 0 0 1 2.2-2.2L10 15Z"/>',
  zoom: '<circle cx="10.5" cy="10.5" r="7"/><path d="m16 16 5.5 5.5M7.5 10.5h6m-3-3v6"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  home: '<path d="m2 11 10-9 10 9M5 9v11a1 1 0 0 0 1 1h4v-7h4v7h4a1 1 0 0 0 1-1V9"/>',
  sofa: '<path d="M5 10V7a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v3M6 14v-2a2 2 0 0 0-4 0v4a3 3 0 0 0 3 3h14a3 3 0 0 0 3-3v-4a2 2 0 0 0-4 0v2H6ZM5 19v2m14-2v2M12 4v10"/>',
  bath: '<path d="M2 12h20M3 12v2a6 6 0 0 0 6 6h6a6 6 0 0 0 6-6v-2M5 12V5a2.5 2.5 0 0 1 4.3-1.7L11 5m-2 2 4-4M7 20l-1 2m11-2 1 2"/>',
  sink: '<path d="M2 10h20v1a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5ZM8 16v5m8-5v5m-4-11V5a2.5 2.5 0 0 1 5 0M7 7h2"/>',
  dining: '<path d="M4 3v6a3.5 3.5 0 0 0 7 0V3M7.5 3v18M20 21V3c-3 0-5 4-5 10h5"/>',
  door: '<path d="M3 21h18M5 21V4a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v17M6 3l9 3v15M12 13h.3"/>',
  bed: '<path d="M2.5 19V6m0 10h19v3M3 13h18.5v3m-10-3V8H18a3.5 3.5 0 0 1 3.5 3.5V13"/><circle cx="7" cy="10" r="2"/>',
  desk: '<rect x="5" y="3" width="14" height="10" rx="1.5"/><path d="M12 13v4M2 17h20M4 17v4m16-4v4"/>',
  tree: '<path d="M12 2 5 11h3l-5 7h18l-5-7h3ZM12 18v4"/>',
  kitchen: '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M3 10h18M7 7h.2M11 7h.2M15 7h2M7 14h10v4H7Z"/>',
  map: '<path d="m2.5 5 6-2 7 2 6-2v16l-6 2-7-2-6 2ZM8.5 3v16m7-14v16"/>',
}

export function icon(name) {
  const shape = Object.hasOwn(shapes, name) ? shapes[name] : shapes.home
  return `<svg aria-hidden="true" focusable="false" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${shape}</svg>`
}

const roomTypes = [
  [/餐厅看客厅|客餐厅/, 'sofa'], [/客厅看餐厅/, 'dining'],
  [/玄关|入户|门厅/, 'door'], [/书房|工作室/, 'desk'], [/卧|儿童房|客房/, 'bed'],
  [/洗漱|盥洗|干区/, 'sink'], [/卫|浴/, 'bath'], [/阳台|露台|花园/, 'tree'],
  [/厨房/, 'kitchen'], [/客厅|起居/, 'sofa'], [/餐厅/, 'dining'],
]

export function roomIcon(name) {
  const label = String(name ?? '').replace(/\s/g, '')
  return icon(roomTypes.find(([pattern]) => pattern.test(label))?.[1] ?? 'home')
}
