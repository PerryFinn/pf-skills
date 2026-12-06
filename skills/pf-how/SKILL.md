---
name: pf-how
description: 用于回答“X 是如何工作的”、修改前的代码走查，以及代码放置位置 / 归属 / 分层问题（“这应该放在哪”、“哪个包负责这个”、“这是否属于正确的分层”）。解释子系统架构、运行时流程和上手心智模型。如要了解设计动机，请使用 pf-why。
disable-model-invocation: true
---

# 原理与架构走查

探索代码库，回答“X 是如何工作的？”这类问题。

如果范围不明确，先说明你的理解再进行探索。用户可以随时纠正方向。

## 1. 解释

启动一个只读的通用子 Agent，在单次执行中完成探索与解释：在 Cursor 中使用带有 `subagent_type: generalPurpose` 和 `readonly: true` 的 `Task`，在 Claude Code 中使用 `Agent`（`subagent_type: general-purpose`），在 OpenCode 中使用 `task`（`subagent_type: general`），在 Codex 中使用 `spawn_agent`。如果你的运行环境没有子 Agent 工具（例如未装扩展的 Pi），就由你自己完成探索与撰写。将用户的问题和以下简报交给它：

> 你正在为一名资深工程师撰写架构说明。请探索代码库并写出一份说明，使不熟悉这一领域的资深工程师读完后能够建立扎实的心智模型。他们应当对架构有足够清晰的理解，从而可以有把握地开始在其中开展工作。你对代码库只有只读权限。

## 2. 呈现

呈现子 Agent 的输出。为了清晰表达或结合当前对话上下文做轻微编辑是可以的，但不要进行大幅重写。
