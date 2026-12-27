# Plan2Home

从一张平面图开始，用 Blender 按实际尺寸还原住宅，比较家具布局、装修材料和光照。后续计划支持在浏览器中逐房间漫游，对照不同方案。

**v0.0.1 · 项目初始化**　已建立目录、资料模板、协作规范和后续路线。当前没有真实户型、Blender 模型、渲染图或可运行的网页。

[项目路线](docs/roadmap.md) · [居住需求](docs/requirements.md) · [户型资料](house/README.md) · [装修参考](references/README.md) · [存储与恢复](docs/storage.md) · [协作约定](AGENTS.md)

## 从哪里开始

| 手头有什么 | 放在哪里 | 接下来做什么 |
| --- | --- | --- |
| 原始平面图或开发商图纸 | `house/floorplans/`、`house/cad/` | 保留原件，在 `house/annotations/` 的副本上标尺寸 |
| 尺寸、层高、现场照片 | `house/measurements/`、`house/photos/` | 按[资料说明](house/README.md)记录来源和待核对项 |
| 网上看到的一组图片 | `references/inbox/` | 可先不整理。选用时按房间建案例，写明喜欢的部分 |
| 对生活方式和收纳的要求 | [需求表](docs/requirements.md) | 分清必须满足、希望满足和可以舍弃的功能，私人细节放本地 |
| 选中的装修思路 | [方案模板](blender/designs/_template/design.md) | 记录参考案例编号、空间限制和需要对比的变化 |

第一步建议准备一张户型图和一条可核对的实际长度。缺少的尺寸可以留空。只有估算值的地方要保留标记。

## 项目地图

| 目录 | 用途 |
| --- | --- |
| [docs/](docs/) | 需求、路线、[设计决策](docs/decisions.md)、[建模规范](docs/modeling-rules.md)与存储策略 |
| [house/](house/) | 真实房屋的图纸、测量记录、现场照片和标注 |
| [references/](references/) | 装修灵感、图片来源、偏好及参考图与自家户型的差异 |
| [assets/](assets/) | 可复用的家具、家电、灯具、材质、纹理、环境光和授权记录 |
| [blender/](blender/) | 建筑主体、公共相机和灯光、独立装修方案、实验区 |
| [data/](data/) | 房间编号、家具规格、材料和预算的记录约定 |
| [scripts/](scripts/) | 预留 Blender 操作、导出、优化与批量渲染脚本目录 |
| [renders/](renders/) | 预览、最终效果图、方案对比、全景图和视频 |
| [exports/](exports/) | 导出模型、优化副本和纹理，可由源工程重新生成 |
| [web/](web/) | [网页浏览计划](web/README.md)和预留目录 |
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

下一阶段先核对图纸比例、层高和门窗信息。确认基准后再建立共用毛坯模型，逐步验证全屋布局、一个样板间和浏览器性能，最后扩展到多套全屋方案。每个阶段的完成条件见[版本路线](docs/roadmap.md)。
