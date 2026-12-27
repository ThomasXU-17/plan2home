// 固定代表日，便于在不同设备和机位之间比较。时刻均为北京时间。
export const seasons = [
  { name: '春', month: 3, day: 20, evening: 17 },
  { name: '夏', month: 6, day: 21, evening: 18 },
  { name: '秋', month: 9, day: 23, evening: 17 },
  { name: '冬', month: 12, day: 22, evening: 16 },
]
export const periods = ['早晨', '中午', '傍晚']
// 日照比较保留既有三档，照明面板另提供 21 时的夜间场景。
export const lightingPeriods = [...periods, '夜间']
const rad = Math.PI / 180
const epoch = Date.UTC(2000, 0, 1, 12)

// USNO 近似太阳坐标和均时差。几何高度不含大气折射。
// https://aa.usno.navy.mil/faq/sun_approx
// https://aa.usno.navy.mil/faq/alt_az
export function solarPosition({ latitude, longitude }, { month, day }, hour) {
  const utc = Date.UTC(2026, month - 1, day) + (hour - 8) * 3600000
  const days = (utc - epoch) / 86400000
  const anomaly = (357.529 + .98560028 * days) * rad
  const mean = (280.459 + .98564736 * days) * rad
  const ecliptic = mean + (1.915 * Math.sin(anomaly) + .020 * Math.sin(2 * anomaly)) * rad
  const tilt = (23.439 - .00000036 * days) * rad
  const ascension = Math.atan2(Math.cos(tilt) * Math.sin(ecliptic), Math.cos(ecliptic))
  const declination = Math.asin(Math.sin(tilt) * Math.sin(ecliptic))
  const angle = ((hour - 12) * 15 + longitude - 120) * rad + mean - ascension
  const lat = latitude * rad
  const meridian = Math.cos(declination) * Math.cos(angle)
  const east = -Math.cos(declination) * Math.sin(angle)
  const up = Math.sin(lat) * Math.sin(declination) + Math.cos(lat) * meridian
  const north = Math.cos(lat) * Math.sin(declination) - Math.sin(lat) * meridian
  return {
    altitude: Math.atan2(up, Math.hypot(north, east)) / rad,
    azimuth: (Math.atan2(east, north) / rad + 360) % 360,
    // 户型图暂以上为北，WebGL 中 +X 为东，+Y 向上，-Z 为北。
    direction: [east, up, -north],
  }
}

function atPeriod(site, season, period, withNight) {
  const date = seasons[season]
  const hours = [8, 12, date.evening]
  if (withNight) hours.push(21)
  const hour = hours[period]
  return { ...solarPosition(site, date, hour), date, hour, hours, period }
}

export function daylight(site, season, period) {
  return atPeriod(site, season, period, false)
}

export function lightingDaylight(site, season, period) {
  return atPeriod(site, season, period, true)
}
