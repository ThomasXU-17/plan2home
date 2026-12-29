# Plan2Home

从一张平面图开始，用 Blender 按实际尺寸还原住宅，在浏览器中逐房间漫游，后续比较家具布局、装修材料和光照。

**v0.0.5 · [打开三维漫游](https://thomasxu-17.github.io/plan2home/)**　公开网页默认进入样板 01，“装修”显示“暂用样板”。在本机从源码构建后，可以对比毛坯房、样板 01、[样板 02](http://127.0.0.1:4173/?sample02)、[装修 01 · 静奢](blender/designs/01-quiet-luxury/design.md)和[装修 02 · 静奢auto](blender/designs/02-quiet-luxury-auto/design.md)。

## 一键构建全部装修分支

准备好 Git、Node.js 22 或 24（含 npm）和 Blender 5.3。首次运行需要联网安装网页依赖。Windows 克隆后双击 [web/build-models.cmd](web/build-models.cmd) 即可，也可以在终端运行以下命令。

```sh
git clone https://github.com/ThomasXU-17/plan2home.git
cd plan2home
npm --prefix web run start:all
```

构建完成后打开[本机预览](http://127.0.0.1:4173/)，可[进入客厅](http://127.0.0.1:4173/?auto)或[直达书房](http://127.0.0.1:4173/?study)。以后双击 [web/start.cmd](web/start.cmd) 或运行 `npm --prefix web start` 即可复用已构建的网页。更新建模源码后再运行一次一键构建。

无需下载模型、工作簿或参考图。Git 同步[户型毫米值](blender/architecture/dimensions.json)、[样板 02 双梯门厅参数](docs/decisions.md#样板-02-双梯版的源码同步)与建模、校验和导出源码。构建后可[从门厅进入样板 02](http://127.0.0.1:4173/?sample02&lobby)。每次构建使用独立目录，原有手工工程和导出副本保持不变。只构建、保留可编辑工程或指定 Blender 路径见[构建说明](web/README.md#从源码构建所有装修分支)。

## 漫游与对照

点“装修”旁的按钮打开[分支图](web/README.md#维护版本分支)。点圆点或名称即可切换版本，浮窗随即收起。本机加载两个装修模型后，可在分支图里比较书房和全屋两版。进入全屋方案的室内漫游，点“电视归位”或“推至观影位”可比较两种布局。左下角“画质”提供流畅、高清和极致三档，默认高清。

点击房间标签或左侧机位进入室内，拖动环顾，按 W A S D 行走，按 Esc 返回。右下角“室内照明”提供四种场景，基础、氛围和重点照明可以分开调节。切到毛坯时暂停室内照明，返回时恢复。

公开版用代码生成 12 个空间，两个模型共用 18 个机位。访客可以根据公开参数还原布局、样板硬装、柜体和灯位。原图、原片、测量记录、Blender 工程和 GLB 留在本机。样板按参考画面适配，尺寸、材质和光照为估算，不能用于施工。

[网页说明](web/README.md)包含操作、构建与发布流程。[样板 01](blender/designs/01-delivery/design.md)记录了方案依据与本机复核入口。

在本机打开 `blender/architecture/shell.blend`，通过场景选择器切换全屋鸟瞰、室内漫游和户型平面。直接看图可打开 `renders/previews/v0.0.2/`。操作、机位、叠图和待核项见 `house/annotations/shell-review.md`。工程、预览和这些本地记录不随 Git 克隆。

本地打开 `house/annotations/plan-review.md` 可查看采用依据并进入可修订的 Excel 尺寸表。表格路径也记录在 `house/house.yaml` 的 `working_dimensions.file` 中。交付后可使用 `house/annotations/site-check.pdf` 和 `house/measurements/site-check.csv`。这些资料不随 Git 克隆。

[项目路线](docs/roadmap.md) · [居住需求](docs/requirements.md) · [户型资料](house/README.md) · [装修参考](references/README.md) · [存储与恢复](docs/storage.md) · [协作约定](AGENTS.md)

## 从哪里开始

| 手头有什么 | 放在哪里 | 接下来做什么 |
| --- | --- | --- |
| 原始平面图或开发商图纸 | `house/floorplans/`、`house/cad/` | 保留原件，在 `house/annotations/` 的副本上标尺寸 |
| 尺寸、层高、现场照片 | `house/measurements/`、`house/photos/` | 按[资料说明](house/README.md)记录来源和待核对项 |
| 网上看到的一组图片 | `references/inbox/` | 可先不整理。选用时按房间建案例，写明喜欢的部分 |
| 对生活方式和收纳的要求 | [需求表](docs/requirements.md) | 分清必须满足、希望满足和可以舍弃的功能，私人细节放本地 |
| 选中的装修思路 | [方案模板](blender/designs/_template/design.md) | 记录参考案例编号、空间限制和需要对比的变化 |

交付前使用带来源的暂定尺寸。交付后先核对两条相互垂直、端点明确的实际长度，再逐项修订。原始读数和未填的现场测点保持独立。

## 项目地图

| 目录 | 用途 |
| --- | --- |
| [docs/](docs/) | 需求、路线、[设计决策](docs/decisions.md)、[建模规范](docs/modeling-rules.md)与存储策略 |
| [house/](house/) | 真实房屋的图纸、测量记录、现场照片和标注 |
| [references/](references/) | 装修灵感、图片来源、偏好及参考图与自家户型的差异 |
| [assets/](assets/) | 可复用的家具、家电、灯具、材质、纹理、环境光和授权记录 |
| [blender/](blender/) | 建筑主体、公共相机和灯光、独立装修方案、实验区 |
| [data/](data/) | 房间编号、家具规格、材料和预算的记录约定 |
| [scripts/](scripts/) | Blender 网页导出工具及其他批处理脚本 |
| [renders/](renders/) | 预览、最终效果图、方案对比、全景图和视频 |
| [exports/](exports/) | 导出模型、优化副本和纹理，可由源工程重新生成 |
| [web/](web/) | [实时户型查看器](web/README.md)、本机预览、公开版和性能验证 |
| [local/](local/) | 下载、缓存、本地备份及隐私资料，仅保留目录占位文件 |

## 换电脑或首次克隆

安装 Git 后，在终端执行以下命令。Windows 使用 Git for Windows 自带的 Bash 运行提交检查。

```sh
git clone https://github.com/ThomasXU-17/plan2home.git
cd plan2home
git status --short --branch
git config --get core.hooksPath
```

最后一条没有输出时，执行 `git config --local core.hooksPath .githooks`。若已配置其他钩子，先按[存储说明](docs/storage.md#新克隆启用检查)检查兼容性。

- GitHub 同步选定的小型文本与目录骨架。工程、图片、模型、渲染输出和私人资料默认留在本地。**不使用 Git LFS**。
- 每个克隆单独启用提交检查。用 `git hook run pre-commit` 可检查当前暂存快照，不会产生提交。
- 重要里程碑由项目负责人**明确提出备份时**再上传到 ModelScope 数据集 `yiwenhao/plan2home`。提交、打标签和推送都不会启动备份。
- Git 克隆无法恢复未入库的大文件。只有已经备份的版本才能按[恢复流程](docs/storage.md#恢复与校验)补齐对应资产。

## 和 AI 一起开发

新会话先让助手阅读 [AGENTS.md](AGENTS.md)。每个人用独立分支和工作目录，给助手一个明确结果和验收条件。可以直接复制下面这句话，替换方括号里的内容。

> 先读 AGENTS.md 和相关说明，核对分支、基准提交和已有改动。本次只做 [目标]，允许改 [范围]，保留 [不能改变的行为]。用 [操作和预期结果] 验收。遇到重叠修改先保留现场，按交接模板报告实际结果和未测项，不提交、不推送、不发布。

检查时看[交接模板](.github/pull_request_template.md)里的范围、证据和未验证项。网页公开版已经包含获准的毛坯布局与机位，开发时无需下载私人模型。

## 质量检查

在项目根目录使用 Node.js 22 或 24。首次进行网页开发或锁文件变化后先运行 `npm --prefix web ci`。

| 适用范围 | 命令 | 检查内容 |
| --- | --- | --- |
| 日常改动 | `node scripts/quality/check-repo.mjs` | 必要文件、代表性私有路径的忽略规则、Markdown 相对链接。命令后可追加新建文件的根目录相对路径，检查是否漏交 |
| 网页、导出格式与构建 | `npm --prefix web run check` | 单元测试、重新生成公开包、核对资源与相对路径、统计体积。不会构建本机包 |
| 获准提交且已暂存 | `git hook run pre-commit` | 检查 Git 索引，提交时自动再执行。另用 `git diff --cached` 人工核对实际内容 |

[质量检查工作流](.github/workflows/ci.yml)在拉取请求、推送到 `main` 或手动触发时执行上述检查，不部署、不备份。检查失败时先在本地复现并修复。检查通过后仍需复核权限、隐私和交互效果。网页发布另按[发布流程](web/README.md#github-pages-部署)执行。

## 开源许可

Plan2Home 的通用代码采用 [GNU GPL 3.0](LICENSE.md)（`GPL-3.0-only`），包括网页查看器、通用工具脚本和自动化测试。

本许可不涵盖具体住宅的户型与机位数据、图纸、照片、模型或装修方案。第三方代码和素材遵循各自的许可证。

## 后续工作

按[版本路线](docs/roadmap.md)推进全屋布局。取得交付资料后优先核实墙面基准、层高、阳台边界和门窗位置，再修订模型。
