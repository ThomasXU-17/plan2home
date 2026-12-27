import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'

// 单独运行，避免 npm test 要求已有构建产物。
{
  const root = process.argv.includes('--local') ? 'dist-local' : 'dist'
  let raw = 0, gzip = 0
  for (const file of readdirSync(root, {recursive: true})) {
    const path = join(root, file)
    if (!statSync(path).isFile()) continue
    const data = readFileSync(path)
    raw += data.length
    gzip += gzipSync(data).length
  }
  console.log(root + ' · 总字节数 ' + raw + ' · 分文件 gzip 估算 ' + gzip)
}
