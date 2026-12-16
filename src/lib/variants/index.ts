import { findQuestionById } from '../../data/questions';
import { VARIANT_TEMPLATE_IDS } from '../../types/variant';
import type { VariantSnapshot, VariantTemplateId } from '../../types/variant';
import { assertValidSeed, variantSignature } from './primitives';
import { generateT01Variant } from './t01';
import { generateT02Variant } from './t02';
import { generateT03Variant } from './t03';
import { generateT04Variant } from './t04';
import { generateT05Variant } from './t05';
import { generateT06Variant } from './t06';
import { generateT07Variant } from './t07';
import { generateT08Variant } from './t08';
import { generateT09Variant } from './t09';
import { generateT10Variant } from './t10';
import { generateT11Variant } from './t11';
import { generateT12Variant } from './t12';
import { generateT13Variant } from './t13';
import { generateT14Variant } from './t14';
import { generateT15Variant } from './t15';
import { generateT16Variant } from './t16';
import { generateT17Variant } from './t17';
import { generateT18Variant } from './t18';
import { generateT19Variant } from './t19';
import { generateT20Variant } from './t20';
import { generateT21Variant } from './t21';
import { generateT22Variant } from './t22';
import { generateT23Variant } from './t23';
import { generateT24Variant } from './t24';
import { generateT25Variant } from './t25';
import { generateT26Variant } from './t26';
import { generateT27Variant } from './t27';
import { generateT28Variant } from './t28';
import { generateT29Variant } from './t29';
import { generateT30Variant } from './t30';

export { applyVariant, isVariantSnapshot } from './apply';
export { validateVariant } from './validate';
export { VARIANT_TEMPLATE_IDS } from '../../types/variant';
export type { VariantSnapshot, VariantTemplateId } from '../../types/variant';

const GENERATORS: Record<VariantTemplateId, (seed: number, now: Date) => VariantSnapshot> = {
  T01: generateT01Variant,
  T02: generateT02Variant,
  T03: generateT03Variant,
  T04: generateT04Variant,
  T05: generateT05Variant,
  T06: generateT06Variant,
  T07: generateT07Variant,
  T08: generateT08Variant,
  T09: generateT09Variant,
  T10: generateT10Variant,
  T11: generateT11Variant,
  T12: generateT12Variant,
  T13: generateT13Variant,
  T14: generateT14Variant,
  T15: generateT15Variant,
  T16: generateT16Variant,
  T17: generateT17Variant,
  T18: generateT18Variant,
  T19: generateT19Variant,
  T20: generateT20Variant,
  T21: generateT21Variant,
  T22: generateT22Variant,
  T23: generateT23Variant,
  T24: generateT24Variant,
  T25: generateT25Variant,
  T26: generateT26Variant,
  T27: generateT27Variant,
  T28: generateT28Variant,
  T29: generateT29Variant,
  T30: generateT30Variant,
};

export function isVariantTemplateId(templateId: string): templateId is VariantTemplateId {
  return (VARIANT_TEMPLATE_IDS as readonly string[]).includes(templateId);
}

/** 已接入变式引擎的题目清单，界面与测试都以它为准。 */
export function supportedTemplateIds(): VariantTemplateId[] {
  return [...VARIANT_TEMPLATE_IDS];
}

export interface GenerateVariantOptions {
  /** 历史已出现过的题面签名，命中即按确定性偏移换下一组候选。 */
  readonly excludeSignatures?: ReadonlySet<string>;
  /** 最近一次作答的题面签名：组合池被历史全部覆盖时，仍优先避开这一道。 */
  readonly recentSignature?: string;
}

/** 去重时最多按 seed+step 递增尝试多少组候选。 */
export const MAX_SIGNATURE_RETRIES = 256;

/**
 * 变式生成唯一入口：相同 (templateId, seed, options) 必定得到完全相同的内容。
 * 生成器只读取题库中的题模型，不会改写原题。
 * 传入 excludeSignatures 时按 seed+0、seed+1……确定性递增偏移避开历史题面；
 * 若组合池极小且已全部做完，退而避开最近一次作答；连这也做不到时原样返回首个候选，
 * 绝不抛错卡住用户。
 */
export function generateVariant(
  templateId: string,
  seed: number,
  now: Date = new Date(),
  options?: GenerateVariantOptions,
): VariantSnapshot {
  if (!isVariantTemplateId(templateId)) {
    const known = findQuestionById(templateId);
    throw new Error(
      known
        ? `题目 ${templateId} 尚未接入变式引擎，本轮按原题作答。`
        : `题目 ${templateId} 不在变式题清单（${VARIANT_TEMPLATE_IDS.join('、')}）中。`,
    );
  }
  assertValidSeed(seed);
  const generate = GENERATORS[templateId];
  const excluded = options?.excludeSignatures;
  if (!excluded || excluded.size === 0) {
    return generate(seed, now);
  }

  const candidates: VariantSnapshot[] = [];
  for (let step = 0; step < MAX_SIGNATURE_RETRIES; step += 1) {
    // 偏移后仍折回 32 位无符号整数域，保证种子合法且可复现。
    const candidateSeed = step === 0 ? seed : (seed + step) >>> 0;
    const candidate = generate(candidateSeed, now);
    if (!excluded.has(variantSignature(candidate))) {
      return candidate;
    }
    candidates.push(candidate);
  }
  const recent = options?.recentSignature;
  if (recent !== undefined) {
    const notRecent = candidates.find((candidate) => variantSignature(candidate) !== recent);
    if (notRecent) {
      return notRecent;
    }
  }
  return candidates[0] ?? generate(seed, now);
}
