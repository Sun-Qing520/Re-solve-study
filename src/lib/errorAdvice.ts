import type { ErrorType, OptionId, QuestionTemplate } from '../types/question';

/**
 * 错因建议采用「学生自评 + 基于误选机制的规则建议」，不是自动诊断：
 * 规则覆盖全部 30 道种子题模型（T01—T30）的典型误选检查点，其中 T25—T30 六道高考常考图片题
 * 覆盖全部三个误选项（B/C/D）的专项读图检查点，最终错因仍由学生自己确认。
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
    questionId: 'T25',
    wrongOptionId: 'C',
    errorType: 'concept_confusion',
    suggestion:
      '建议核对位移与路程在 $v\\text{-}t$ 图像上的区别：你算对了净位移 $S_1-S_2$，但路程是运动轨迹总长度，反向阶段 $t$ 轴下方的面积 $S_2$ 也要加进来，不能直接把位移大小当路程。',
  },
  {
    questionId: 'T25',
    wrongOptionId: 'D',
    errorType: 'direction_sign',
    suggestion:
      '建议检查后半段反向运动对总位移的抵消：$t$ 轴上方三角形面积 $S_1$ 只是前 $4\\,\\mathrm{s}$ 的正向位移，第 $4\\sim6\\,\\mathrm{s}$ 质点反向运动，求 $0\\sim6\\,\\mathrm{s}$ 总位移必须减去下方面积 $S_2$。',
  },
  {
    questionId: 'T26',
    wrongOptionId: 'B',
    errorType: 'concept_confusion',
    suggestion:
      '建议检查滑动变阻器两端电压的分析路径：当 $R_2$ 增大且电流 $I$ 减小时，不能只看 $U_2=IR_2$ 中电流减小就断言电压减小；应把 $R_1$ 与电源内阻 $r$ 合并看待，用 $U_V=E-I(R_1+r)$ 直接判断。',
  },
  {
    questionId: 'T26',
    wrongOptionId: 'C',
    errorType: 'law_condition',
    suggestion:
      '建议重新核对串联电路总电阻与电流的关系：定值电阻 $R_1$ 与变阻器 $R_2$ 串联，当 $R_2$ 增大时总电阻 $R_1+R_2+r$ 必然增大，由 $I=E/(R_1+R_2+r)$ 可知干路电流表 A 示数应减小而非增大。',
  },
  {
    questionId: 'T26',
    wrongOptionId: 'D',
    errorType: 'concept_confusion',
    suggestion:
      '建议核对题干与电路图中滑片移动导致的阻值变化方向：本题给定 $R_2$ 接入阻值增大，你的结论恰好与 $R_2$ 减小的情况相反，请按「局部电阻 → 总电阻 → 总电流 → 电压」重新推演。',
  },
  {
    questionId: 'T27',
    wrongOptionId: 'B',
    errorType: 'force_analysis',
    suggestion:
      '建议重新画出粒子在磁场中的圆心与直角三角形：轨道半径 $R$ 是斜边，磁场宽度 $d$ 是圆心角 $\\theta$ 的对边，因此 $\\sin\\theta=\\frac{d}{R}$ 即 $R=\\frac{d}{\\sin\\theta}$，不要把正弦关系写反成 $R=d\\sin\\theta$。',
  },
  {
    questionId: 'T27',
    wrongOptionId: 'C',
    errorType: 'force_analysis',
    suggestion:
      '建议检查轨道圆心与出射点的几何位置：只有当粒子恰好与右边界相切（偏转 $90^\\circ$）时轨道半径才等于磁场宽度 $d$；本题偏转角为 $30^\\circ$，由 $d=R\\sin30^\\circ$ 可知半径大于 $d$。',
  },
  {
    questionId: 'T27',
    wrongOptionId: 'D',
    errorType: 'calculation',
    suggestion:
      '建议核对特殊角三角函数值代入：速度偏转角等于轨迹圆心角 $\\theta=30^\\circ$，由 $\\sin30^\\circ=\\frac{1}{2}=\\frac{d}{R}$ 可直接得 $R=2d$，检查是否代错了三角函数倍数。',
  },
  {
    questionId: 'T28',
    wrongOptionId: 'B',
    errorType: 'direction_sign',
    suggestion:
      '建议检查热力学第一定律 $\\Delta U=Q+W$ 中做功 $W$ 的正负规定：$p\\text{-}V$ 图像中等压膨胀是气体对外做功，代入公式时 $W=-p_0\\Delta V$ 必须取负号，所以吸收的热量 $Q=\\Delta U-W=\\Delta U+p_0\\Delta V$。',
  },
  {
    questionId: 'T28',
    wrongOptionId: 'C',
    errorType: 'process_omission',
    suggestion:
      '建议检查是否只算了图线下面积对应的对外做功 $p_0\\Delta V$：等压膨胀过程中气体既要对外做功又要升高温度增加内能，吸收的热量 $Q$ 必须同时补足 $\\Delta U$ 与对外做功两部分。',
  },
  {
    questionId: 'T28',
    wrongOptionId: 'D',
    errorType: 'process_omission',
    suggestion:
      '建议检查 $p\\text{-}V$ 图像中 $A\\to B$ 段的体积变化：只有等容过程才满足 $Q=\\Delta U$；本题 $A\\to B$ 为等压膨胀，气体推动外界做了功 $p_0\\Delta V$，不能遗漏做功项。',
  },
  {
    questionId: 'T29',
    wrongOptionId: 'B',
    errorType: 'direction_sign',
    suggestion:
      '建议用「上下坡法」重新核对质点振动方向：顺着波的传播方向看，处于「下坡」段的质点此时应向上振动，处于「上坡」段的质点此时向下振动，不要把方向记反。',
  },
  {
    questionId: 'T29',
    wrongOptionId: 'C',
    errorType: 'concept_confusion',
    suggestion:
      '建议核对简谐运动半个周期内的质点路程：质点每经过一个完整周期 $T$ 通过的路程为 $4A$，经过半个周期 $T/2$ 无论从何处出发路程恒为 $2A$，不是 $1A$。',
  },
  {
    questionId: 'T29',
    wrongOptionId: 'D',
    errorType: 'concept_confusion',
    suggestion:
      '建议区分「波形向前传播的距离」与「质点上下振动的路程」：机械波传播时质点不随波迁移，$v\\Delta t$ 是波前进的距离，而质点路程应按周期数乘以 $4A$（半周期为 $2A$）计算。',
  },
  {
    questionId: 'T30',
    wrongOptionId: 'B',
    errorType: 'calculation',
    suggestion:
      '建议检查不过原点的直线斜率求法：$E_{km}\\text{-}\\nu$ 图像横截距为截止频率 $\\nu_0$，斜率必须用 $h=\\frac{E_{k1}-0}{\\nu_1-\\nu_0}$ 计算，不能直接拿纵坐标除以横坐标 $E_{k1}/\\nu_1$。',
  },
  {
    questionId: 'T30',
    wrongOptionId: 'C',
    errorType: 'concept_confusion',
    suggestion:
      '建议核对逸出功与入射光子能量的区别：你算对了斜率 $h$，但 $h\\nu_1$ 是频率为 $\\nu_1$ 的入射光子总能量，金属逸出功只由截止频率决定，应为 $W_0=h\\nu_0$。',
  },
  {
    questionId: 'T30',
    wrongOptionId: 'D',
    errorType: 'concept_confusion',
    suggestion:
      '建议核对图像纵坐标 $E_{k1}$ 与纵轴负截距 $-W_0$ 的区别：$E_{k1}$ 是光电子获得的最大初动能，逸出功 $W_0$ 等于图线反向延长线与纵轴交点的绝对值 $h\\nu_0$。',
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
  wrongOptionId: OptionId | null,
): DiagnosisAdvice {
  if (wrongOptionId === null) {
    return {
      errorType: question.errorTypes[0],
      suggestion: question.typicalErrorNote,
      basis: `题模型参考：来自「${question.id} ${question.title}」的常见易错机制，请结合你录入的试卷原题确认错因。`,
      isFromRule: false,
      isTypicalWrongOption: false,
    };
  }
  const rule = DIAGNOSIS_RULES.find(
    (item) => item.questionId === question.id && item.wrongOptionId === wrongOptionId,
  );
  if (rule) {
    const isTypical = wrongOptionId === question.typicalWrongOptionId;
    return {
      errorType: rule.errorType,
      suggestion: rule.suggestion,
      basis: isTypical
        ? `规则建议：本题记录典型误选为 ${question.typicalWrongOptionId}。`
        : `规则建议：针对所选 ${wrongOptionId} 项的专项检查点（本题典型误选为 ${question.typicalWrongOptionId}）。`,
      isFromRule: true,
      isTypicalWrongOption: isTypical,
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
