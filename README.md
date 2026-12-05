# pf-skills

基于 [Better-T-Stack](https://github.com/AmanVarshney01/create-better-t-stack) 搭建的 TypeScript Monorepo 全栈项目，使用 **Bun** 与 **Turborepo** 管理多包工作区，集成了 TanStack Start、oRPC、Fumadocs 文档站以及共享的 shadcn/ui 组件库。

## 快速开始

> 建议提前安装 [Bun](https://bun.sh/)（当前工作区使用 `bun@1.4.4`）。

1. 安装依赖（安装完成后会自动生成环境变量类型文件并初始化 Husky 钩子）：

```bash
bun install
```

2. 启动开发服务器：

```bash
bun run dev
```

启动后可访问：

- **Web 主应用**：<http://localhost:3001>
- **Fumadocs 文档站**：<http://localhost:4000>

如果只需要单独启动 Web 应用，可运行：

```bash
bun run dev:web
```

## 目录结构

```text
pf-skills/
├── apps/
│   ├── web/         # 全栈 Web 应用（React 19 + TanStack Start + Vite）
│   └── fumadocs/    # 文档站点（Astro + Fumadocs）
├── packages/
│   ├── api/         # 接口层与业务逻辑（oRPC + Zod + OpenAPI）
│   ├── ui/          # 共享 UI 组件库与全局样式（shadcn/ui + Base UI）
│   └── config/      # 共享 TypeScript 基础配置
├── biome.jsonc      # 全仓统一的代码检查与格式化配置（Ultracite + Biome）
└── turbo.json       # Turborepo 任务编排配置
```

## 技术栈

| 分类           | 技术选型                                                           |
| -------------- | ------------------------------------------------------------------ |
| 运行时与包管理 | Bun、Turborepo                                                     |
| 全栈 Web 框架  | React 19、TanStack Start、TanStack Router / Query、Tailwind CSS v4 |
| API 与数据校验 | oRPC（端到端类型安全 + OpenAPI）、Zod                              |
| 组件库         | shadcn/ui（Base UI 原语），统一维护在 `packages/ui`                |
| 文档站点       | Astro + Fumadocs（`apps/fumadocs`）                                |
| 环境变量管理   | Varlock（基于 `.env.schema` 生成强类型访问对象）                   |
| 代码质量       | Ultracite + Biome、Husky + lint-staged                             |

## 常用命令

| 命令                   | 说明                                                 |
| ---------------------- | ---------------------------------------------------- |
| `bun run dev`          | 并行启动工作区内所有应用的开发服务器                 |
| `bun run dev:web`      | 仅启动 `apps/web` 开发服务器                         |
| `bun run build`        | 构建所有应用与内部包                                 |
| `bun run check-types`  | 对全仓执行 TypeScript 类型检查                       |
| `bun run check`        | 使用 Ultracite / Biome 检查代码规范与格式            |
| `bun run fix`          | 使用 Ultracite / Biome 自动修复问题并格式化代码      |
| `bun run env:generate` | 根据 `apps/web/.env.schema` 重新生成环境变量类型文件 |
| `bun run prepare`      | 初始化 Husky Git 钩子                                |

## UI 组件定制

项目中的 React 应用通过 `@pf-skills/ui`（`packages/ui`）复用同一套 shadcn/ui 基础组件：

- **全局样式与设计变量**：编辑 `packages/ui/src/styles/globals.css`
- **共享基础组件**：维护在 `packages/ui/src/components/`
- **shadcn 配置与路径别名**：见 `packages/ui/components.json` 与 `apps/web/components.json`

### 添加新的共享组件

在**仓库根目录**执行：

```bash
bunx shadcn@latest add accordion dialog popover sheet table -c packages/ui
```

在业务代码中直接从 `@pf-skills/ui` 引入：

```tsx
import { Button } from "@pf-skills/ui/components/button";
```

### 添加单个应用专属区块

如果只需要给 `apps/web` 添加不跨应用复用的页面区块（blocks），切换到 `apps/web` 目录后运行 shadcn CLI 即可。

## 环境变量配置

本项目使用 [Varlock](https://varlock.dev/guides/monorepos/) 进行强类型环境变量管理：

- **声明与生成**：每个应用在各自目录的 `.env.schema` 中定义环境变量结构。执行 `bun install` 时会自动生成 `apps/web/src/env.ts`；之后每当修改 `.env.schema`，需手动运行 `bun run env:generate` 更新类型文件。
- **提交规范**：`.env.schema` 应提交到 Git；真实密钥只保留在被 `.gitignore` 忽略的本地 `.env` 文件或部署平台配置中，切勿提交到仓库。
- **读取方式**：业务代码中统一导入生成的 `ENV` 对象读取配置；若共享包需要外部配置或客户端实例，由应用层初始化后传入。
- **加载机制**：根目录 `bunfig.toml` 已显式关闭 Bun 默认的 `.env` 自动加载（`env = false`），统一交由框架集成或服务端入口通过 Varlock 加载。若使用 Node.js 环境部署，需一并打包 Varlock 及其依赖和应用对应的 `.env.schema`。
- **独立脚本说明**：运行依赖 Varlock 的独立命令行脚本时，请先进入所属应用目录，确保读取到该应用的 `.env.schema` 与环境变量文件。注意 `env:generate` 只负责生成 TypeScript 文件，不会为后续命令注入环境变量值。

## 代码规范与提交前检查

- 全仓统一使用根目录 [biome.jsonc](./biome.jsonc) 配置的 Ultracite + Biome 规则。
- 仓库已接入 **Husky + lint-staged**：执行 `git commit` 时会自动对暂存区中受支持的代码与配置文件运行 `bunx ultracite fix`，发现无法自动修复的错误时会拦截提交。
- 手动检查或修复全仓代码：

```bash
bun run check   # 仅检查，不修改文件
bun run fix     # 自动修复并格式化
```
