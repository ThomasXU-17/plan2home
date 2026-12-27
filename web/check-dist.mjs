import assert from 'node:assert/strict'
import { lstatSync, readdirSync, readFileSync, realpathSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

// 只检查公开包，先排除链接再进入目录。不同系统统一用 URL 分隔符比较资源名。
export function checkDist(root) {
  assert(lstatSync(root).isDirectory(), '公开包必须是普通目录')
  const files = new Set()
  for (const name of readdirSync(root)) {
    const path = join(root, name)
    if (name === 'assets') {
      assert(lstatSync(path).isDirectory(), 'assets 必须是普通目录')
      for (const asset of readdirSync(path)) {
        assert(/^[\w.-]+\.(js|css)$/.test(asset) && lstatSync(join(path, asset)).isFile(),
          'assets 中只允许普通 JS 和 CSS 文件')
        files.add('./assets/' + asset)
      }
    } else {
      assert(name === 'index.html' && lstatSync(path).isFile(), '公开包根目录只允许 index.html 和 assets/')
    }
  }

  const html = readFileSync(join(root, 'index.html'), 'utf8')
  assert(/<script\b[^>]*\ssrc\s*=\s*["']\.\/assets\/[\w.-]+\.js["']/i.test(html),
    '入口页缺少使用相对路径的 JS 脚本')
  for (const [, quoted, plain] of html.matchAll(/\s(?:src|href)\s*=\s*(?:["']([^"']*)["']|([^\s>]+))/gi)) {
    const url = quoted ?? plain
    if (url === 'data:,' || url.startsWith('#')) continue
    assert(files.has(url), '入口页引用了缺失的资源或未使用 ./assets/ 相对路径')
  }
  return files.size + 1
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  console.log('公开包检查通过，共', checkDist('dist'), '个文件')
}
