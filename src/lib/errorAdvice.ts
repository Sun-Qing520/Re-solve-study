import type { ErrorType, OptionId, QuestionTemplate } from '../types/question';

/**
 * 错因建议采用「学生自评 + 基于典型误选的规则建议」，不是自动诊断：
 * 规则只描述该题典型误选对应的检查点，最终错因由学生自己确认。
 */
export interface DiagnosisRule {
  readonly questionId: string;
  readonly wrongOptionId: OptionId;
  readonly errorType: ErrorType;
  readonly suggestion: string;
}

export const DIAGNOSIS_RULES: readonly DiagnosisRule[] = [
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
    questionId: 'T08',
    wrongOptionId: 'C',
    errorType: 'concept_confusion',
    suggestion:
      '建议检查是否把正电荷的电势结论套用于负电荷：电场力做正功时电势能一定减小，但两点电势高低要计入电荷符号。',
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
