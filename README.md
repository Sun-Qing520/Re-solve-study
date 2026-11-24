# 再会一题

面向高考物理备考生的错题复训 Web 应用。产品目标与约束见 [docs/product-spec.md](docs/product-spec.md)。

核心价值不是收藏错题，而是完成：错题记录 → 错因定位 → 针对性变式复训 → 延迟回测 → 掌握确认。

## 当前进度：第二阶段

已完成：项目骨架、题库数据结构、12 道种子题导入、题库静态校验、四视图应用外壳，以及闭环
「记录错题 → 错因自评 → 原题校正练习 → 当次复训通过 → 待回测」与浏览器本地持久化。

具体能力：

- 题模型详情内有「我曾做错这道题」入口：选择题模型、自己当时的错误选项（可填备注）后生成记录，初始状态为「待定位」；
  把正确选项当成错误选项会被表单拒绝，同一题模型重复录入需用户二次确认。
- 错因自评采用「学生自评 ＋ 基于典型误选的规则建议」，不是 AI 诊断。T02/T03/T08 有专门规则，
  其余题目直接复用题库里的 `typicalErrorNote`；确认后可修改错因，状态转为「待复训」。
- `/practice/:recordId` 做原题校正练习：提交前不显示答案与解析；答错保持「待复训」并可重做，
  提示按级解锁（默认只解锁第 1 级，第 2、3 级需主动点击）；答对转为「待回测」，
  文案仅为「当次复训通过，等待后续回测」，每次作答都会记录时间、选项、正误与已解锁提示级别。
- 错题本支持「全部 / 待定位 / 待复训 / 待回测」筛选（写入地址栏，可前进后退）；今日与学习记录只展示真实数据。

尚未实现（后续阶段）：参数化变式生成、1/3/7 天延迟回测调度、`mastered` 状态的达成路径、
AI 自动诊断、任意题目的知识点自动匹配、注册登录与云同步。通过复训的记录 `dueAt` 仍为 `null`，没有硬编码日期。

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
  types/       QuestionTemplate、错因编码、WrongQuestion 与练习尝试记录
  data/        种子题库 T01—T12、错因/状态/提示的中文标签
  lib/         纯函数与外部 store：题库校验、公式渲染、状态流转（reviewFlow）、
               规则建议（errorAdvice）、持久化（storage）、store、筛选统计（reviewStats）
  hooks/       useQuestionBank、useWrongQuestions（useSyncExternalStore）
  components/  导航、题目卡片、公式文本、演示数据标记、Modal / ConfirmDialog /
               RecordWrongDialog / DiagnosisDialog / Button
  pages/       今日、题模型库、错题本、学习记录、原题校正练习
```

测试：`src/lib/*.test.ts` 与 `src/data/questions.test.ts` 共 8 个文件 95 项，覆盖题库与公式校验、
错题状态流转、规则建议、持久化与损坏数据回退、store 变更和筛选统计。

## 题库数据

- 内容来源：[docs/physics_seed_questions.md](docs/physics_seed_questions.md)，题干、答案、典型误选与解析保持原文，不擅自改动。
- 全部为演示数据，界面与本文档均已明确标注。
- 结构定义见 [src/types/question.ts](src/types/question.ts)；校验规则见 [src/lib/questionValidation.ts](src/lib/questionValidation.ts)。
- 校验覆盖：题号恰好为 T01—T12；四选项且正确选项唯一；典型误选不等于正确答案；三级提示齐备且按考点/过程/公式排列、不直接报出选项；解析结论与正确答案一致；错因编码在六种之内；公式可被 KaTeX 渲染。
- 排版说明：题干中的时间区间写作 `$0\sim6\,\mathrm{s}$`（原文档为全角「～」），仅字符规范化，数值与含义不变。

## 数据持久化说明

错题记录、状态、提示解锁进度和练习尝试只保存在当前浏览器的 localStorage，key 带版本号：
`zai-hui-yi-ti/wrong-questions/v1`。读写全部集中在 [src/lib/storage.ts](src/lib/storage.ts) 与
[src/lib/wrongQuestionStore.ts](src/lib/wrongQuestionStore.ts)，组件不直接访问 storage。
结构不合法或版本不符时会安全回退（原数据备份到 `…v1.corrupt-backup`）并在错题本页给出可读提示，不会白屏。
错题本页提供「清空我的数据」，需二次确认，操作不可撤销。
清理浏览器数据会丢失全部记录，不会跨设备同步，也没有账号体系；题模型库的 12 道演示题不受影响。

## 状态规则

`needs_diagnosis → needs_practice → waiting_review → mastered`，阶段 2 实现到 `waiting_review`：

- 新录入错题 = `needs_diagnosis`；完成错因自评 = `needs_practice`；
- 当次复训答对 = `waiting_review`，答错保持 `needs_practice`；
- 当天答对只称「当次复训通过」，不称「已掌握」；
- 相邻回测间隔依次为 1、3、7 天，回测答对进入下一阶段、答错返回 `needs_practice` 并使 `recurrenceCount` 加一——
  这是当前产品规则，`mastered` 与回测调度留待第三阶段接入。
