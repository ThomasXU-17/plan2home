import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { blocked, move, setWalkMode } from '../src/viewer/controls.js'
import { makeTour } from '../src/viewer/tour.js'

test('进入任一室内机位默认自然漫游，切换广角采用当前机位原始视野', () => {
  const { views } = makeTour()
  for (const view of views) {
    const state = {}
    setWalkMode(state, view)
    assert.equal(state.walkMode, 'natural')
    assert.ok(Math.abs(state.fov - 45.24) < .01)
    assert.equal(state.walkSpeed, 1.15)
    assert.ok(state.fov < view.fov)
    setWalkMode(state, view, 'wide')
    assert.equal(state.fov, view.fov)
    assert.equal(state.walkSpeed, 1.85)
  }
})

test('切换镜头保留当前位置与朝向，换机位和复位沿用选择并清除临时缩放', () => {
  const pose = { pos: new Vector3(5.2, 1.58, -6.1), yaw: 1.3, pitch: -.2 }
  const state = { ...pose, pos: pose.pos.clone() }
  const [first, second] = makeTour().views
  setWalkMode(state, first, 'wide')
  state.fov = 35
  setWalkMode(state, second)
  assert.equal(state.walkMode, 'wide')
  assert.equal(state.fov, second.fov)
  setWalkMode(state, second, 'natural')
  const natural = state.fov
  state.fov = 60
  setWalkMode(state, second)
  assert.equal(state.fov, natural)
  assert.deepEqual({ pos: state.pos, yaw: state.yaw, pitch: state.pitch }, pose)
})

test('细墙不会被一步穿过，沿墙可以平移', () => {
  const state = { pos: new Vector3(-1, 1.6, 0) }
  const walls = [[0, -3, .01, 3]]
  move(state, 2, 1, walls)
  assert.ok(state.pos.x <= -.18)
  assert.ok(Math.abs(state.pos.z - 1) < 1e-6)
  assert.equal(state.pos.y, 1.6)
  assert.ok(!blocked(walls, state.pos.x, state.pos.z))
})

test('允许从门洞通行，拦住靠门框太近的路径', () => {
  const walls = [[0, -3, .1, -.45], [0, .45, .1, 3]]
  const state = { pos: new Vector3(-1, 1.6, 0) }
  move(state, 2, 0, walls)
  assert.ok(Math.abs(state.pos.x - 1) < 1e-6)
  assert.ok(blocked(walls, .02, .32))
})
