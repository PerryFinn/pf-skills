# fumadocs

本项目是工作区内的文档站点，基于 [Astro](https://astro.build/) 与 [Fumadocs](https://fumadocs.dev/)（`@fumadocs/astro`）构建。

## 快速开始

在**仓库根目录**安装好依赖后，可以通过以下任一方式启动文档站开发服务器（默认监听 <http://localhost:4000>）：

```bash
# 在当前目录（apps/fumadocs）运行
bun run dev

# 或在仓库根目录运行
bun run --filter fumadocs dev
```

## 目录说明

```text
apps/fumadocs/
├── content/docs/         # 文档源文件（Markdown / MDX）
├── src/
│   ├── components/       # 页面与 MDX 自定义组件（如 mdx.tsx）
│   ├── layouts/          # 页面布局
│   ├── lib/              # 文档数据源与辅助方法
│   ├── pages/            # Astro 路由页面
│   └── styles/           # 样式文件
├── public/               # 静态资源
└── astro.config.mjs      # Astro 与 Fumadocs 集成配置
```

## 常用命令

以下命令在 `apps/fumadocs` 目录下运行（也可在仓库根目录通过 `bun run --filter fumadocs <命令>` 执行）：

| 命令                  | 说明                                                                  |
| --------------------- | --------------------------------------------------------------------- |
| `bun run dev`         | 启动本地开发服务器（端口 `4000`）                                     |
| `bun run build`       | 构建生产版本                                                          |
| `bun run preview`     | 本地预览生产构建产物                                                  |
| `bun run types:check` | 同步 Astro 类型并执行 TypeScript 检查（`astro sync && tsc --noEmit`） |
| `bun run lint`        | 使用根目录 [biome.jsonc](../../biome.jsonc) 检查代码规范              |
| `bun run format`      | 使用根目录 [biome.jsonc](../../biome.jsonc) 格式化代码                |
