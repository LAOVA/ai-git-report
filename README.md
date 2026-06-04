# GitDiary

GitDiary 是一个基于 Tauri + React 的桌面端 Git 报告生成工具。它可以扫描本地 Git 仓库，按日报或周报维度聚合提交记录，并通过配置好的 AI 模型生成 Markdown 报告。

## 功能概览

- 扫描一个或多个本地目录，自动识别 Git 仓库。
- 按指定日期生成日报，或按本周/上周生成周报。
- 维护多个 AI 模型配置，支持自定义 Base URL、API Key 和 Temperature。
- 自定义日报、周报 Prompt，支持从示例报告生成 Prompt 草稿。
- 查看运行日志，排查扫描与生成过程。
- 固定输出 Markdown，便于同步到文档系统或周报系统。

## 项目结构

```text
.
├─ gui/                  # Tauri + React 桌面应用
├─ docs/                 # 产品文档
└─ output/playwright/    # 页面截图与自动化截图产物
```

> 当前项目已不包含 CLI，所有主要能力都通过 `gui/` 桌面端使用。

## 快速开始

### 环境要求

- Node.js 18+
- Rust 与 Tauri 2 开发环境
- 可用的 AI 模型服务，例如 OpenAI 兼容接口或本地模型服务

### 安装依赖

```powershell
cd gui
npm install
```

### 前端预览

```powershell
cd gui
npm run dev -- --host 127.0.0.1
```

默认访问：

```text
http://127.0.0.1:1420/
```

### 启动桌面端

```powershell
cd gui
npm run tauri dev
```

## 使用流程

1. 打开“工作台设置”，配置模型、Prompt、输出目录和 Git 扫描规则。
2. 回到“报告生成”，添加一个或多个项目目录。
3. 点击“扫描仓库”，确认识别到的仓库列表。
4. 选择日报或周报，并设置日期或周期。
5. 点击“生成日报”或“生成周报”。
6. 在右侧查看输出路径和 Markdown 预览。
7. 如需排查问题，切换到“运行日志”查看过程记录。

## 页面说明

### 报告生成

报告生成页是主工作区，用于选择报告类型、项目目录、时间范围和仓库范围。右侧状态面板会同步展示当前模式、仓库选择和输出格式。

![报告生成页面](output/playwright/product-doc/01-report-page-full.png)

### 运行日志

运行日志页按日期查看实体日志文件，适合观察扫描、生成和模型调用过程。

![运行日志页面](output/playwright/product-doc/09-logs-page-full.png)

### 工作台设置

工作台设置页用于维护模型、Prompt、输出目录和 Git 扫描配置。模型管理采用显式的新建/编辑流程，避免长期展示复杂表单。

![工作台设置页面](output/playwright/product-doc/11-settings-page-full.png)

## 更多截图与文档

完整产品使用文档见：

```text
docs/product-usage.md
```

截图目录：

```text
output/playwright/product-doc
```

## 技术栈

- React 18
- Vite
- TypeScript
- Tauri 2
- Rust
- Tailwind CSS
