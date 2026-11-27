import { findQuestionById } from '../../data/questions';
import { VARIANT_TEMPLATE_IDS } from '../../types/variant';
import type { VariantSnapshot, VariantTemplateId } from '../../types/variant';
import { assertValidSeed } from './primitives';
import { generateT01Variant } from './t01';
import { generateT02Variant } from './t02';
import { generateT08Variant } from './t08';

export { applyVariant, isVariantSnapshot } from './apply';
export { validateVariant } from './validate';
export { VARIANT_TEMPLATE_IDS } from '../../types/variant';
export type { VariantSnapshot, VariantTemplateId } from '../../types/variant';

const GENERATORS: Record<VariantTemplateId, (seed: number, now: Date) => VariantSnapshot> = {
  T01: generateT01Variant,
  T02: generateT02Variant,
  T08: generateT08Variant,
};

export function isVariantTemplateId(templateId: string): templateId is VariantTemplateId {
  return (VARIANT_TEMPLATE_IDS as readonly string[]).includes(templateId);
}

/** 已接入变式引擎的题目清单，界面与测试都以它为准。 */
export function supportedTemplateIds(): VariantTemplateId[] {
  return [...VARIANT_TEMPLATE_IDS];
}

/**
 * 变式生成唯一入口：相同 (templateId, seed) 必定得到完全相同的内容。
 * 生成器只读取题库中的题模型，不会改写原题。
 */
export function generateVariant(templateId: string, seed: number, now: Date = new Date()): VariantSnapshot {
  if (!isVariantTemplateId(templateId)) {
    const known = findQuestionById(templateId);
    throw new Error(
      known
        ? `题目 ${templateId} 尚未接入变式引擎，本轮按原题作答。`
        : `题目 ${templateId} 不在变式题清单（${VARIANT_TEMPLATE_IDS.join('、')}）中。`,
    );
  }
  assertValidSeed(seed);
  return GENERATORS[templateId](seed, now);
}
