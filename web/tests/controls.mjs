import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { blocked, move } from '../src/viewer/controls.js'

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
