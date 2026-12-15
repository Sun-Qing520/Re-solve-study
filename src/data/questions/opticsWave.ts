import type { QuestionTemplate } from '../../types/question';

/** 光学与波模块种子题 T21—T22，内容与 docs/physics_seed_questions.md 保持一致。 */
export const opticsWaveQuestions: readonly QuestionTemplate[] = [
  {
    id: 'T21',
    module: '光学与波',
    knowledgePoint: '机械波、波速波长周期、质点振动路程',
    title: '简谐横波：质点不随波迁移',
    stem: '一列简谐横波的波长为 $4\\,\\mathrm{m}$，周期为 $2\\,\\mathrm{s}$，振幅为 $0.05\\,\\mathrm{m}$。波速与某质点在 $5\\,\\mathrm{s}$ 内通过的路程分别为：',
    options: [
      { id: 'A', text: '$2\\,\\mathrm{m/s}$，$0.5\\,\\mathrm{m}$' },
      { id: 'B', text: '$2\\,\\mathrm{m/s}$，$10\\,\\mathrm{m}$' },
      { id: 'C', text: '$8\\,\\mathrm{m/s}$，$0.5\\,\\mathrm{m}$' },
      { id: 'D', text: '$2\\,\\mathrm{m/s}$，$0.4\\,\\mathrm{m}$' },
    ],
    correctOptionId: 'A',
    typicalWrongOptionId: 'B',
    typicalErrorNote: '把波传播的距离当成质点振动的路程，误以为质点随波一起迁移。',
    errorTypes: ['concept_confusion'],
    hints: [
      { level: 1, kind: 'concept', text: '波速由波长与周期决定；质点只在平衡位置附近振动，不随波迁移。' },
      { level: 2, kind: 'process', text: '质点路程按周期累加：一个周期通过 $4$ 倍振幅，半个周期通过 $2$ 倍振幅。' },
      { level: 3, kind: 'formula', text: '$v=\\frac{\\lambda}{T}$；时间为周期整数或半整数倍时，质点路程 $s=4A\\cdot\\frac{t}{T}$。' },
    ],
    solutionSteps: [
      '波速 $v=\\frac{\\lambda}{T}=\\frac{4}{2}=2\\,\\mathrm{m/s}$。',
      '$t=5\\,\\mathrm{s}=2.5T$。',
      '质点一个周期通过的路程为 $4A=4\\times0.05=0.2\\,\\mathrm{m}$，$2.5$ 个周期共 $s=2.5\\times0.2=0.5\\,\\mathrm{m}$。',
      '波传播的距离 $vt=10\\,\\mathrm{m}$ 不是质点路程，质点并不随波迁移。',
      '所以选 A。',
    ],
    variantKind: 'numeric_parameterized',
    variantConstraints: [
      '波长、周期、振幅必须为正，时间取周期的整数或半整数倍。',
      '同步重算 $v=\\lambda/T$ 与质点路程，区分波传播距离与质点路程。',
      '典型错误选项应保留“把波传播距离当成质点路程”的机制。',
    ],
  },
  {
    id: 'T22',
    module: '光学与波',
    knowledgePoint: '折射定律、全反射、临界角',
    title: '全反射：临界角与入射方向条件',
    stem: '某玻璃的折射率为 $2$，空气折射率近似为 $1$。关于光在该玻璃与空气界面发生全反射的临界角及条件，下列判断正确的是：',
    options: [
      { id: 'A', text: '$30^\\circ$，只有光从玻璃射向空气时才可能发生' },
      { id: 'B', text: '$30^\\circ$，光从空气射向玻璃时也可能发生' },
      { id: 'C', text: '$60^\\circ$，只有光从玻璃射向空气时才可能发生' },
      { id: 'D', text: '$60^\\circ$，光从空气射向玻璃时也可能发生' },
    ],
    correctOptionId: 'A',
    typicalWrongOptionId: 'B',
    typicalErrorNote: '临界角算对，却忽略全反射必须从光密介质射向光疏介质这一方向条件。',
    errorTypes: ['law_condition'],
    hints: [
      { level: 1, kind: 'concept', text: '全反射需要两个条件：从光密介质射向光疏介质，且入射角不小于临界角。' },
      { level: 2, kind: 'process', text: '先由折射率求临界角，再核对光的传播方向是否满足条件。' },
      { level: 3, kind: 'formula', text: '$\\sin C=\\frac{1}{n}$；只有光从光密介质射向光疏介质才可能全反射。' },
    ],
    solutionSteps: [
      '光从玻璃射向空气，$\\sin C=\\frac{1}{n}=\\frac{1}{2}$，临界角 $C=30^\\circ$。',
      '全反射要求光从光密介质（玻璃）射向光疏介质（空气），反向传播不可能发生全反射。',
      '因此临界角为 $30^\\circ$，且只有光从玻璃射向空气时才可能发生。',
      '所以选 A。',
    ],
    variantKind: 'numeric_parameterized',
    variantConstraints: [
      '折射率 $n>1$，按 $\\sin C=1/n$ 计算临界角，取便于开方的数值。',
      '必须明确光从光密介质射向光疏介质，选项覆盖角度与方向条件。',
      '典型错误选项应保留“忽略入射方向条件”的机制。',
    ],
  },
];