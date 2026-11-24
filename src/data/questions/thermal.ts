import type { QuestionTemplate } from '../../types/question';

/** 热学模块种子题 T12，内容与 docs/physics_seed_questions.md 保持一致。 */
export const thermalQuestions: readonly QuestionTemplate[] = [
  {
    id: 'T12',
    module: '热学',
    knowledgePoint: '热力学第一定律、内能变化、气体做功',
    title: '热力学第一定律：热量、功与内能',
    stem: '一定质量的理想气体从外界吸收 $100\\,\\mathrm{J}$ 的热量，同时气体对外界做功 $40\\,\\mathrm{J}$。该过程中气体内能的变化量为：',
    options: [
      { id: 'A', text: '增加 $140\\,\\mathrm{J}$' },
      { id: 'B', text: '增加 $60\\,\\mathrm{J}$' },
      { id: 'C', text: '减少 $60\\,\\mathrm{J}$' },
      { id: 'D', text: '减少 $140\\,\\mathrm{J}$' },
    ],
    correctOptionId: 'B',
    typicalWrongOptionId: 'A',
    typicalErrorNote: '把气体对外做功也算成内能增加，误将热量与做功数值相加。',
    errorTypes: ['direction_sign'],
    hints: [
      {
        level: 1,
        kind: 'concept',
        text: '先统一“吸热、放热、气体对外做功、外界对气体做功”的符号约定。',
      },
      {
        level: 2,
        kind: 'process',
        text: '气体吸热使内能倾向于增加，气体对外做功使内能倾向于减少。',
      },
      { level: 3, kind: 'formula', text: '按气体吸热为正、气体对外做功为正的约定，$\\Delta U=Q-W$。' },
    ],
    solutionSteps: [
      '采用符号约定：气体吸热 $Q>0$，气体对外做功 $W>0$。',
      '热力学第一定律写为 $\\Delta U=Q-W$。',
      '代入数据 $\\Delta U=100-40=60\\,\\mathrm{J}$。',
      '因此气体内能增加 $60\\,\\mathrm{J}$，所以选 B。',
    ],
    variantKind: 'numeric_parameterized',
    variantConstraints: [
      '明确使用“气体吸热为正、气体对外做功为正”的符号约定。',
      '若变式改为放热或外界对气体做功，必须同步修改题干、公式符号、答案和解析。',
      '结果为正时写“增加”，结果为负时写“减少”，不得只替换绝对值。',
    ],
  },
];
