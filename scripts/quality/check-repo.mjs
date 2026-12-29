import { execFileSync, spawnSync } from 'node:child_process'
import { lstatSync, readFileSync } from 'node:fs'
import { posix } from 'node:path'
import { fileURLToPath } from 'node:url'

process.chdir(fileURLToPath(new URL('../../', import.meta.url)))
const errors = []
const split = output => output.split('\0').filter(Boolean)

// 只向 Git 查询路径，不读取私有资料。同时检查应放行与应忽略的代表路径。
const required = [
  '.gitignore', '.githooks/pre-commit', 'AGENTS.md', 'README.md',
  '.github/workflows/ci.yml', '.github/workflows/pages.yml', '.github/pull_request_template.md',
  'scripts/quality/check-repo.mjs', 'web/package.json', 'web/package-lock.json',
  'web/check-dist.mjs', 'web/src/main.js', 'web/tests/dist.mjs',
  'web/build-models.cmd', 'web/build-models.mjs', 'scripts/export/export-web.py',
  'blender/architecture/build.py', 'blender/architecture/dimensions.json',
  'blender/designs/01-delivery/build.py',
  ...['build', 'chair', 'flora', 'verify', 'export'].map(name => 'blender/designs/01-quiet-luxury/' + name + '.py'),
  ...['build', 'bedrooms', 'living', 'verify', 'export'].map(name => 'blender/designs/02-quiet-luxury-auto/' + name + '.py'),
  ...process.argv.slice(2).map(path => posix.normalize(path.replaceAll('\\', '/'))),
]
const privatePaths = [
  '.env', 'local/private/notes.md', 'local/other-worktree/', 'house/house.yaml', 'house/floorplans/plan.png',
  'house/measurements/site-check.csv', 'data/rooms.yaml', 'references/inbox/case/notes.md',
  'blender/architecture/shell.blend', 'renders/previews/view.jpg', 'exports/glb/shell.glb',
  'web/public/models/common/shell.glb', 'web/public/data/views.json', 'web/node_modules/lib/index.js',
  'web/dist/index.html', 'web/dist-local/shell.glb',
  'house/measurements/outputs/test/dimensions.xlsx', 'blender/architecture/build-shell.py',
  'blender/designs/01-quiet-luxury/main.blend', 'blender/designs/02-quiet-luxury-auto/check.json',
  'web/public/models/renovation/study.glb', 'web/public/models/renovation/auto.glb',
  'local/cache/models-test/blender/designs/01-delivery/main.blend', 'web/.env.private.local',
]
const result = spawnSync('git', ['check-ignore', '--no-index', '--stdin', '-z'], {
  encoding: 'utf8', input: [...required, ...privatePaths].join('\0') + '\0',
})
if (![0, 1].includes(result.status)) throw new Error('无法检查 Git 忽略规则，请检查 Git 环境')
const ignored = new Set(split(result.stdout))
const exposed = privatePaths.filter(path => !ignored.has(path))
if (exposed.length) {
  console.error('应忽略的路径已被放行，停止扫描工作区：', exposed.join('、'))
  process.exit(1)
}

// 新建但尚未暂存的文件也可检查。目录只有包含可提交文件才会随克隆出现。
const paths = split(execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'],
  { encoding: 'utf8' }))
const files = new Set(paths.filter(path => lstatSync(path, { throwIfNoEntry: false })?.isFile()))
for (const path of required) {
  if (!files.has(path) || ignored.has(path)) errors.push('必要文件缺失或被忽略：' + path)
}
// 只接受几何编号和毫米整数，禁止混入工作簿的原始记录、备注或其他字段。
const dimensions = 'blender/architecture/dimensions.json'
if (files.has(dimensions)) {
  const entries = Object.entries(JSON.parse(readFileSync(dimensions, 'utf8')))
  const key = /^(P-[XY]|R(0[1-9]|1[01])-[XY]|R12-[1-6]|T0[1-4]|H0[246-9]|B0[14-7]|D(0[1-9]|1[01])-[WHX]|W0[1-7]-[WHXS])$/
  if (entries.length !== 106 || entries.some(([id, mm]) =>
    !key.test(id) || !Number.isInteger(mm) || mm < 0 || mm >= 20000)) {
    errors.push('户型参数应只含约定的 106 个编号及其毫米值')
  }
}
const targets = new Set(['.', ...files])
for (const path of files) {
  for (let dir = posix.dirname(path); dir !== '.'; dir = posix.dirname(dir)) targets.add(dir)
}

// 核对仓库内 Markdown 行内链接的路径和大小写，不请求网址，也不校验标题锚点。
let count = 0
for (const file of files) {
  if (!file.endsWith('.md')) continue
  const lines = readFileSync(file, 'utf8').split(/\r?\n/)
  let fenced = false
  for (const [i, line] of lines.entries()) {
    if (/^\s*(```|~~~)/.test(line)) fenced = !fenced
    if (fenced) continue
    for (const [, href] of line.matchAll(/\]\(([^)\s]+)\)/g)) {
      if (/^(https?:|mailto:|#)/i.test(href)) continue
      const ref = href.split(/[?#]/)[0]
      const target = posix.join(posix.dirname(file), ref).replace(/\/$/, '')
      if (posix.isAbsolute(ref) || !targets.has(target)) {
        errors.push(file + ':' + (i + 1) + ' 相对链接无效，检查路径、大小写和 Git 忽略规则')
      }
      count++
    }
  }
}
if (errors.length) {
  for (const error of errors) console.error(error)
  process.exitCode = 1
} else {
  console.log('仓库检查通过，已核对', privatePaths.length, '条隔离规则和', count, '个文档链接')
}
