# Plan2Home 版本分支与画质切换 · v0.0.5

[在 GitHub Pages 浏览户型](https://thomasxu-17.github.io/plan2home/)。网页使用 Vite、Three.js 和 WebGL 2。公开版默认显示样板 01，三种选择共用 18 个机位，支持自然漫游和广角展示。

查看器的通用代码采用 [GPL 3.0](../LICENSE.md)。具体户型、机位、样板方案及灯位参数不在[代码许可范围](../README.md#开源许可)内。

## 怎么看

- **版本对照**　“毛坯”显示原有主体，“样板”增加硬装、柜体和灯具。本机有[装修 01 · 静奢](../blender/designs/01-quiet-luxury/design.md)时，在分支图选择装修 01 后点“书房 · 静奢”或[直接进入广角机位](http://127.0.0.1:4173/?study)。层板灯带跟随氛围照明，落地灯跟随重点照明。走近阳台时纱帘自动收拢。公开版和未装书房模型的构建仍显示“暂用样板”。切回样板时若站位落在柜体内，会回到所选机位。
- **样板修正**　在本机分支图中选择[样板 02](http://127.0.0.1:4173/?sample02)，可查看开放书房、打通的客厅窗前区域和修正后的门窗。可[从门厅进入](http://127.0.0.1:4173/?sample02&lobby)，也可沿走道查看两部电梯。在门外切换至其他分支，站位回到玄关。[逐项对照](../blender/designs/02-delivery/design.md)列出了对应机位。“样板”按钮首次进入样板 01，之后返回本次选过的样板。
- **全屋漫游**　本机装有[装修 02 · 静奢auto](../blender/designs/02-quiet-luxury-auto/design.md)时，[从客厅进入](http://127.0.0.1:4173/?auto)。从客厅可穿过原玻璃门的位置走到窗前。外窗和护栏保留，样板 01 和装修 01 仍有原来的隔断。在室内点“电视归位”或“推至观影位”切换布局。人在移动路径上时需要先让开。切回其他版本后重新载入，电视恢复在观影位。
- **版本分支**　点“装修”旁的分支图标打开浮窗。圆点表示版本，连线表示来源，勾标出当前版本。点圆点或名称可切换到该版，包括分叉前的版本。切换成功后浮窗自动收起，点外部或按 Esc 可直接关闭。图较大时可滚动查看。
- **回到装修方案**　有独立装修方案后，第一次点“装修”进入最近修改过设计的分支。选过其他装修分支后，再从毛坯或样板切回来会返回上次的选择。刷新或关闭页面后清空选择。打开本地模型不会把它加入分支图。
- **室内照明**　右下角可选白天关灯、白天开灯、傍晚、夜间全屋开灯。三组灯可独立开关和调光。“全部关灯”保持当前时段。切到毛坯或俯视会暂停室内照明，返回时恢复。夜间取 21 时，照度与材料反射未校准。

- 首次查看全部装修分支请先[从源码构建](#从源码构建所有装修分支)。之后在 Windows 双击 [start.cmd](start.cmd)，或进入 `web/` 执行 `npm start`。入口为 [本地预览](http://127.0.0.1:4173/)。双击脚本能复用已运行的同版服务，没有本地包和手工导出物时会选择公开版。
- **全屋鸟瞰**　左键旋转，右键平移，滚轮缩放。手机可拖动或双指缩放。点击右侧标签按钮隐藏房间名，按 R 复位。
- **日照模拟**　在鸟瞰或室内点击右侧太阳按钮，选季节和时段。面板展示当天太阳高度曲线、所选时刻的高度角与方位角。初始为春季中午，换房保留设置。按 Esc 先关闭面板。平面俯视保留中性照明。
- **平面俯视**　基于行走边界和地面画出简化分隔，便于判断入口与通道。门框、窗台、护栏等也可能形成边界，不可据此判断墙体结构。
- **室内漫游**　从空间导航、房间标签或顶部进入，拖动环顾，W A S D 或方向键行走。手机用摇杆。左右箭头按钮切换预设机位，Esc 回到鸟瞰。客卫与洗漱区共用“洗漱区看客卫”机位。
- **室内视角**　默认「自然漫游」使用 27 mm 镜头，步速 1.15 米/秒。右上角切换「广角展示」可恢复各机位原有视野和 1.85 米/秒步速。切换时保留站位、眼高和朝向，缩放回到所选镜头的默认值。按 R 回到当前机位。换房和返回鸟瞰后再进入时保留所选模式，刷新页面后恢复自然漫游。
- **画质与性能**　左下角的“画质”提供流畅、高清和极致三档，默认高清。切换时保留视角和灯光。旁边的性能面板可查看帧率、画布分辨率、三角面和绘制调用。测试以当前视角连续转动 5 秒，结束后复位。平面模式会先切换到鸟瞰。
- **打开模型**　在操作指南中点击“打开模型”，选择本机 `web/public/models/common/shell.glb`。公开版也可直接在浏览器内打开这份文件。页面不上传或持久保存模型，刷新后回到起始场景。仅接受本项目脚本生成的自包含 GLB，当前文件大小上限 16 MiB。

## 维护版本分支

[版本清单](src/viewer/versions.js)同时供顶部快捷按钮和分支图使用。公开版只登记毛坯房和样板 01。“暂用样板”指向样板 01，不生成第三个节点。本机版在毛坯下并列登记样板 01 和样板 02。检测到书房副本后，在样板 01 下登记装修 01，同时检测到全屋增量副本时才在装修 01 下面登记装修 02。不要将私有参数写入公开版本清单。

新增独立装修方案时，在清单里添加一项。使用稳定的 `id`、显示名称 `label`、类型 `kind: 'renovation'` 和来源版本的 `parentId`。用 `create` 每次生成独立场景，共用内置机位和坐标基准，并提供对应的行走边界。清单顺序决定同级节点的排列。

用含时区的 ISO 8601 字符串记录 `modifiedAt`，新建设计或修改布局、材质、灯具配置时更新。改名、重新导出、构建和浏览时调光不更新。时间相同则优先选编号按字符串升序排在前面的版本。多级分叉、默认选择和错误清单的测试见 [versions.mjs](tests/versions.mjs)。

## 日照依据与限制

以 2026 年 3 月 20 日、6 月 21 日、9 月 23 日、12 月 22 日作为春夏秋冬代表日。北京时间早晨取 08:00，中午取 12:00，傍晚春秋取 17:00、夏季取 18:00、冬季取 16:00，便于在日落前观察低角度阳光。

- [太阳位置计算](src/viewer/sunlight.js)采用美国海军天文台的[近似太阳坐标](https://aa.usno.navy.mil/faq/sun_approx)和[地平坐标换算](https://aa.usno.navy.mil/faq/alt_az)。方位角从正北顺时针计算。户型图暂按上北、右东，实际朝向待核对。
- 本地模型构建使用单独的城市代表点。在被忽略的 `web/.env.private.local` 配置 `PLAN2HOME_PUBLIC_SUN_CITY`、`PLAN2HOME_PUBLIC_SUN_LAT`、`PLAN2HOME_PUBLIC_SUN_LON` 后重建本机包。仅使用城市级数据，不填住宅地址或精确定位。公开构建及未配置的预览采用北纬 30°、东经 120° 示例点。
- 鸟瞰隐藏顶板但保留其遮阳作用。太阳角度用于驱动实时阴影，天空色与光强为晴天近似。未计周边建筑、树木、天气、玻璃透射率和真实反射，门窗位置与上层阳台板也待交付核对。仅用于比较光影，不能据此判断实际日照时长或照度。

## 从源码构建所有装修分支

安装 Node.js 22 或 24（含 npm）和 Blender，使用支持 WebGL 2 的浏览器。已在 Windows、Blender 5.3.1 和 Node.js 24 上验证。首次运行会按锁文件安装缺失的网页依赖，使用 Blender 自带的 Python。以下命令均在仓库根目录运行。

| 目的 | 命令 |
| --- | --- |
| 一键构建并启动本机预览 | `npm --prefix web run start:all`，Windows 也可以双击 [build-models.cmd](build-models.cmd) |
| 只构建和验证，完成后退出 | `npm --prefix web run build:models` |
| 构建网页并保留五个版本的可编辑工程 | `npm --prefix web run build:models -- --keep-projects` |
| 直接预览上一次的构建 | `npm --prefix web start` |

[构建脚本](build-models.mjs)从 PATH、Windows 的 Blender Foundation 安装目录和 macOS 的标准应用目录查找 Blender，优先选择 5.3。使用自定义路径时，先将环境变量 `BLENDER_BIN` 设为可执行文件的完整路径。PowerShell 示例见下方。

```powershell
$env:BLENDER_BIN = 'C:/Program Files/Blender Foundation/Blender 5.3/blender.exe'
npm --prefix web run start:all
```

1. 从[毫米参数](../blender/architecture/dimensions.json)和[墙体轮廓](../blender/architecture/build.py)生成毛坯。参数来自建模时采用的暂定尺寸，仅保留编号与数值。墙网、折点和门窗的定位仍需与脚本及网页轮廓一起复核。剖面用房间编号标注，无需额外安装字体。
2. [交付样板](../blender/designs/01-delivery/build.py)相对关联毛坯。[静奢](../blender/designs/01-quiet-luxury/build.py)在样板副本中装修书房，[静奢auto](../blender/designs/02-quiet-luxury-auto/build.py)继承书房，打通客厅临窗区并布置全屋。每个阶段都在本次创建的 `local/cache/models-*` 目录运行。指定 `--keep-projects` 时按终端打印的路径打开其中的 `blender/`，保留相对目录结构。默认在结束时清理本次临时目录。
3. [样板 02](../blender/designs/02-delivery/design.md)根据独立参数生成主体和饰面，重开后[核对门窗、通道及关联](../scripts/quality/verify-sample-02.py)。原有装修工程继续核对家具间距和电视移动范围。导出 `shell.glb`、`study.glb`、`auto.glb`，用网页加载器实际创建五个节点，逐一比对 12 个共用空间的平面轮廓、18 个对照机位并测试移动电视。样板 02 另有门厅与电梯间、两个门外机位。两套样板均沿用网页生成的几何。验证后更新 `web/dist-local/`，对照导出物检查打包结果。手工工程和 `web/public/` 下的网页副本不参与这条流程。
4. 预览时点“装修”旁的分支图，检查五个节点。在“客厅看餐厅”机位切换两套样板，检查书房开口。再看[静奢书房](http://127.0.0.1:4173/?study)和[静奢auto 客厅](http://127.0.0.1:4173/?auto)，点“电视归位”。若提示端口已占用，直接运行 `npm --prefix web start -- --port 4180`。按 Ctrl+C 停止服务。

## 构建

使用 Node.js 22 或 24、npm 和支持 WebGL 2 的浏览器。以下操作在 `web/` 执行。首次安装或锁文件变动时运行 `npm ci`。使用 HTTP 预览，直接双击 HTML 可能阻止模块加载。

| 操作 | 命令 | 结果 |
| --- | --- | --- |
| 单元测试 | `npm test` | 不需要本地 GLB 或 Blender |
| 公开构建 | `npm run build` | `dist/`，用源码中的公开参数生成毛坯房和样板 01，不复制本机模型 |
| 交付前检查 | `npm run check` | 依次测试、构建公开版、核对包内文件和入口资源、统计体积。无需 Blender 或本机模型 |
| 模拟 Pages 项目路径 | `npm run preview -- --project --port 4174` | [项目子路径](http://127.0.0.1:4174/plan2home/) |
| 带本地模型构建 | `npm run build:local` | `dist-local/`，放入 `shell.glb`，按方案依次加入已有的 `study.glb`、`auto.glb` |
| 本机预览 | `npm start` | 仅读取 `dist-local/`，监听本机回环地址 |
| 查看构建体积 | `npm run size` 或 `npm run size -- --local` | 原始体积与逐文件 gzip 估算 |

只检查公开网页时，先执行 `npm run check`，再执行 `npm run preview -- --project --port 4174`。按改动复核鸟瞰、平面、室内机位或键鼠操作，记录浏览器、操作和结果。`npm start` 需要先完成源码构建或手工导出后的本机打包。

源码或模型更新后重新执行对应构建并刷新网页。运行在终端时可按 Ctrl+C 停止。启动器首次构建需要先安装依赖。端口冲突时可运行 `npm start -- --port 4180`。

## 从 Blender 更新本机模型

以下流程供已有手工修改工程的用户使用。首次克隆可直接[一键构建](#从源码构建所有装修分支)。在项目根目录执行以下命令，按本机安装位置选择 Blender。导出只读取已保存的工程，不写回源文件。更新会覆盖本地同名网页副本。

```powershell
& 'C:/Program Files/Blender Foundation/Blender 5.3/blender.exe' -b blender/architecture/shell.blend --python-exit-code 1 --python scripts/export/export-web.py
Set-Location web
npm run build:local
npm start
```

[导出脚本](../scripts/export/export-web.py) 识别当前工程的主体、顶板、材质和相机命名。导出时按材质合批，移除展示地台、过细倒角、原始对象名和原图。房间、视点和轴对齐的行走边界嵌入 GLB。`public/data/views.json` 只供本地核对。模型、边界和机位仍包含私人户型信息。

### 本机书房

在已保存的静奢工程中运行方案目录下的本机导出脚本。脚本使用 [GLB 写入工具](../scripts/export/export-web.py)的合批及容器函数，仅读取该方案的书房集合，写入 `web/public/models/renovation/study.glb`。在项目根目录执行以下命令。

```powershell
& 'C:/Program Files/Blender Foundation/Blender 5.3/blender.exe' --factory-startup -b blender/designs/01-quiet-luxury/main.blend --python-exit-code 1 --python blender/designs/01-quiet-luxury/export.py
npm --prefix web run build:local
npm --prefix web start
```

[书房加载器](src/viewer/renovation.js)在样板副本上追加新家具、占地和材质，并替换 5 号预设机位。启动时只读一次书房副本。手动选文件的入口仍只接受完整毛坯。只克隆代码的环境无需创建任何本机模型。

复核时打开 `/?study`，切换毛坯、样板和装修 01，返回“静奢”后按 R，检查广角、三档画质、夜间灯光和前往上侧阳台的通道。公开构建应保持两个节点，不含书房文件或分支名。

### 本机全屋

先保留上面的 `study.glb`。从独立的 02 工程导出书房以外的新增家具、行走边界与全屋机位，写入 `web/public/models/renovation/auto.glb`。在项目根目录运行以下命令。

```powershell
& 'C:/Program Files/Blender Foundation/Blender 5.3/blender.exe' --factory-startup -b blender/designs/02-quiet-luxury-auto/main.blend --python-exit-code 1 --python blender/designs/02-quiet-luxury-auto/export.py
npm --prefix web run build:local
npm --prefix web start
```

本机加载器核对 12 个空间边界和 18 个机位编号，沿用原书房和样板的占地。电视部件用 `tv` 前缀分批，匹配唯一的行走边界，沿横向移动 75 厘米。复核时打开 `/?auto`，在客厅操作电视，检查轮架、屏幕与平面俯视中的占地同步。再切回装修 01，确认原书房仍可独立访问。公开构建不含任何装修模型。

## GitHub Pages 部署

公开版通过 [home.js](src/viewer/home.js) 生成墙、窗、洞口和栏杆。[tour.js](src/viewer/tour.js) 定义基础房间轮廓和机位。[sample.js](src/viewer/sample.js) 组合样板构件和 18 个对照机位，[lighting.js](src/viewer/lighting.js) 按灯组计算发光和邻近表面的受光。浏览器可以读取这些参数并还原布局。修改本地 Blender 工程后，需核对并单独更新已获准公开的参数，尤其是门窗、相机和通行边界。重新导出 GLB 不会自动更新公开版。

1. 按 [GitHub 官方说明](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages) 将 Settings → Pages → Source 设为 GitHub Actions。
2. 检查变更内容和公开范围。可在 Actions 中从 `main` 手动运行[发布户型漫游到 GitHub Pages](../.github/workflows/pages.yml)，也可在推送至 `main` 的末条提交消息中写入 `[deploy-pages]`。普通提交和推送标签不会部署 Pages。本次在确认 Pages 上线后创建 v0.0.5 标签，触发独立的 GitHub Release 任务。新版发布后只删除 v0.0.4 的 Release，保留原标签。
3. 工作流只检出网页源码和配置，按锁文件安装依赖并测试。检查 `web/dist/` 的文件类型和相对路径后，由独立部署任务发布 HTML、JS 和 CSS。无需 Blender、后端或运行时 CDN。`web/public/`、`dist-local/`、图纸、GLB 和预览图均不进入发布包。
4. 从工作流返回的地址打开页面，核对左上角版本和户型方向，逐个切换机位。用浏览器网络面板检查资源状态与传输量，在鸟瞰和室内分别运行 5 秒测试。

## 性能基线与限制

v0.0.5 的公开包包含入口、脚本和样式共 5 个文件，本机逐文件 gzip 估算约 189 kB。以下旧版帧率不能代表样板的实际表现。

v0.0.3 在 [Pages 线上构建](https://github.com/ThomasXU-17/plan2home/actions/runs/52107379824)完成后，用 Windows 电脑上的无头浏览器和硬件加速验证。以下均为单轮观察，需结合网络、设备和刷新率解读。

| 项目 | 线上结果 |
| --- | --- |
| 首屏资源 | 5 个请求全部返回 HTTP 200。正文压缩后 153,759 字节，解压后 562,561 字节。未请求 GLB |
| Chrome 159，1440 × 900 | 首次提交绘制 4.24 秒。机位切换、客卫标签、漫游、精度切换和回到鸟瞰通过。1.5 秒静止区间没有新增索引绘制 |
| Chrome 连续转动 | 自适应画布 1208 × 826，各测 5 秒。鸟瞰平均 239.8 FPS，餐厅看客厅平均 240.0 FPS，两次 P95 帧间隔均为 4.3 毫秒 |
| Edge 159，1366 × 768 | 首次提交绘制 3.52 秒，刷新后 0.37 秒。4 个脚本和样式资源复用缓存。主卧前行、平面选择上侧阳台通过 |

本机的详细记录和截图位于 `local/web-checks/`，不随仓库同步。首帧计时截至第一次提交绘制，当前公开版初始模型从生成几何前开始计时，选文件从读取文件前开始。FPS 根据 requestAnimationFrame 计算，不能等同于 GPU 独立帧耗时或实际屏幕显示帧数。

- v0.0.4 的毛坯和样板各合为 14 个网格。毛坯有 5,780 个三角面，样板有 58,364 个。本机版预加载一份 GLB，切换房间不发起新请求。构建按引擎、几何和应用拆分带哈希的脚本，便于浏览器复用缓存。
- 相机停止后暂停绘制，阴影仅在切换模式、模型或光照方向时重算。自动旋转限制绘制频率，测速时解除自动旋转限速。自适应模式根据屏幕像素密度和画布总像素限制分辨率。
- 两种模式均沿用 Blender 的机位位置和方向。自然漫游统一使用约 45.2° 的垂直视野，广角展示沿用各机位的垂直视野。竖屏扩大视角。材质、遮蔽、玻璃与光照为近似表达，和 Cycles 的间接光、反射、细部倒角有差异。行走检查简化为平面碰撞，尚无台阶、重力或精确门扇模拟。
- 复测时记录设备、浏览器、网络、首屏传输和就绪时间、室内与鸟瞰帧率。早期目标为电脑约 60 FPS，初屏预算 5–15 MB。加入装修材质后再测试纹理压缩、烘焙光照、分房间加载以及低性能设备的全景图备选。
