# 再会一题

面向高考物理备考生的错题复训 Web 应用。产品目标与约束见 [docs/product-spec.md](docs/product-spec.md)。

核心价值不是收藏错题，而是完成：错题记录 → 错因定位 → 针对性变式复训 → 延迟回测 → 掌握确认。

## 当前进度：第三阶段

已完成：项目骨架、题库数据结构、12 道种子题导入、题库静态校验、四视图应用外壳、
「记录错题 → 错因自评 → 原题校正练习 → 当次复训通过」闭环，以及本阶段接入的
**1、3、7 天延迟回测调度、今日回测视图、学习记录统计与演示数据**。

具体能力：

- 题模型详情内有「我曾做错这道题」入口：选择题模型、自己当时的错误选项（可填备注）后生成记录，初始状态为「待定位」；
  把正确选项当成错误选项会被表单拒绝，同一题模型重复录入需用户二次确认。
- 错因自评采用「学生自评 ＋ 基于典型误选的规则建议」，不是 AI 诊断。T02/T03/T08 有专门规则，
  其余题目直接复用题库里的 `typicalErrorNote`；确认后可修改错因，状态转为「待复训」。
- `/practice/:recordId` 同一个页面承担两种模式：`needs_practice` 为**原题校正练习**（提交前不显示答案与解析，
  答错可重做并按级解锁提示），`waiting_review` 为**延迟回测**（不提供提示）。
  回测未到期时选项禁用、没有提交按钮，只显示实际安排时间；到期或逾期才允许作答。
- 回测调度：复训通过后排 `+1 天`，第 1 次回测通过排 `+3 天`，第 2 次通过排 `+7 天`，
  第 3 次通过转 `mastered`；任意阶段答错退回 `needs_practice`、`reviewStage` 归零、`dueAt` 清空、
  `recurrenceCount` 加一，历史尝试全部保留，重新复训通过后从 `+1 天` 的第一次回测重新开始。
- 今日页按同一份记录统计「今日到期 / 逾期未回测 / 待定位 / 待复训 / 待回测 / 已掌握」，
  到期与逾期给出真实「开始回测」入口，未到期只列时间；`dueAt <= 当前时间` 即为可回测。
- 学习记录给出各状态条数、总复训次数、总回测次数、回测通过率（只算 review 类型，
  没有回测时显示「暂无回测」而不是 0%）、错误复发次数，以及每道题最近一次尝试记录（标注复训/回测）。
- 错题本支持「全部 / 待定位 / 待复训 / 待回测 / 已掌握」筛选（写入地址栏，可前进后退），
  每条记录显示回测安排与复发次数。

尚未实现（后续阶段）：参数化变式生成、AI 自动诊断、任意题目的知识点自动匹配、注册登录与云同步。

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
  types/       QuestionTemplate、错因编码、WrongQuestion 与练习/回测尝试记录（含 kind）
  data/        种子题库 T01—T12、错因/状态/提示的中文标签、演示数据构造器 demoRecords
  lib/         纯函数与外部 store：题库校验、公式渲染、状态流转（reviewFlow）、
               回测调度（reviewSchedule）、规则建议（errorAdvice）、持久化与迁移（storage）、
               store、筛选与统计（reviewStats）
  hooks/       useQuestionBank、useWrongQuestions（useSyncExternalStore）
  components/  导航、题目卡片、公式文本、演示数据标记、Modal / ConfirmDialog /
               RecordWrongDialog / DiagnosisDialog / Button
  pages/       今日、题模型库、错题本、学习记录、练习与回测
