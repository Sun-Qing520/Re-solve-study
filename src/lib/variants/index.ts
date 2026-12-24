import { findQuestionById } from '../../data/questions';
import type { VariantSnapshot, VariantTemplateId } from '../../types/variant';
import { assertValidSeed, variantSignature } from './primitives';

export { applyVariant, isVariantSnapshot } from './apply';
export { validateVariant } from './validate';
export { VARIANT_TEMPLATE_IDS } from '../../types/variant';
export type { VariantSnapshot, VariantTemplateId } from '../../types/variant';

export type VariantGenerator = (seed: number, now: Date) => VariantSnapshot;
type VariantModule = Record<string, unknown>;

const TEMPLATE_FILE_PATTERN = /^\.\/t(\d+)\.ts$/;

/**
 * 自动发现同目录下所有 tNN.ts 变式模板模块（自动排除 *.test.ts）：
 * 新增题模型变式（如 t31.ts 导出 generateT31Variant）后无需手动改动本文件。
 * 保持同步 generateVariant API 零破坏；后续扩容至 100+ 模型时只需切换为非 eager glob 按需拆包。
 */
const discoveredModules = import.meta.glob<VariantModule>(['./t*.ts', '!./*.test.ts'], {
  eager: true,
});

function extractGenerator(templateId: string, mod: VariantModule): VariantGenerator {
  const expectedExport = `generate${templateId}Variant`;
  const candidate = mod[expectedExport];
  if (typeof candidate !== 'function') {
    throw new Error(`变式模板模块 ${templateId} 缺少导出函数 ${expectedExport}。`);
  }
  return candidate as VariantGenerator;
}

export function buildGeneratorRegistry(
  modules: Readonly<Record<string, VariantModule>>,
): {
  readonly generators: Readonly<Record<string, VariantGenerator>>;
  readonly ids: readonly VariantTemplateId[];
} {
  const entries: Array<{ readonly num: number; readonly id: string; readonly fn: VariantGenerator }> =
    [];
  for (const [path, mod] of Object.entries(modules)) {
    const match = TEMPLATE_FILE_PATTERN.exec(path);
    if (!match) {
      continue;
    }
    const id = `T${match[1]}`;
    entries.push({
      num: Number.parseInt(match[1], 10),
      id,
      fn: extractGenerator(id, mod),
    });
  }
  entries.sort((a, b) => a.num - b.num);
  const generators: Record<string, VariantGenerator> = {};
  for (const entry of entries) {
    generators[entry.id] = entry.fn;
  }
  return {
    generators,
    ids: entries.map((entry) => entry.id as VariantTemplateId),
  };
}

const { generators: GENERATORS, ids: DISCOVERED_TEMPLATE_IDS } =
  buildGeneratorRegistry(discoveredModules);

export function isVariantTemplateId(templateId: string): templateId is VariantTemplateId {
  return Object.prototype.hasOwnProperty.call(GENERATORS, templateId);
}

/** 已自动发现并接入变式引擎的题目清单，界面与测试都以它为准。 */
export function supportedTemplateIds(): VariantTemplateId[] {
  return [...DISCOVERED_TEMPLATE_IDS];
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
        : `题目 ${templateId} 不在变式题清单（${DISCOVERED_TEMPLATE_IDS.join('、')}）中。`,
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
