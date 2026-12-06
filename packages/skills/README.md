# @pf-skills/skills

工作区内部共享的 Agent Skills 数据、解析、校验、跨端策略同步与文档生成层。根目录 [`skills/`](../../skills) 保持为唯一事实源（SSOT），本包负责将其转化为类型安全的共享数据与工程校验能力，供 `packages/api`、`apps/web` 与 `apps/fumadocs` 复用。

## 导出入口

| 导出路径 | 运行环境 | 说明 |
| --- | --- | --- |
| `@pf-skills/skills/schema` | 浏览器 / 服务端 | Zod v4 Schema、常量与 TypeScript 类型 |
| `@pf-skills/skills/catalog` | 浏览器 / 服务端 | 构建期生成的运行时安全技能快照与查询函数（零 FS 依赖） |
| `@pf-skills/skills/catalog.json` | 浏览器 / 服务端 | 确定性生成的原始 JSON 快照 |
| `@pf-skills/skills/catalog-query` | 浏览器 / 服务端 | 技能过滤、搜索与摘要投影纯函数 |
| `@pf-skills/skills/parser` | 浏览器 / 服务端 | `SKILL.md` Frontmatter、YAML、标题锚点与相对链接纯解析器 |
| `@pf-skills/skills/loader` | 仅 Node / Bun | 扫描根目录 `skills/` 并计算内容哈希 |
| `@pf-skills/skills/codex-policy` | 仅 Node / Bun | 参考 `mirror-assets/codex-policy.py`，同步与校验 `agents/openai.yaml` 的调用策略 |
| `@pf-skills/skills/validator` | 仅 Node / Bun | 命名规范、Frontmatter、资源路径、内部链接与根 `README.md` 漂移校验 |
| `@pf-skills/skills/generate-catalog` | 仅 Node / Bun | 生成 `dist/catalog.{json,js,d.ts}` 快照 |
| `@pf-skills/skills/generate-fumadocs` | 仅 Node / Bun | 将 `skills/` 同步生成为 `apps/fumadocs/content/docs/skills/*.mdx` |

## 常用命令

在仓库根目录执行：

```bash
bun run skills:check          # 全量校验（命名/Schema/链接/Codex Policy/README 漂移/Fumadocs 漂移）
bun run skills:sync-policy    # 根据 SKILL.md 的 disable-model-invocation 无损同步 agents/openai.yaml
bun run skills:generate       # 重新生成 dist/catalog.{json,js,d.ts}
bun run skills:docs           # 同步生成技能页面，清理带生成标记的旧页面
bun run skills:test           # 运行单元测试
```

如需一并将历史迁移注释统一替换为本仓托管注释，可在当前包或根目录运行：

```bash
bun ./packages/skills/src/cli.ts sync-policy --write --normalize-headers
```
