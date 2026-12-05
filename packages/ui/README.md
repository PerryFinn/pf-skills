# @pf-skills/ui

工作区共享的 React UI 组件库，基于 shadcn/ui（Base UI 原语，`base-lyra` 风格）与 Tailwind CSS v4。

## 入口与结构

- `src/components/`：共享基础组件（导出为 `@pf-skills/ui/components/*`）
- `src/styles/globals.css`：全局样式与设计变量（导出为 `@pf-skills/ui/globals.css`）
- `src/hooks/`、`src/lib/`：共享 Hooks 与工具函数
- [`components.json`](./components.json)：shadcn CLI 配置与路径别名

## 添加共享组件

在**仓库根目录**执行：

```bash
bunx shadcn@latest add accordion dialog popover sheet table -c packages/ui
```

在应用代码中直接引入：

```tsx
import { Button } from "@pf-skills/ui/components/button";
```
