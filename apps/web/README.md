# web

工作区内的全栈 Web 应用，基于 React 19、TanStack Start、Vite 与 oRPC 构建。

## 常用命令

```bash
bun run dev          # 启动开发服务器（http://localhost:3001）
bun run build        # 构建 @pf-skills/api 与 Web 产物
bun run serve        # 预览生产构建产物
bun run check-types  # 执行 TypeScript 类型检查
bun run env:generate # 根据 .env.schema 重新生成 src/env.ts
```

> 也可在仓库根目录运行 `bun run dev:web` 单独启动本应用。

## 环境变量（Varlock）

- **声明与生成**：在 [`.env.schema`](./.env.schema) 中声明变量。根目录 `bun install` 会自动生成 `src/env.ts`；之后修改 `.env.schema` 需运行 `bun run env:generate`。
- **提交规范**：`.env.schema` 提交到 Git；真实密钥仅保存在本地 `.env`（已忽略）或部署平台中。
- **加载与读取**：[`bunfig.toml`](./bunfig.toml) 已关闭 Bun 默认 `.env` 加载（`env = false`），统一由 Varlock 注入；代码中统一从生成的 `ENV`（或 [`src/env.server.ts`](./src/env.server.ts)）读取。
- **独立脚本**：运行依赖 Varlock 的脚本时需在 `apps/web` 目录下执行；`env:generate` 仅生成类型文件，不注入环境变量值。

## 添加应用专属区块

跨应用复用的基础组件维护在 [`packages/ui`](../../packages/ui/README.md)。如仅需给 `apps/web` 添加专属页面区块（blocks），在当前目录运行 `bunx shadcn@latest add <block>` 即可。
