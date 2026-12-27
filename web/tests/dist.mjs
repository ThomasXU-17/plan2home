import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { checkDist } from '../check-dist.mjs'

// 只用临时生成的空资源，测试不依赖已有构建或本地住宅资料。
function sample(t) {
  const root = mkdtempSync(join(tmpdir(), 'plan2home-test-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  mkdirSync(join(root, 'assets'))
  writeFileSync(join(root, 'assets', 'app.js'), '')
  writeFileSync(join(root, 'index.html'), '<script src="./assets/app.js"></script>')
  return root
}

test('公开包允许项目子路径下的入口和脚本，拒绝额外模型', t => {
  const root = sample(t)
  assert.equal(checkDist(root), 2)
  writeFileSync(join(root, 'shell.glb'), '')
  assert.throws(() => checkDist(root), /根目录/)
})

test('公开包拒绝资源目录里的源映射或其他文件', t => {
  const root = sample(t)
  writeFileSync(join(root, 'assets', 'app.js.map'), '')
  assert.throws(() => checkDist(root), /JS 和 CSS/)
})

test('入口脚本及样式必须使用存在的相对路径', t => {
  const root = sample(t)
  const page = join(root, 'index.html')
  writeFileSync(page, '<script src="/assets/app.js"></script>')
  assert.throws(() => checkDist(root), /相对路径/)
  writeFileSync(page, '<script src="./assets/app.js"></script><link href="./assets/missing.css">')
  assert.throws(() => checkDist(root), /缺失/)
})
