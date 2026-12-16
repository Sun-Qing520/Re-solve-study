import type { ErrorType, OptionId, QuestionTemplate } from '../types/question';

/**
 * 错因建议采用「学生自评 + 基于典型误选的规则建议」，不是自动诊断：
 * 规则覆盖全部 24 道种子题模型的典型误选检查点，最终错因仍由学生自己确认。
 */
export interface DiagnosisRule {
  readonly questionId: string;
  readonly wrongOptionId: OptionId;
  readonly errorType: ErrorType;
  readonly suggestion: string;
}

export const DIAGNOSIS_RULES: readonly DiagnosisRule[] = [
  {
    questionId: 'T01',
    wrongOptionId: 'A',
    errorType: 'process_omission',
    suggestion:
      '建议检查是否漏判质点中途反向：先算速度减为零的时刻 $t_0$，若询问时间大于 $t_0$，路程必须分正向和反向两段相加，不能直接把位移大小当成路程。',
  },
  {
    questionId: 'T02',
    wrongOptionId: 'A',
    errorType: 'process_omission',
    suggestion:
      '建议检查是否忽略汽车已经停止：先算实际停车时间，停车后位移不再变化，不能把更长的时间直接代入位移公式。',
  },
  {
    questionId: 'T03',
    wrongOptionId: 'A',
    errorType: 'force_analysis',
    suggestion:
      '建议检查是否直接把支持力写成 mg：斜向拉力的竖直分力会减小支持力，滑动摩擦力也随之减小。',
  },
  {
    questionId: 'T04',
    wrongOptionId: 'A',
    errorType: 'law_condition',
    suggestion:
      '建议检查是否误用了机械能守恒：斜面粗糙且滑动摩擦力做负功，应使用动能定理，从重力势能减少量中减去克服摩擦力做的功。',
  },
  {
    questionId: 'T05',
    wrongOptionId: 'A',
    errorType: 'direction_sign',
    suggestion:
      '建议检查凸桥最高点的向心力方向：圆心在汽车下方，向心加速度竖直向下，应列 $mg-N=mv^2/R$，不要把符号写反成 $N-mg=mv^2/R$。',
  },
  {
    questionId: 'T06',
    wrongOptionId: 'B',
    errorType: 'calculation',
    suggestion:
      '建议检查周期比例是否写反：由 $T\\propto r^{3/2}$ 可知轨道半径越大周期越长，代入比例时务必核对分子分母顺序，不要与线速度反比关系混淆。',
  },
  {
    questionId: 'T07',
    wrongOptionId: 'B',
    errorType: 'concept_confusion',
    suggestion:
      '建议检查是否把「动量守恒」误当成「动能也守恒」：碰后两物体粘在一起属于完全非弹性碰撞，系统动能必然有损失，需分别算出碰前与碰后总动能再求差。',
  },
  {
    questionId: 'T08',
    wrongOptionId: 'C',
    errorType: 'concept_confusion',
    suggestion:
      '建议检查是否把正电荷的电势结论套用于负电荷：电场力做正功时电势能一定减小，但两点电势高低要计入电荷符号。',
  },
  {
    questionId: 'T09',
    wrongOptionId: 'C',
    errorType: 'law_condition',
    suggestion:
      '建议检查电容器动态分析的两个关键量：始终接电源时电压 $U$ 不变，但由 $E=U/d$ 可知极板间距 $d$ 改变后场强 $E$ 也会改变，不要把断开电源时 $E$ 不变的结论套用过来。',
  },
  {
    questionId: 'T10',
    wrongOptionId: 'B',
    errorType: 'concept_confusion',
    suggestion:
      '建议检查路端电压与总电流的变化方向：外电阻增大时总电流 $I$ 减小，但电源内电压 $Ir$ 同步减小，由 $U=E-Ir$ 可知路端电压 $U$ 反而增大。',
  },
  {
    questionId: 'T11',
    wrongOptionId: 'B',
    errorType: 'direction_sign',
    suggestion:
      '建议检查安培力方向判断：由楞次定律可知感应电流所受安培力总是阻碍导体棒与磁场的相对运动，方向应与运动方向相反，而不是推动导体棒加速。',
  },
  {
    questionId: 'T12',
    wrongOptionId: 'A',
    errorType: 'direction_sign',
    suggestion:
      '建议检查热力学第一定律的正负号约定：气体吸热使内能增加，对外做功使内能减少，按 $\\Delta U=Q-W$ 应相减而不是把两个数值直接相加。',
  },
  {
    questionId: 'T13',
    wrongOptionId: 'B',
    errorType: 'concept_confusion',
    suggestion:
      '建议检查是否混淆了速度偏转角与位移偏转角：平抛运动中 $\\tan\\alpha=gt/v_0$、$\\tan\\theta=gt/(2v_0)$，恒有 $\\tan\\alpha=2\\tan\\theta$，两者正切值并不相等。',
  },
  {
    questionId: 'T14',
    wrongOptionId: 'B',
    errorType: 'process_omission',
    suggestion:
      '建议检查牛顿第二定律是否漏减阻力：先由 $F=P/v$ 求出该瞬时的牵引力，再代入 $a=(F-f)/m$，不能直接拿 $F/m$ 当作瞬时加速度。',
  },
  {
    questionId: 'T15',
    wrongOptionId: 'B',
    errorType: 'direction_sign',
    suggestion:
      '建议检查反弹后的速度符号：动量是矢量，规定初速度方向为正后，反弹末速度必须带负号，动量变化量大小为 $m(v_1+v_2)$ 而不是 $m(v_1-v_2)$。',
  },
  {
    questionId: 'T16',
    wrongOptionId: 'B',
    errorType: 'concept_confusion',
    suggestion:
      '建议检查磁场中圆周运动周期与速度的关系：轨道半径 $r=mv/(qB)$ 与速度成正比，但周期 $T=2\\pi m/(qB)$ 与速度无关，速度改变时周期比仍为 $1:1$。',
  },
  {
    questionId: 'T17',
    wrongOptionId: 'B',
    errorType: 'law_condition',
    suggestion:
      '建议检查理想变压器的因果决定关系：原线圈电压与匝数比不变时，副线圈电压 $U_2$ 恒定不变；负载电阻增大只会导致副线圈电流和输出功率减小，原线圈输入功率随之减小。',
  },
  {
    questionId: 'T18',
    wrongOptionId: 'B',
    errorType: 'process_omission',
    suggestion:
      '建议检查法拉第电磁感应定律是否漏乘匝数 $n$：算出单匝磁通量变化率 $S\\Delta B/\\Delta t$ 后，务必乘以线圈总匝数 $n$ 得到总感应电动势。',
  },
  {
    questionId: 'T19',
    wrongOptionId: 'B',
    errorType: 'law_condition',
    suggestion:
      '建议检查温度单位换算：理想气体状态方程必须使用热力学温度 $T=t+273\\,\\mathrm{K}$，不能直接拿摄氏温度乘以体积或压强倍率。',
  },
  {
    questionId: 'T20',
    wrongOptionId: 'B',
    errorType: 'concept_confusion',
    suggestion:
      '建议检查温度与体积对分子运动的不同影响：温度是分子平均动能的唯一标志，等温压缩过程中温度不变故平均动能不变，压强增大源于体积减小导致分子数密度增大。',
  },
  {
    questionId: 'T21',
    wrongOptionId: 'B',
    errorType: 'concept_confusion',
    suggestion:
      '建议检查是否把波传播的距离当成了质点振动的路程：质点只在平衡位置附近振动、不随波迁移，应先算经历了多少个周期，再按每周期 $4A$ 累加质点路程。',
  },
  {
    questionId: 'T22',
    wrongOptionId: 'B',
    errorType: 'law_condition',
    suggestion:
      '建议检查全反射的方向条件：算对临界角 $\\sin C=1/n$ 还不够，全反射必须同时满足光从光密介质射向光疏介质（如玻璃射向空气），反向入射不可能发生全反射。',
  },
  {
    questionId: 'T23',
    wrongOptionId: 'B',
    errorType: 'calculation',
    suggestion:
      '建议检查光电效应方程的加减号：电子逸出金属需要克服逸出功，应由 $E_k=h\\nu-W_0$ 相减求最大初动能，不能把光子能量与逸出功相加。',
  },
  {
    questionId: 'T24',
    wrongOptionId: 'B',
    errorType: 'calculation',
    suggestion:
      '建议检查「一群氢原子」与「单个氢原子」的区别：大量处于第 $n$ 能级的氢原子任意两能级间均可跃迁，谱线种数是组合数 $C_n^2=n(n-1)/2$，而不是单个原子最多辐射的 $n-1$ 种。',
  },
  {
    questionId: 'T25',
    wrongOptionId: 'B',
    errorType: 'direction_sign',
    suggestion:
      '建议检查 $v\\text{-}t$ 图像中时间轴下方面积的物理意义：速度为负代表反向运动，图线在 $t$ 轴下方围成的面积对应负位移，因此总位移要用上、下面积之差 $S_1-S_2$，路程才用两者之和 $S_1+S_2$。',
  },
  {
    questionId: 'T26',
    wrongOptionId: 'B',
    errorType: 'concept_confusion',
    suggestion:
      '建议检查滑动变阻器两端电压的分析路径：当 $R_2$ 增大且电流 $I$ 减小时，不能只看 $U_2=IR_2$ 中电流减小就断言电压减小；应把 $R_1$ 与电源内阻 $r$ 合并看待，用 $U_V=E-I(R_1+r)$ 直接判断。',
  },
  {
    questionId: 'T27',
    wrongOptionId: 'B',
    errorType: 'force_analysis',
    suggestion:
      '建议重新画出粒子在磁场中的圆心与直角三角形：轨道半径 $R$ 是斜边，磁场宽度 $d$ 是圆心角 $\\theta$ 的对边，因此 $\\sin\\theta=\\frac{d}{R}$ 即 $R=\\frac{d}{\\sin\\theta}$，不要把正弦关系写反成 $R=d\\sin\\theta$。',
  },
  {
    questionId: 'T28',
    wrongOptionId: 'B',
    errorType: 'direction_sign',
    suggestion:
      '建议检查热力学第一定律 $\\Delta U=Q+W$ 中做功 $W$ 的正负规定：$p\\text{-}V$ 图像中等压膨胀是气体对外做功，代入公式时 $W=-p_0\\Delta V$ 必须取负号，所以吸收的热量 $Q=\\Delta U-W=\\Delta U+p_0\\Delta V$。',
  },
  {
    questionId: 'T29',
    wrongOptionId: 'B',
    errorType: 'direction_sign',
    suggestion:
      '建议用「上下坡法」重新核对质点振动方向：顺着波的传播方向看，处于「下坡」段的质点此时应向上振动，处于「上坡」段的质点此时向下振动，不要把方向记反。',
  },
  {
    questionId: 'T30',
    wrongOptionId: 'B',
    errorType: 'calculation',
    suggestion:
      '建议检查不过原点的直线斜率求法：$E_{km}\\text{-}\\nu$ 图像横截距为截止频率 $\\nu_0$，斜率必须用 $h=\\frac{E_{k1}-0}{\\nu_1-\\nu_0}$ 计算，不能直接拿纵坐标除以横坐标 $E_{k1}/\\nu_1$。',
  },
];

