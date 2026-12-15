import type { QuestionTemplate } from '../../types/question';

/** 近代物理模块种子题 T23—T24，内容与 docs/physics_seed_questions.md 保持一致。 */
export const modernPhysicsQuestions: readonly QuestionTemplate[] = [
  {
    id: 'T23',
    module: '近代物理',
    knowledgePoint: '光电效应方程、最大初动能、遏止电压',
    title: '光电效应：最大初动能与光强无关',
    stem: '用光子能量为 $5\\,\\mathrm{eV}$ 的光照射某金属，该金属的逸出功为 $2\\,\\mathrm{eV}$。逸出光电子的最大初动能与遏止电压分别为：',
    options: [
      { id: 'A', text: '$3\\,\\mathrm{eV}$，$3\\,\\mathrm{V}$' },
      { id: 'B', text: '$7\\,\\mathrm{eV}$，$7\\,\\mathrm{V}$' },
      { id: 'C', text: '$2\\,\\mathrm{eV}$，$2\\,\\mathrm{V}$' },
      { id: 'D', text: '$5\\,\\mathrm{eV}$，$5\\,\\mathrm{V}$' },
    ],
    correctOptionId: 'A',
    typicalWrongOptionId: 'B',
    typicalErrorNote: '把光电效应方程误用成加法，将逸出功与光子能量相加而不是相减。',
    errorTypes: ['calculation'],
    hints: [
      { level: 1, kind: 'concept', text: '最大初动能只取决于入射光子频率与逸出功，与光强无关。' },
      { level: 2, kind: 'process', text: '先由光电效应方程求最大初动能，再由动能定理求遏止电压。' },
      { level: 3, kind: 'formula', text: '$E_k=h\\nu-W_0$，$eU_c=E_k$（$E_k$ 以 $\\mathrm{eV}$ 为单位时 $U_c$ 数值相等）。' },
    ],
    solutionSteps: [
      '由光电效应方程 $E_k=h\\nu-W_0=5-2=3\\,\\mathrm{eV}$。',
      '遏止电压满足 $eU_c=E_k$，所以 $U_c=3\\,\\mathrm{V}$。',
      '增大光强只增加光电子数目，不改变最大初动能。',
      '所以选 A。',
    ],
    variantKind: 'numeric_parameterized',
    variantConstraints: [
      '光子能量必须大于逸出功，两者以 $\\mathrm{eV}$ 为单位。',
      '同步重算 $E_k=h\\nu-W_0$ 与 $U_c$，遏止电压数值等于以 $\\mathrm{eV}$ 为单位的 $E_k$。',
      '典型错误选项应保留“误用加法或混淆光强与初动能”的机制。',
    ],
  },
  {
    id: 'T24',
    module: '近代物理',
    knowledgePoint: '玻尔能级、跃迁、光子频率种数',
    title: '氢原子跃迁：谱线种数是组合数',
    stem: '大量氢原子处于第 $4$ 能级，向低能级跃迁时最多辐射的光子频率种数，以及能量最大、最小的光子对应的跃迁分别为：',
    options: [
      { id: 'A', text: '$6$ 种，最大 $4\\to1$，最小 $4\\to3$' },
      { id: 'B', text: '$3$ 种，最大 $4\\to1$，最小 $4\\to3$' },
      { id: 'C', text: '$6$ 种，最大 $4\\to3$，最小 $4\\to1$' },
      { id: 'D', text: '$4$ 种，最大 $4\\to2$，最小 $4\\to3$' },
    ],
    correctOptionId: 'A',
    typicalWrongOptionId: 'B',
    typicalErrorNote: '把谱线种数算成 $n-1$，忽略任意两个能级之间跃迁都能辐射一种光子。',
    errorTypes: ['calculation'],
    hints: [
      { level: 1, kind: 'concept', text: '一群处于第 $n$ 能级的氢原子，任意两个能级之间跃迁都能辐射光子。' },
      { level: 2, kind: 'process', text: '光子能量等于两能级之差，能级差越大频率越高；先数种数再找最大最小。' },
      { level: 3, kind: 'formula', text: '种数 $C_n^2=\\frac{n(n-1)}{2}$；最大能量对应 $n\\to1$，最小对应 $n\\to(n-1)$。' },
    ],
    solutionSteps: [
      '大量氢原子处于 $n=4$，任意两能级间跃迁，种数 $C_4^2=\\frac{4\\times3}{2}=6$。',
      '光子能量等于能级差，能级差最大的是 $4\\to1$，频率最高、能量最大。',
      '能级差最小的是相邻高能级 $4\\to3$，能量最小。',
      '所以选 A。',
    ],
    variantKind: 'numeric_parameterized',
    variantConstraints: [
      '能级 $n\\geq2$，按 $C_n^2$ 计算谱线种数。',
      '最大能量对应 $n\\to1$、最小对应 $n\\to(n-1)$，同步重算。',
      '典型错误选项应保留“把种数算成 $n-1$”的机制。',
    ],
  },
];