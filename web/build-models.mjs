// 入口只依赖 Node 内置模块，保证第一次克隆也可以直接运行。
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'

const web = dirname(fileURLToPath(import.meta.url))
const root = dirname(web)
const architecture = 'blender/architecture'
const delivery = 'blender/designs/01-delivery'
const study = 'blender/designs/01-quiet-luxury'
const auto = 'blender/designs/02-quiet-luxury-auto'
const exporter = 'scripts/export/export-web.py'
const checkSample02 = 'scripts/quality/verify-sample-02.py'

// 明确列出输入，禁止整目录复制。这里不读取工作簿、手工工程或旧导出文件。
const inputs = [
  exporter, checkSample02, architecture + '/build.py', architecture + '/dimensions.json', delivery + '/build.py',
  study + '/chair.py', study + '/flora.py', auto + '/living.py', auto + '/bedrooms.py',
  ...[study, auto].flatMap(dir => ['build.py', 'verify.py', 'export.py'].map(name => dir + '/' + name)),
]

function findBlender() {
  const candidates = ['blender']
  if (process.platform === 'win32') {
    const base = join(process.env.ProgramFiles || 'C:/Program Files', 'Blender Foundation')
    if (existsSync(base)) {
      const names = readdirSync(base).filter(name => /^Blender [\d.]+$/.test(name))
      names.sort((a,b) => b.localeCompare(a, 'en', { numeric: true }))
      for (const name of names) candidates.push(join(base, name, 'blender.exe'))
    }
  }
  if (process.platform === 'darwin') candidates.push('/Applications/Blender.app/Contents/MacOS/Blender')
  let fallback
  for (const file of process.env.BLENDER_BIN ? [resolve(process.env.BLENDER_BIN)] : candidates) {
    const result = spawnSync(file, ['--version'], { encoding: 'utf8', windowsHide: true })
    const version = result.stdout?.match(/Blender \d+\.\d+\S*/)?.[0]
    if (result.status !== 0 || !version) continue
    if (/^Blender 5\.3\b/.test(version)) {
      console.log('使用', version)
      return file
    }
    fallback ??= { file, version }
  }
  if (fallback) {
    console.warn('使用', fallback.version, '，如遇兼容问题请切换到 Blender 5.3。')
    return fallback.file
  }
  throw Error('请安装 Blender 5.3，或将 BLENDER_BIN 设为 Blender 可执行文件的绝对路径。')
}

function run(exe, args, cwd) {
  const result = spawnSync(exe, args, { cwd, stdio: 'inherit', windowsHide: true })
  if (result.error) throw result.error
  if (result.status !== 0) throw Error('子进程失败，退出状态 ' + (result.status ?? result.signal))
}

function generate(blender, dir, layout02) {
  for (const file of inputs) {
    const target = join(dir, file)
    mkdirSync(dirname(target), { recursive: true })
    copyFileSync(join(root, file), target)
  }
  function step(title, input, scripts, args=[]) {
    console.log('\n▶ ' + title)
    run(blender, ['--background', '--factory-startup', '--disable-autoexec',
      ...(input ? [input] : []), '--python-exit-code', '1',
      ...scripts.flatMap(script => ['--python', script]), ...args], dir)
  }
  step('毛坯主体', null, [architecture + '/build.py'])
  step('导出毛坯', architecture + '/shell.blend', [exporter])
  step('样板 01', null, [delivery + '/build.py'])
  const revised = ['--', '--sample-02']
  step('样板 02 · 独立主体', null, [architecture + '/build.py'], [...revised, JSON.stringify(layout02)])
  step('样板 02 · 饰面及设备', null, [delivery + '/build.py'], revised)
  step('复核样板 02', 'blender/designs/02-delivery/main.blend', [checkSample02])
  step('装修 01 · 静奢', delivery + '/main.blend', [study + '/build.py'])
  step('校验并导出书房', study + '/main.blend', [study + '/verify.py', study + '/export.py'])
  step('装修 02 · 静奢auto', study + '/main.blend', [auto + '/build.py'])
  step('校验并导出全屋', auto + '/main.blend', [auto + '/verify.py', auto + '/export.py'])
}

