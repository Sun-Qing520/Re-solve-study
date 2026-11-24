# 再会一题

面向高考物理备考生的错题复训 Web 应用。产品目标与约束见 [docs/product-spec.md](docs/product-spec.md)。

核心价值不是收藏错题，而是完成：错题记录 → 错因定位 → 针对性变式复训 → 延迟回测 → 掌握确认。

## 当前进度：第一阶段

已完成：项目骨架、题库数据结构、12 道种子题导入、题库静态校验、四视图应用外壳。

尚未开始（后续阶段）：错题录入与错因定位、变式练习与即时反馈、1/3/7 天回测调度、学习记录与掌握状态流转、localStorage 持久化写入。因此「错题本」「学习记录」「今日」当前只显示真实的基础状态。

## 技术栈

React 19 + TypeScript + Vite + Tailwind CSS v4 + Vitest，路由使用 HashRouter（保证静态部署后刷新不 404），数学公式用 KaTeX 渲染。首版不依赖后端与外部 API。

## 命令

```bash
npm install      # 安装依赖
npm run dev      # 本地开发
npm test         # 题库校验与单元测试
npm run build    # 类型检查 + 生产构建（输出 dist/）
npm run preview  # 预览生产构建
```

## 目录结构

```
src/
  types/       QuestionTemplate、错因编码等数据结构定义
  data/        种子题库 T01—T12、错因与提示的中文标签
  lib/         纯函数：公式分段与 KaTeX 校验、题库静态校验
  hooks/       题库读取（模块计数等派生数据）
  components/  导航、题目卡片、公式文本渲染、演示数据标记
  pages/       今日、题模型库、错题本、学习记录
```

## 题库数据

- 内容来源：[docs/physics_seed_questions.md](docs/physics_seed_questions.md)，题干、答案、典型误选与解析保持原文，不擅自改动。
- 全部为演示数据，界面与本文档均已明确标注。
- 结构定义见 [src/types/question.ts](src/types/question.ts)；校验规则见 [src/lib/questionValidation.ts](src/lib/questionValidation.ts)。
- 校验覆盖：题号恰好为 T01—T12；四选项且正确选项唯一；典型误选不等于正确答案；三级提示齐备且按考点/过程/公式排列、不直接报出选项；解析结论与正确答案一致；错因编码在六种之内；公式可被 KaTeX 渲染。
- 排版说明：题干中的时间区间写作 `$0\sim6\,\mathrm{s}$`（原文档为全角「～」），仅字符规范化，数值与含义不变。

## 数据持久化说明

错题与学习记录将保存在当前浏览器的 localStorage 中：清理浏览器数据会丢失记录，不会跨设备同步，也没有账号体系。

## 状态规则（供后续阶段实现）

`needs_diagnosis → needs_practice → waiting_review → mastered`；相邻回测间隔依次为 1、3、7 天，这是当前产品规则。当天变式答对只称为「当次复训通过」，不称为「已掌握」。
