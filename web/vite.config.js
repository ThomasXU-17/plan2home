import { defineConfig } from 'vite'
import { existsSync, readFileSync } from 'node:fs'
const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'))
const copyright = readFileSync(new URL('./node_modules/three/LICENSE', import.meta.url), 'utf8')

export default defineConfig(({ mode }) => {
  const local = mode === 'private'
  if (local && process.env.GITHUB_ACTIONS) throw new Error('GitHub Actions 仅构建公开版')
  const study = new URL('./public/models/renovation/study.glb', import.meta.url)
  const hasStudy = local && existsSync(study)
  const auto = new URL('./public/models/renovation/auto.glb', import.meta.url)
  const hasAuto = hasStudy && existsSync(auto)
  return {
    base: './',
    publicDir: false, // 此目录包含私有文件。构建和开发服务器都禁止整目录复制。
    envPrefix: 'PLAN2HOME_PUBLIC_',
    define: { __LOCAL__: JSON.stringify(local), __STUDY__: JSON.stringify(hasStudy),
      __AUTO__: JSON.stringify(hasAuto), __VERSION__: JSON.stringify(version) },
    server: { host: '127.0.0.1', fs: { deny: ['**/public/**', '**/.env*', '**/.git/**'] } },
    plugins: local ? [{
      name: 'local-models',
      transformIndexHtml() {
        return [{ tag: 'link', injectTo: 'head-prepend',
          attrs: { rel: 'preload', href: './shell.glb', as: 'fetch', crossorigin: 'anonymous' } }]
      },
      buildStart() {
        const source = readFileSync(new URL('./public/models/common/shell.glb', import.meta.url))
        this.emitFile({ type: 'asset', fileName: 'shell.glb', source })
        if (hasStudy) this.emitFile({ type: 'asset', fileName: 'study.glb', source: readFileSync(study) })
        if (hasAuto) this.emitFile({ type: 'asset', fileName: 'auto.glb', source: readFileSync(auto) })
      },
    }] : [],
    build: {
      outDir: local ? 'dist-local' : 'dist',
      target: 'es2022',
      rollupOptions: {
        output: {
          banner: chunk => chunk.name === 'geometry' ? '/*!\n' + copyright + '\n*/' : '',
          manualChunks(id) {
            if (id.includes('/three/build/')) return id.endsWith('three.core.js') ? 'geometry' : 'renderer'
          }
        }
      }
    }
  }
})
