import { lightingDaylight, lightingPeriods, seasons, solarPosition } from '../viewer/sunlight.js'

const byId = id => document.getElementById(id)
const clock = hour => String(hour).padStart(2, '0') + ':00'

// 只有本机构建会读取本地配置。公开构建使用通用样点，不绑定住宅位置。
const site = __LOCAL__ && import.meta.env.PLAN2HOME_PUBLIC_SUN_CITY ? {
  name: import.meta.env.PLAN2HOME_PUBLIC_SUN_CITY,
  latitude: Number(import.meta.env.PLAN2HOME_PUBLIC_SUN_LAT),
  longitude: Number(import.meta.env.PLAN2HOME_PUBLIC_SUN_LON),
} : { name: '北纬 30° 示例', latitude: 30, longitude: 120 }

function chart({ date, hour, altitude, azimuth }) {
  // 横轴为北京时间 04–22 时，纵轴为太阳高度。地平线以下不绘制。
  const x = h => (h - 4) * (256 / 18)
  const y = a => 57 - Math.max(0, a) * .56
  let path = ''
  for (let i = 0; i <= 72; i++) {
    const h = 4 + i / 4
    const a = solarPosition(site, date, h).altitude
    if (a > 0) path += (path ? 'L' : 'M') + x(h) + ' ' + y(a).toFixed(2)
  }
  byId('sunTrack').setAttribute('d', path)
  byId('sunDrop').style.display = byId('sunPoint').style.display = altitude<=0 ? 'none' : ''
  byId('sunDrop').setAttribute('d', 'M' + x(hour) + ' 57V' + y(altitude))
  byId('sunPoint').setAttribute('cx', x(hour))
  byId('sunPoint').setAttribute('cy', y(altitude))
  const compass = ['北','东北','东','东南','南','西南','西','西北'][Math.round(azimuth / 45) % 8]
  byId('altitude').textContent = altitude.toFixed(1) + '°'
  byId('azimuth').textContent = azimuth.toFixed(1) + '° ' + compass
  byId('sunDate').textContent = '2026 年 ' + date.month + ' 月 ' + date.day + ' 日'
}

export function sunPanel(change, interrupt) {
  const panel = byId('sunPanel'), trigger = byId('light')
  let season = 0, period = 1
  byId('sunCity').textContent = site.name

  function choices(id, labels, select) {
    return labels.map((name, i) => {
      const button = document.createElement('button')
      button.textContent = name
      button.onclick = () => {
        select(i)
        update()
      }
      byId(id).append(button)
      return button
    })
  }
  const dates = choices('seasons', seasons.map(d => d.name), i => { season = i })
  const times = choices('periods', lightingPeriods, i => { period = i })
  for (const button of times) button.append(document.createElement('small'))
  function update() {
    const day = lightingDaylight(site, season, period)
    dates.forEach((button, i) => button.setAttribute('aria-pressed', String(i === season)))
    times.forEach((button, i) => {
      button.setAttribute('aria-pressed', String(i === period))
      button.lastElementChild.textContent = clock(day.hours[i])
    })
    trigger.title = '日照模拟 · ' + day.date.name + '季 ' + clock(day.hour)
    chart(day)
    change(day)
  }
  function close(restoreFocus = false) {
    panel.hidden = true
    trigger.setAttribute('aria-expanded', 'false')
    if (restoreFocus) trigger.focus()
  }
  trigger.onclick = () => {
    if (!panel.hidden) return close()
    interrupt()
    panel.hidden = false
    trigger.setAttribute('aria-expanded', 'true')
  }
  byId('closeSun').onclick = () => close(true)
  document.addEventListener('pointerdown', e => {
    if (!panel.hidden && !panel.contains(e.target) && !trigger.contains(e.target)) close()
  })
  update()
  return {
    close,
    setPeriod(i) {
      period = i
      update()
    },
  }
}
