/**
 * 题目难度分级与进入程序前的分数段定制模型（高考物理 100 分制参考）。
 */

export const QUESTION_DIFFICULTIES = ['basic', 'medium', 'hard'] as const;

export type QuestionDifficulty = (typeof QUESTION_DIFFICULTIES)[number];

export const DIFFICULTY_LABELS: Record<QuestionDifficulty, string> = {
  basic: '基础',
  medium: '中档',
  hard: '拔高',
};

export const SCORE_BANDS = ['below_60', 'from_60_to_80', 'above_80'] as const;

export type ScoreBand = (typeof SCORE_BANDS)[number];

export interface ScoreBandConfig {
  readonly id: ScoreBand;
  readonly rangeLabel: string;
  readonly title: string;
  readonly subtitle: string;
  readonly targetDifficulty: QuestionDifficulty;
  readonly strategy: string;
}

export const SCORE_BAND_CONFIGS: readonly ScoreBandConfig[] = [
  {
    id: 'below_60',
    rangeLabel: '60 分以下',
    title: '基础夯实',
    subtitle: '先把核心概念、基本公式与必拿分题稳住',
    targetDifficulty: 'basic',
    strategy: '优先推送「基础」难度核心模型，暂避多过程压轴题，快速建立做题手感与底分防线。',
  },
  {
    id: 'from_60_to_80',
    rangeLabel: '60–80 分',
    title: '中档突破',
    subtitle: '攻克隐蔽条件、受力分解与高频易错中档题',
    targetDifficulty: 'medium',
    strategy: '精准聚焦「中档」高考高频拉分题型，集中消除过程漏算、条件误用与动态电路失分。',
  },
  {
    id: 'above_80',
    rangeLabel: '80 分以上',
    title: '高分冲刺',
    subtitle: '直击多过程综合、磁场几何与压轴图像题',
    targetDifficulty: 'hard',
    strategy: '精准匹配「拔高」难度模型，强化综合建模、有界磁场几何与压轴图像分析精度。',
  },
] as const;

export function isQuestionDifficulty(value: unknown): value is QuestionDifficulty {
  return typeof value === 'string' && (QUESTION_DIFFICULTIES as readonly string[]).includes(value);
}

export function isScoreBand(value: unknown): value is ScoreBand {
  return typeof value === 'string' && (SCORE_BANDS as readonly string[]).includes(value);
}

export function getScoreBandConfig(band: ScoreBand): ScoreBandConfig {
  const found = SCORE_BAND_CONFIGS.find((item) => item.id === band);
  if (!found) {
    throw new Error(`未知分数区间：${String(band)}`);
  }
  return found;
}

/** 返回该分数区间精准定制的目标题目难度；未限定分数段时返回 null（表示全部难度）。 */
export function difficultyForScoreBand(band: ScoreBand | null): QuestionDifficulty | null {
  return band ? getScoreBandConfig(band).targetDifficulty : null;
}
