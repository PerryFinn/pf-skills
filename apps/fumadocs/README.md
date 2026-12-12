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
├── content/docs/         # 手写 MDX 页面和导航配置
├── src/
│   ├── components/       # 页面与 MDX 自定义组件（如 mdx.tsx）
│   ├── layouts/          # 页面布局
│   ├── lib/skills/       # 技能加载、正文处理和 Fumadocs 数据源
│   ├── pages/            # Astro 路由页面
│   └── styles/           # 样式文件
├── public/               # 静态资源
└── astro.config.mjs      # Astro 与 Fumadocs 集成配置
```

## 技能页面

直接编辑仓库根目录的 `skills/<slug>/SKILL.md`、`references/` 或 `agents/openai.yaml`。开发服务器会监听这些文件，构建时也会重新扫描。新增或删除技能时无需维护对应的 MDX 文件或导航列表。

1. [Astro 加载器](./src/lib/skills/loader.ts) 调用 `@pf-skills/skills` 解析每个技能，将记录放入 `skills` 内容集合。
2. [技能数据源](./src/lib/skills/source.ts) 将集合映射为目录页和详情页。[正文处理](./src/lib/skills/markdown.ts) 负责参考文档、标题层级与相对链接。
3. [编译模块](./src/lib/skills/compile.ts) 为每一页生成渲染树、目录、搜索数据和 Markdown。[站点数据源](./src/lib/source.ts) 将技能页面与手写文档合并。
4. 编译时，同一页中标签名和属性都相同的节点共用一份标签数据。[正文组件](./src/components/skill-body.tsx) 用这些数据还原正文，支持参考文档折叠和代码块标签切换。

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
