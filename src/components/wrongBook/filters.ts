import type { WrongQuestionFilter } from '../../lib/reviewStats';
import type { WrongQuestionStatus } from '../../types/wrongQuestion';

export const FILTER_LABELS: Record<WrongQuestionFilter, string> = {
  all: '全部',
  needs_diagnosis: '待定位',
  needs_practice: '待复训',
  waiting_review: '待回测',
  mastered: '阶段掌握',
};

export const STATUS_ORDER: readonly WrongQuestionStatus[] = [
  'needs_diagnosis',
  'needs_practice',
  'waiting_review',
  'mastered',
];