// 用实际网页加载器验证导出物。仅有文件存在不能保证装修分支可用。
async function verify(models) {
  const { loadModel } = await import('./src/viewer/model.js')
  const { studyVersionTree } = await import('./src/viewer/versions.js')
  const { createRenovation, createAuto } = await import('./src/viewer/renovation.js')
  const read = name => Uint8Array.from(readFileSync(join(models, name + '.glb'))).buffer
  const shell = await loadModel(read('common/shell'))
  const tree = studyVersionTree(read('renovation/study'), createRenovation, {
    buffer: read('renovation/auto'), create: createAuto,
  })
  assert.deepEqual(tree.nodes.map(n => n.id), ['shell', 'sample', 'quiet-luxury', 'quiet-luxury-auto', 'sample-02'])
  assert.equal(tree.shortcut('sample','sample-02').parent,tree.shortcut('shell'))
  const { floors, views } = shell.userData.tour
  assert.equal(floors.length, 12)
  assert.equal(views.length, 12)
  for (const node of tree.nodes) {
    const { tour, tv } = node.create().userData
    const lobby = node.id === 'sample-02'
    assert.equal(tour.floors.length, floors.length + (lobby ? 1 : 0))
    assert.equal(tour.views.length, lobby ? 20 : 18)
    if (lobby) {
      assert.equal(tour.floors.at(-1).id, 'R13')
      assert.deepEqual(tour.views.slice(18).map(v=>v.roomId), ['R13','R13'])
    }
    for (const floor of floors) {
      assert.deepEqual(tour.floors.find(f => f.id === floor.id)?.polygon, floor.polygon, floor.id)
    }
    if (node.id === 'quiet-luxury-auto') {
      assert.ok(tv && tv.move() && tv.parked && tv.move() && !tv.parked, '移动电视复核失败')
    }
    console.log('已验证', node.label, tour.floors.length, '个空间', tour.views.length, '个机位')
  }
}

async function main() {
  const { values } = parseArgs({ options: { 'keep-projects': { type: 'boolean' } } })
  if (process.env.GITHUB_ACTIONS) throw Error('仅在本地构建装修模型')
  const blender = findBlender()
  process.chdir(web)
  if (!['vite', 'three'].every(pkg => existsSync(join(web, 'node_modules', pkg, 'package.json')))) {
    if (!process.env.npm_execpath) throw Error('请在项目根目录运行 npm --prefix web run build:models')
    console.log('按锁文件安装网页依赖')
    run(process.execPath, [process.env.npm_execpath, 'ci', '--include=dev', '--no-audit', '--no-fund'], web)
  }
  const { build } = await import('vite')
  const cache = join(root, 'local/cache')
  mkdirSync(cache, { recursive: true })
  const work = mkdtempSync(join(cache, 'models-'))
  try {
    const { layout02 } = await import('./src/viewer/sample-02.js')
    generate(blender, work, layout02)
    const models = join(work, 'web/public/models')
    await verify(models)
    process.env.PLAN2HOME_MODELS_DIR = models
    await build({ mode: 'private' })
    for (const file of ['common/shell.glb', 'renovation/study.glb', 'renovation/auto.glb']) {
      const output = join(web, 'dist-local', file.split('/').at(-1))
      assert.ok(readFileSync(output).equals(readFileSync(join(models, file))), '打包后文件不匹配 ' + file)
    }
    console.log('五个分支已生成到 web/dist-local，运行 npm --prefix web start 可预览。')
  } finally {
    // 仅清理本次由 mkdtemp 创建的目录，不改动原工程和手工导出物。
    if (values['keep-projects']) console.log('本次独立工程目录', work)
    else rmSync(work, { recursive: true, force: true, maxRetries: 3 })
  }
}

main().catch(error => {
  console.error('构建失败。', error.message)
  process.exitCode = 1
})
