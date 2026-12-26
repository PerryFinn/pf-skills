# pf-skills

个人维护的 Agent Skills 集合，并附带基于 Bun + Turborepo 的 Web 与文档站工作区。

## 安装使用

```bash
npx skills add PerryFinn/pf-skills
```

也可直接按需复制 `skills/<skill-name>` 到本地的 Agent skills 目录。

## 技能列表

| 技能 | 用途 |
| --- | --- |
| [`pf-bro`](./skills/pf-bro/SKILL.md) | 用直白自然的人话重述上一条回复，去掉术语和行话 |
| [`pf-cap`](./skills/pf-cap/SKILL.md) | 按变更目的拆分并撰写 Git 提交，支持仅提交、仅推送或提交并推送 |
| [`pf-database-architect`](./skills/pf-database-architect/SKILL.md) | 设计和审查数据库表结构、多租户隔离（RLS）及 PostgreSQL 在线迁移编写与验证 |
| [`pf-external-issue-report`](./skills/pf-external-issue-report/SKILL.md) | 将问题触发条件与排查证据整理为精简、脱敏、可转交第三方处理的 Markdown 报告 |
| [`pf-go-better`](./skills/pf-go-better/SKILL.md) | 围绕当前项目执行一轮并行打磨：按体验摩擦清单派发子 Agent 在独立 worktree 修复并逐个合并 |
| [`pf-how`](./skills/pf-how/SKILL.md) | 探索代码库，从架构、运行流程和模块归属角度解释某项机制如何工作 |
| [`pf-opt-doc-report`](./skills/pf-opt-doc-report/SKILL.md) | 将已完成的工程优化沉淀为包含背景、问题分析、方案取舍与量化效果的技术文档 |
| [`pf-prune-tests`](./skills/pf-prune-tests/SKILL.md) | 识别并清理未验证实际预期行为、重复覆盖或过度依赖实现细节的测试 |
| [`pf-publish-x-article`](./skills/pf-publish-x-article/SKILL.md) | 默认用内置浏览器将 Open Artifacts 文档、Markdown 或网页排成 X Article 草稿，仅在明确要求时正式发布 |
| [`pf-reframe`](./skills/pf-reframe/SKILL.md) | 为正在构建的系统提炼领域专家术语、引入相邻领域类比并重写需求描述 |
| [`pf-sharpen`](./skills/pf-sharpen/SKILL.md) | 从专家视角深化任务深度与原始输入来源，并重写提示词 |
| [`pf-technical-writing`](./skills/pf-technical-writing/SKILL.md) | 分层技术写作规范（Diátaxis、Google 开发者风格、STE、Global English），用于文档、RFC、PR 与提交信息 |
| [`pf-unslop`](./skills/pf-unslop/SKILL.md) | 扫描并清除文本中的 AI 写作腔、套话与格式痕迹 |
| [`pf-what-is-this`](./skills/pf-what-is-this/SKILL.md) | 生成以 SVG 大图为主、文字精简的独立 HTML 页面，通俗图解任意概念或系统 |
| [`pf-why`](./skills/pf-why/SKILL.md) | 从 Git 提交历史与 PR 讨论中还原设计动机、权衡取舍与演进原因 |

## 目录结构

```text
pf-skills/
├── skills/        # 通用 Agent Skills
├── apps/
│   ├── web/       # Web 应用（TanStack Start）
│   └── fumadocs/  # 文档站（Astro + Fumadocs）
└── packages/      # 共享包（api / skills / ui / config）
```

## 本地开发

> 需要 [Bun](https://bun.sh/)（工作区版本 `bun@1.4.4`）。

```bash
bun install        # 安装依赖并生成环境变量类型
bun run dev        # 启动开发服务（Web: :3001 / Docs: :4000）
bun run check      # 代码检查（bun run fix 自动修复）
bun run skills:check # 校验技能、Codex 策略与 README 技能列表
bun run skills:test  # 测试技能解析和文档加载
bun run build      # 构建全仓
```

文档站直接读取 `skills/`。新增或修改技能时无需同步 MDX 文件，详见[技能页面的加载流程](./apps/fumadocs/README.md#技能页面)。
