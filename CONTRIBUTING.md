# 贡献指南（Contributing）

欢迎向 **再解（Re-solve）** 贡献代码、物理题模型、变式生成器、勘误或文档改进！

## 开发环境

- Node.js 22+（与 CI 环境一致）

```bash
npm ci           # 安装依赖
npm run dev      # 启动本地开发服务器
npm run typecheck # TypeScript 类型检查
npm test         # 运行全量单元测试与题库/变式校验
npm run build    # 生产构建
```

## 物理题与变式开发约定

1. **物理严谨性优先**：每道题只能有唯一正确答案；数值、单位与物理规律必须经独立公式交叉验算，不允许用随机改数伪装变式。
2. **公式规范**：数学与物理公式使用 LaTeX 语法交由 KaTeX 渲染，并通过 `findMathIssues` 校验，避免裸露源码。
3. **测试完备**：新增题模型、变式生成器或核心状态流转逻辑时，必须补充对应的 Vitest 单元测试，并确保 `npm run typecheck`、`npm test`、`npm run build` 全部通过。

## 提交与 Pull Request 规范

- 请遵循**原子化提交（Atomic Commits）**与 **Conventional Commits** 规范，按职责拆分为清晰、可单独审查的小提交：
  - `feat(scope): ...` 新功能
  - `fix(scope): ...` 缺陷修复或物理勘误
  - `refactor(scope): ...` 重构
  - `perf(scope): ...` 性能优化
  - `docs: ...` 文档更新
  - `ci: ...` / `chore: ...` 工程与构建配置
- 提交 PR 前请确认本地已通过全部测试与生产构建，并在 PR 描述中填写变更要点与验证方式。
