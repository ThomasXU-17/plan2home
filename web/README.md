# Plan2Home 网页实时渲染验证 · v0.0.3

[在 GitHub Pages 浏览毛坯房](https://thomasxu-17.github.io/plan2home/)。网页使用 Vite、Three.js 和 WebGL 2。公开版与本机版采用同一户型，均有 12 个机位。房屋还未交付，部分尺寸为估算，当前只做桌面验证。

## 怎么看

- 在准备好本地模型和构建产物的 Windows 电脑上双击 [start.cmd](start.cmd)，或进入 `web/` 执行 `npm start`。入口为 [本地预览](http://127.0.0.1:4173/)。双击脚本能复用已运行的同版服务，没有本地模型时会选择公开版。
- **全屋鸟瞰**　左键旋转，右键平移，滚轮缩放。手机可拖动或双指缩放。点击右侧标签按钮隐藏房间名，太阳按钮改变光照方向，按 R 复位。
- **平面俯视**　基于行走边界和地面画出简化分隔，便于判断入口与通道。门框、窗台、护栏等也可能形成边界，不可据此判断墙体结构。
- **室内漫游**　从空间导航、房间标签或顶部进入，拖动环顾，W A S D 或方向键行走。手机用摇杆。左右箭头按钮切换预设机位，Esc 回到鸟瞰。客卫与洗漱区共用“洗漱区看客卫”机位。
- **渲染性能**　左下角可以切换精度，查看帧率、画布分辨率、三角面和绘制调用。测试以当前视角连续转动 5 秒，结束后复位。平面模式会先切换到鸟瞰。
- **打开模型**　选择本机 `web/public/models/common/shell.glb`。公开版也可直接在浏览器内打开这份文件。页面不上传或持久保存模型，刷新后回到起始场景。仅接受本项目脚本生成的自包含 GLB，当前文件大小上限 16 MiB。

## 构建

使用 Node.js 22 或 24、npm 和支持 WebGL 2 的浏览器。以下操作在 `web/` 执行。首次安装或锁文件变动时运行 `npm ci`。使用 HTTP 预览，直接双击 HTML 可能阻止模块加载。

| 操作 | 命令 | 结果 |
| --- | --- | --- |
| 单元测试 | `npm test` | 不需要本地 GLB 或 Blender |
| 公开构建 | `npm run build` | `dist/`，用源码中的公开参数生成毛坯房，不复制本机模型 |
| 模拟 Pages 项目路径 | `npm run preview -- --project --port 4174` | [项目子路径](http://127.0.0.1:4174/plan2home/) |
| 带本地模型构建 | `npm run build:local` | `dist-local/`，仅额外放入 `shell.glb` |
| 本机预览 | `npm start` | 仅读取 `dist-local/`，监听本机回环地址 |
| 查看构建体积 | `npm run size` 或 `npm run size -- --local` | 原始体积与逐文件 gzip 估算 |

源码或模型更新后重新执行对应构建并刷新网页。运行在终端时可按 Ctrl+C 停止。启动器首次构建需要先安装依赖。端口冲突时可运行 `npm start -- --port 4180`。

## 从 Blender 更新本机模型

在项目根目录执行以下命令，按本机安装位置选择 Blender。导出只读取已保存的工程，不写回源文件。更新会覆盖本地同名网页副本。

```powershell
& 'C:/Program Files/Blender Foundation/Blender 5.3/blender.exe' -b blender/architecture/shell.blend --python-exit-code 1 --python scripts/export/export-web.py
Set-Location web
npm run build:local
npm start
```

[导出脚本](../scripts/export/export-web.py) 识别当前工程的主体、顶板、材质和相机命名。导出时按材质合批，移除展示地台、过细倒角、原始对象名和原图。房间、视点和轴对齐的行走边界嵌入 GLB。`public/data/views.json` 只供本地核对。模型、边界和机位仍包含私人户型信息。

## GitHub Pages 部署

公开版通过 [home.js](src/viewer/home.js) 生成墙、窗、洞口和栏杆。[tour.js](src/viewer/tour.js) 定义房间轮廓和相机。浏览器可以读取这些参数并还原布局。修改本地 Blender 工程后，需核对并单独更新已获准公开的参数，尤其是门窗、相机和通行边界。重新导出 GLB 不会自动更新公开版。

1. 按 [GitHub 官方说明](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages) 将 Settings → Pages → Source 设为 GitHub Actions。
2. 检查变更内容和公开范围。可在 Actions 中从 `main` 手动运行[发布毛坯户型到 GitHub Pages](../.github/workflows/pages.yml)，也可在推送至 `main` 的末条提交消息中写入 `[deploy-pages]`。普通提交或推送标签不会发布。
3. 工作流只检出网页源码和配置，按锁文件安装依赖并测试。检查 `web/dist/` 的文件类型和相对路径后，由独立部署任务发布 HTML、JS 和 CSS。无需 Blender、后端或运行时 CDN。`web/public/`、`dist-local/`、图纸、GLB 和预览图均不进入发布包。
4. 从工作流返回的地址打开页面，核对左上角版本和户型方向，逐个切换机位。用浏览器网络面板检查资源状态与传输量，在鸟瞰和室内分别运行 5 秒测试。

## 性能基线与限制

v0.0.3 在 [Pages 线上构建](https://github.com/ThomasXU-17/plan2home/actions/runs/52107379824)完成后，用 Windows 电脑上的无头浏览器和硬件加速验证。以下均为单轮观察，需结合网络、设备和刷新率解读。

| 项目 | 线上结果 |
| --- | --- |
| 首屏资源 | 5 个请求全部返回 HTTP 200。正文压缩后 153,759 字节，解压后 562,561 字节。未请求 GLB |
| Chrome 159，1440 × 900 | 首次提交绘制 4.24 秒。机位切换、客卫标签、漫游、精度切换和回到鸟瞰通过。1.5 秒静止区间没有新增索引绘制 |
| Chrome 连续转动 | 自适应画布 1208 × 826，各测 5 秒。鸟瞰平均 239.8 FPS，餐厅看客厅平均 240.0 FPS，两次 P95 帧间隔均为 4.3 毫秒 |
| Edge 159，1366 × 768 | 首次提交绘制 3.52 秒，刷新后 0.37 秒。4 个脚本和样式资源复用缓存。主卧前行、平面选择上侧阳台通过 |

本机的详细记录和截图位于 `local/web-checks/`，不随仓库同步。首帧计时截至第一次提交绘制，初始模型从页面导航开始计时，选文件从读取文件前开始。FPS 根据 requestAnimationFrame 计算，不能等同于 GPU 独立帧耗时或实际屏幕显示帧数。

- 公开版只需 5 个静态文件，合计约 563 kB，分文件 gzip 估算约 154 kB。毛坯结构合为 14 个网格，共 5,780 个三角面。本机版预加载一份 GLB，切换房间不发起新请求。构建按引擎、几何和应用拆分带哈希的脚本，便于浏览器复用缓存。
- 相机停止后暂停绘制，阴影仅在切换模式、模型或光照方向时重算。自动旋转限制绘制频率，测速时解除自动旋转限速。自适应模式根据屏幕像素密度和画布总像素限制分辨率。
- 网页复用 Blender 相机位置、方向和垂直视角。竖屏扩大视角。材质、遮蔽、玻璃与光照为近似表达，和 Cycles 的间接光、反射、细部倒角有差异。行走检查简化为平面碰撞，尚无台阶、重力或精确门扇模拟。
- 复测时记录设备、浏览器、网络、首屏传输和就绪时间、室内与鸟瞰帧率。早期目标为电脑约 60 FPS，初屏预算 5–15 MB。加入装修材质后再测试纹理压缩、烘焙光照、分房间加载以及低性能设备的全景图备选。