export interface DiagnosisAdvice {
  readonly errorType: ErrorType;
  readonly suggestion: string;
  /** 建议来源说明，用于界面标注。 */
  readonly basis: string;
  readonly isFromRule: boolean;
  readonly isTypicalWrongOption: boolean;
}

export function suggestDiagnosis(
  question: QuestionTemplate,
  wrongOptionId: OptionId,
): DiagnosisAdvice {
  const rule = DIAGNOSIS_RULES.find(
    (item) => item.questionId === question.id && item.wrongOptionId === wrongOptionId,
  );
  if (rule) {
    return {
      errorType: rule.errorType,
      suggestion: rule.suggestion,
      basis: `规则建议：本题记录典型误选为 ${question.typicalWrongOptionId}。`,
      isFromRule: true,
      isTypicalWrongOption: wrongOptionId === question.typicalWrongOptionId,
    };
  }

  const isTypical = wrongOptionId === question.typicalWrongOptionId;
  return {
    errorType: question.errorTypes[0],
    suggestion: isTypical
      ? question.typicalErrorNote
      : `选项 ${wrongOptionId} 不是本题记录的典型误选，以下是题库对该题典型误选（${question.typicalWrongOptionId}）的说明，供你对照自己的思路：${question.typicalErrorNote}`,
    basis: isTypical
      ? `题库说明：本题典型误选为 ${question.typicalWrongOptionId}。`
      : `题库说明：本题记录的是误选 ${question.typicalWrongOptionId} 的机制。`,
    isFromRule: false,
    isTypicalWrongOption: isTypical,
  };
}