```

测试：`src/lib/*.test.ts` 与 `src/data/*.test.ts` 共 10 个文件 180 项，覆盖题库与公式校验、
错题状态流转、1/3/7 天回测调度（固定时间断言到期、间隔、阶段推进、答错重置与复发）、
持久化与损坏数据回退、第二阶段数据迁移、store 变更、筛选统计和演示数据结构。
调度与统计的纯函数都要求显式传入 `now`，测试用固定时间而非系统时间。

## 题库数据

- 内容来源：[docs/physics_seed_questions.md](docs/physics_seed_questions.md)，题干、答案、典型误选与解析保持原文，不擅自改动。
- 全部为演示数据，界面与本文档均已明确标注。
- 结构定义见 [src/types/question.ts](src/types/question.ts)；校验规则见 [src/lib/questionValidation.ts](src/lib/questionValidation.ts)。
- 校验覆盖：题号恰好为 T01—T12；四选项且正确选项唯一；典型误选不等于正确答案；三级提示齐备且按考点/过程/公式排列、不直接报出选项；解析结论与正确答案一致；错因编码在六种之内；公式可被 KaTeX 渲染。
- 排版说明：题干中的时间区间写作 `$0\sim6\,\mathrm{s}$`（原文档为全角「～」），仅字符规范化，数值与含义不变。

## 数据持久化说明

错题记录、状态、提示解锁进度和复训/回测尝试只保存在当前浏览器的 localStorage，key 带版本号：
`zai-hui-yi-ti/wrong-questions/v2`。读写全部集中在 [src/lib/storage.ts](src/lib/storage.ts) 与
[src/lib/wrongQuestionStore.ts](src/lib/wrongQuestionStore.ts)，组件不直接访问 storage。

- 第二阶段数据迁移：首次读取时若只有旧 key `…/v1`，会逐条迁移为 v2 结构并写回新 key，
  旧 key 仅在写入成功后删除。迁移不清空、不丢弃记录：`waiting_review` 且 `dueAt` 为空的记录按
  `updatedAt`（缺失时退回 `createdAt`）补排 `+1 天` 的第一次回测，两者都不可解析时保持 `dueAt` 为 `null`；
  旧尝试记录缺少 `kind` 字段时按 `practice` 处理，`kind` 取值非法则整条记录跳过并计数提示。
  迁移结果在错题本页以提示条说明，不静默改写。
- 结构不合法或版本不符时会安全回退（原数据备份到 `….corrupt-backup`）并在错题本页给出可读提示，不会白屏。
- 错题本页的「恢复空白数据」会连同旧 key 与备份 key 一并删除，需二次确认，操作不可撤销。

清理浏览器数据会丢失全部记录，不会跨设备同步，也没有账号体系；题模型库的 12 道演示题不受影响。

## 演示数据

错题本页的「载入演示数据」写入 8 条备注均以「演示数据：」开头的记录，覆盖待定位、待复训、
今日到期、逾期未回测、未到期、已掌握、回测答错复发（`recurrenceCount > 0`）以及一条
`reviewStage` 为 2 且已到期的记录（答对即可看到「已掌握」）。
这些记录由 [src/data/demoRecords.ts](src/data/demoRecords.ts) 按当前时间锚点、
调用与真实操作相同的 `reviewFlow` 纯函数推演得到，因此回测时间与状态一定自洽；
载入会覆盖现有记录，必须先二次确认，且随时可用「恢复空白数据」清除。演示数据不代表真实学习成果。

## 状态规则

`needs_diagnosis → needs_practice → waiting_review → mastered`：

- 新录入错题 = `needs_diagnosis`；完成错因自评 = `needs_practice`；
- 当次复训答对 = `waiting_review`（`reviewStage = 0`，`dueAt = 通过时间 + 1 天`），答错保持 `needs_practice`；
- 待回测阶段：`reviewStage` 0/1/2 依次对应 1、3、7 天后的第 1/2/3 次回测；答对进入下一阶段，
  第 3 次（`reviewStage = 2`）答对后 = `mastered` 并清空 `dueAt`；
- 任意阶段回测答错 = 返回 `needs_practice`，`reviewStage` 归零、`dueAt` 清空、`recurrenceCount` 加一，
  尝试记录完整保留，重新复训通过后从 `+1 天` 的第一次回测重新开始；
- 当天答对只称「当次复训通过」，完成全部三次回测才称「已掌握」；
- 相邻回测间隔 1、3、7 天是当前产品规则，界面与本文档均已说明。
