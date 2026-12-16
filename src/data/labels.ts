import type { ErrorType, HintKind, VariantKind } from '../types/question';
import type { WrongQuestionStatus } from '../types/wrongQuestion';

export const WRONG_QUESTION_STATUS_LABELS: Record<WrongQuestionStatus, string> = {
  needs_diagnosis: '待定位',
  needs_practice: '待复训',
  waiting_review: '待回测',
  mastered: '阶段掌握',
};

export const WRONG_QUESTION_STATUS_DESCRIPTIONS: Record<WrongQuestionStatus, string> = {
  needs_diagnosis: '已记录错题，还没完成错因自评。',
  needs_practice: '错因已定位，等待完成本轮复训练习。',
  waiting_review: '当次复训通过，等待后续长周期回测。',
  mastered: '已完成 1、3、7、14、30 天长周期回测，进入阶段掌握（考前仍建议回炉抽查）。',
};

export const ERROR_TYPE_LABELS: Record<ErrorType, string> = {
  concept_confusion: '概念混淆',
  process_omission: '物理过程遗漏',
  force_analysis: '受力分析错误',
  law_condition: '规律或公式适用条件错误',
  direction_sign: '方向与符号错误',
  calculation: '公式、比例或计算错误',
};

export const HINT_KIND_LABELS: Record<HintKind, string> = {
  concept: '考点提示',
  process: '过程提示',
  formula: '公式提示',
};

export const VARIANT_KIND_LABELS: Record<VariantKind, string> = {
  numeric_parameterized: '数值参数化变式',
  condition_combination: '条件组合变式',
};
