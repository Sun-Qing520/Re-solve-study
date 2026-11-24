import type { ErrorType, HintKind, VariantKind } from '../types/question';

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
