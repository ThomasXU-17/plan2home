# Plan2Home

从一张平面图开始，用 Blender 按实际尺寸还原住宅，在浏览器中逐房间漫游，后续比较家具布局、装修材料和光照。

**v0.0.3 · [打开毛坯房三维漫游](https://thomasxu-17.github.io/plan2home/)**　直接浏览自家户型。用顶部切换全屋鸟瞰、平面俯视和室内漫游。点击房间标签或左侧机位，拖动环顾，按 W A S D 行走，按 Esc 返回。左下角可测帧率。

公开版用网页代码生成 v0.0.2 的轻量户型，含 12 个空间和 12 个机位。网页源码可还原布局与暂定尺寸，原始图纸、测量记录、Blender 工程和导出模型保留在本机。房屋尚未交付，沿用图纸与估算值，不能用于施工。

已在 GitHub Pages 上用桌面 Chrome 验证。5 个首屏文件的压缩响应正文合计约 154 kB，切换机位无需下载模型。Windows 本机双击 [web/start.cmd](web/start.cmd) 可预览。首次安装、两种构建方式、性能记录和发布流程见[网页说明](web/README.md)。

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
git config --local core.hooksPath .githooks
git status --short --branch
```

- GitHub 同步选定的小型文本与目录骨架。工程、图片、模型、渲染输出和私人资料默认留在本地。**不使用 Git LFS**。
- 提交检查按暂存内容拦截被忽略的文件及单个超过 5 MiB 的文件。每个新克隆需单独启用。日常改动先用 `git diff --cached` 核对。
- 重要里程碑由项目负责人**明确提出备份时**再上传到 ModelScope 数据集 `yiwenhao/plan2home`。提交、打标签和推送都不会启动备份。
- Git 克隆无法恢复未入库的大文件。只有已经备份的版本才能按[恢复流程](docs/storage.md#恢复与校验)补齐对应资产。

## 后续工作

按[版本路线](docs/roadmap.md)推进全屋布局。取得交付资料后优先核实墙面基准、层高、阳台边界和门窗位置，再修订模型。
