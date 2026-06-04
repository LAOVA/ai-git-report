# GitDiary 产品使用文档

GitDiary 是一个面向多仓库 Git 工作流的报告生成工具。用户可以在统一界面中选择项目目录、扫描 Git 仓库，并按日报或周报维度生成 Markdown 报告；同时也可以查看运行日志、维护模型配置、调整 Prompt 与输出策略。

> 本文档截图基于 Vite 前端预览环境生成，并通过 Tauri API mock 展示完整页面状态。真实桌面运行时请使用 `npm run tauri dev` 启动，以连接 Rust/Tauri 后端能力。

## 启动方式

进入 GUI 项目目录：

```powershell
cd E:\project\ai-git-report\gui
npm run dev -- --host 127.0.0.1
```

浏览器访问：

```text
http://127.0.0.1:1420/
```

完整桌面应用调试：

```powershell
cd E:\project\ai-git-report\gui
npm run tauri dev
```

## 整体布局

应用采用左侧导航、顶部状态栏、右侧内容区的工作台布局。

![报告生成页面](../output/playwright/product-doc/01-report-page-full.png)

### 顶部栏

顶部栏展示产品名称、定位说明、当前目录状态和仓库扫描状态。

![顶部栏](../output/playwright/product-doc/02-top-bar.png)

### 侧边导航

左侧导航包含三个入口：

- 报告生成：选择目录、扫描仓库并生成报告。
- 运行日志：查看历史日志和实时追加记录。
- 工作台设置：维护模型、Prompt、输出和 Git 扫描配置。

![侧边导航](../output/playwright/product-doc/03-sidebar-nav.png)

## 报告生成

报告生成页是核心工作区，支持日报、周报和预留的月报入口。

### 输入与执行

在“输入与执行”区域完成报告参数配置：

- 选择报告类型：日报、周报或月报。
- 添加项目目录：可手动输入路径，也可通过“选择目录”添加。
- 设置日期或周期：日报选择目标日期，周报选择周偏移。
- 扫描仓库：从项目目录中发现 Git 仓库。
- 生成报告：基于选中仓库生成 Markdown 报告。

![报告输入区](../output/playwright/product-doc/04-report-input-panel.png)

### 报告状态面板

右侧状态面板展示当前报告模式、时间范围、仓库选择状态和输出格式。

![日报状态面板](../output/playwright/product-doc/05-report-status-panel.png)

### 生成结果区

报告生成成功后，右侧下方会展示输出路径和最近一次 Markdown 预览。未生成前显示空状态。

![生成结果空状态](../output/playwright/product-doc/06-report-result-empty.png)

### 周报模式

切换到周报后，时间参数变为周偏移，可选择本周、上周或下周。

![周报模式](../output/playwright/product-doc/07-report-weekly-mode.png)

### 月报模式

月报入口当前为预留状态，页面会显示月报参数位置，但不会触发实际生成。

![月报模式](../output/playwright/product-doc/08-report-monthly-mode.png)

## 运行日志

运行日志页用于查看实体日志文件和历史运行记录。页面会按日期列出日志文件，并支持刷新当前日志内容。

![运行日志页面](../output/playwright/product-doc/09-logs-page-full.png)

### 日志文件面板

日志面板包含日期选择、刷新按钮和日志内容区域。执行扫描或生成报告时，相关运行记录会逐步追加到这里。

![日志文件面板](../output/playwright/product-doc/10-logs-panel.png)

## 工作台设置

工作台设置页用于维护影响报告生成质量和输出位置的全局配置。

![工作台设置页面](../output/playwright/product-doc/11-settings-page-full.png)

### 模型设置

模型设置默认展示当前模型。用户可以：

- 切换当前模型。
- 新建模型配置。
- 编辑当前模型配置。
- 删除当前模型。
- 测试当前模型连接。

![模型设置](../output/playwright/product-doc/12-settings-model-panel.png)

点击“新建”后，会展开模型编辑表单。厂商名称支持输入或复用已有厂商；已有厂商会复用 Base URL，新厂商可以自定义 Base URL。

![模型编辑表单](../output/playwright/product-doc/17-settings-model-editor.png)

### Prompt 设置

Prompt 设置用于维护日报和周报的生成提示词。用户可以上传示例报告并生成 Prompt 草稿，也可以手动编辑日报 Prompt 和周报 Prompt。

![Prompt 设置](../output/playwright/product-doc/13-settings-prompt-panel.png)

### 输出设置

输出设置用于定义 Markdown 报告保存目录。

![输出设置](../output/playwright/product-doc/14-settings-output-panel.png)

### Git 设置

Git 设置用于控制仓库扫描和提交提取行为：

- 最大扫描深度。
- 最大提取提交数。
- 是否排除合并提交。

![Git 设置](../output/playwright/product-doc/15-settings-git-panel.png)

### 保存设置

右侧说明面板总结模型管理规则，并提供“保存全部设置”入口。

![保存设置](../output/playwright/product-doc/16-settings-save-panel.png)

## 推荐使用流程

1. 在“工作台设置”中确认模型、Prompt、输出目录和 Git 扫描规则。
2. 回到“报告生成”，添加一个或多个项目目录。
3. 点击“扫描仓库”，确认仓库列表。
4. 选择日报或周报，并设置日期或周期。
5. 点击“生成日报”或“生成周报”。
6. 在右侧查看输出路径和 Markdown 预览。
7. 如需排查生成过程，切换到“运行日志”查看记录。

