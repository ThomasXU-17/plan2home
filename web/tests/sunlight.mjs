import assert from 'node:assert/strict'
import { test } from 'node:test'
import { daylight, seasons, periods, solarPosition } from '../src/viewer/sunlight.js'

const site = { latitude: 30, longitude: 120 }

test('四个代表日各有早中晚三档，太阳从东向西，方向为单位向量', () => {
  assert.equal(seasons.length, 4)
  assert.equal(periods.length, 3)
  for (const i of seasons.keys()) {
    const [morning, noon, evening] = periods.map((_, j) => daylight(site, i, j))
    assert.deepEqual([morning.hour, noon.hour, evening.hour], [8, 12, [17,18,17,16][i]])
    assert.ok(morning.direction[0] > 0 && evening.direction[0] < 0)
    assert.ok(noon.direction[2] > 0 && Math.abs(noon.azimuth - 180) < 5)
    assert.ok(noon.altitude > Math.max(morning.altitude, evening.altitude))
    for (const sun of [morning, noon, evening]) {
      assert.ok(sun.direction[1] > 0 && sun.altitude < 90)
      assert.ok(Math.abs(Math.hypot(...sun.direction) - 1) < 1e-10)
    }
  }
})

test('北纬 30° 的夏至与冬至中午高度符合地轴倾角，夏季傍晚在西北侧', () => {
  const summer = daylight(site, 1, 1)
  const winter = daylight(site, 3, 1)
  assert.ok(Math.abs(summer.altitude - 83.44) < .1)
  assert.ok(Math.abs(winter.altitude - 36.56) < .1)
  assert.ok(daylight(site, 1, 2).direction[2] < 0)
  assert.ok(daylight(site, 3, 2).direction[2] > 0)
})

test('方位从北顺时针计算，春秋分的均时差与经度偏移均影响结果', () => {
  const spring = daylight(site, 0, 1)
  const autumn = daylight(site, 2, 1)
  assert.ok(spring.azimuth < 180 && autumn.azimuth > 180)
  assert.ok(Math.abs(spring.azimuth - 176.24) < .1)
  const east = solarPosition({ ...site, longitude: 125 }, seasons[0], 12)
  assert.ok(east.azimuth > spring.azimuth)
  assert.ok(solarPosition(site, seasons[3], 5).altitude < 0)
})
