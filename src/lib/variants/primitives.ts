import type { QuestionDiagram } from '../../types/diagram';
import { OPTION_IDS } from '../../types/question';
import type { OptionId, QuestionHint, QuestionOption, VariantKind } from '../../types/question';
import type { VariantSnapshot } from '../../types/variant';

/**
 * 变式生成的确定性基础设施：种子展开成整数流、数值格式化和选项排布。
 * 全流程不读取 Math.random，也不读取系统时间，相同种子必然相同输出。
 */

/** 单次生成最多重试多少组参数，超过即认为该题的约束无法满足。 */
export const MAX_CANDIDATES = 64;

/** 只接受非负安全整数作为种子，避免出现无法复现的浮点种子。 */
export function assertValidSeed(seed: number): void {
  if (!Number.isInteger(seed) || seed < 0 || !Number.isSafeInteger(seed)) {
    throw new Error(`变式种子必须是非负安全整数，收到 ${String(seed)}。`);
  }
}

/** mulberry32：把 32 位种子展开成确定性的无符号整数流。 */
export function createRandomStream(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return (mixed ^ (mixed >>> 14)) >>> 0;
  };
}

/**
 * 题面签名：题干完整编码了全部已知条件，派生参数由题干唯一决定，
 * 选项排布只改变 A—D 位置、不改变题目本体，因此签名只看题号与题干。
 * 同一道题无论选项如何旋转，签名都相同，可用于历史去重。
 */
export function stemSignature(templateId: string, stem: string): string {
  return `${templateId}|${stem}`;
}

/** 变式快照的稳定指纹，与 stemSignature 同一口径，可与原题题干签名直接比较。 */
export function variantSignature(
  snapshot: Pick<VariantSnapshot, 'templateId' | 'stem'>,
): string {
  return stemSignature(snapshot.templateId, snapshot.stem);
}

/** FNV-1a：把任务标识压成 32 位种子，供 createRandomStream 使用。 */
export function hashSeed(input: string): number {
  let hash = 0x811c9dc5;
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export function pick<T>(next: () => number, items: readonly T[]): T {
  const value: T | undefined = items[next() % items.length];
  if (value === undefined) {
    throw new Error('候选表为空，无法生成变式参数。');
  }
  return value;
}

/** 闭区间内的整数取值。 */
export function rangeInt(next: () => number, min: number, max: number): number {
  const span = max - min + 1;
  if (span <= 0) {
    throw new Error(`参数区间不合法：${min}~${max}`);
  }
  return min + (next() % span);
}

/** 保留两位小数并去掉无意义的尾随零，保证所有选项的小数格式一致。 */
export function formatNumber(value: number): string {
  const rounded = Number(value.toFixed(2));
  return String(Object.is(rounded, -0) ? 0 : rounded);
}

function math(expression: string): string {
  return `$${expression}$`;
}

export function metres(value: number): string {
  return math(`${formatNumber(value)}\\,\\mathrm{m}`);
}

export function seconds(value: number): string {
  return math(`${formatNumber(value)}\\,\\mathrm{s}`);
}

export function metresPerSecond(value: number): string {
  return math(`${formatNumber(value)}\\,\\mathrm{m/s}`);
}

export function metresPerSecondSquared(value: number): string {
  return math(`${formatNumber(value)}\\,\\mathrm{m/s^2}`);
}

export function kilograms(value: number): string {
  return math(`${formatNumber(value)}\\,\\mathrm{kg}`);
}

export function newtons(value: number): string {
  return math(`${formatNumber(value)}\\,\\mathrm{N}`);
}

export function joules(value: number): string {
  return math(`${formatNumber(value)}\\,\\mathrm{J}`);
}

export function volts(value: number): string {
  return math(`${formatNumber(value)}\\,\\mathrm{V}`);
}

export function amperes(value: number): string {
  return math(`${formatNumber(value)}\\,\\mathrm{A}`);
}

export function ohms(value: number): string {
  return math(`${formatNumber(value)}\\,\\Omega`);
}

export function tesla(value: number): string {
  return math(`${formatNumber(value)}\\,\\mathrm{T}`);
}

export function kilowatts(value: number): string {
  return math(`${formatNumber(value)}\\,\\mathrm{kW}`);
}

export function newtonSeconds(value: number): string {
  return math(`${formatNumber(value)}\\,\\mathrm{N\\cdot s}`);
}

export function squareMetres(value: number): string {
  return math(`${formatNumber(value)}\\,\\mathrm{m^2}`);
}

export function celsius(value: number): string {
  return math(`${formatNumber(value)}^\\circ\\mathrm{C}`);
}

export function degrees(value: number): string {
  return math(`${formatNumber(value)}^\\circ`);
}

export function electronVolts(value: number): string {
  return math(`${formatNumber(value)}\\,\\mathrm{eV}`);
}

/** 判断数值在浮点噪声内是至多两位小数的有限小数，保证选项格式统一且无精度尾巴。 */
export function isTwoDecimalValue(value: number): boolean {
  if (!Number.isFinite(value)) {
    return false;
  }
  const scaled = value * 100;
  return Math.abs(scaled - Math.round(scaled)) < 1e-6;
}

/** 位移与路程成对出现的选项文本，与题库原题的写法保持一致。 */
export function pairMetres(first: number, second: number): string {
  return `${metres(first)}，${metres(second)}`;
}

/** 时间区间，如 $5\\sim6\\,\\mathrm{s}$。 */
export function secondRange(from: number, to: number): string {
  return math(`${formatNumber(from)}\\sim${formatNumber(to)}\\,\\mathrm{s}`);
}

export type OptionRole = 'correct' | 'typical' | 'distractor';

export interface OptionCandidate {
  readonly text: string;
  readonly role: OptionRole;
}

export interface AssignedOptions {
  readonly options: readonly QuestionOption[];
  readonly correctOptionId: OptionId;
  readonly typicalWrongOptionId: OptionId;
}

/**
 * 按种子旋转贴 A—D 标签，避免正确项长期固定在同一位置。
 * 文本重复、缺少唯一正确项或缺少典型误选项时返回 null，由生成器换一组参数重试。
 */
export function assignOptions(
  next: () => number,
  candidates: readonly OptionCandidate[],
): AssignedOptions | null {
  if (candidates.length !== OPTION_IDS.length) {
    return null;
  }
  if (new Set(candidates.map((candidate) => candidate.text)).size !== candidates.length) {
    return null;
  }
  const correctCount = candidates.filter((candidate) => candidate.role === 'correct').length;
  const typicalCount = candidates.filter((candidate) => candidate.role === 'typical').length;
  if (correctCount !== 1 || typicalCount !== 1) {
    return null;
  }
  if (candidates.some((candidate) => /NaN|Infinity|undefined/.test(candidate.text))) {
    return null;
  }

  const shift = next() % candidates.length;
  const ordered = [...candidates.slice(shift), ...candidates.slice(0, shift)];
  const options: QuestionOption[] = ordered.map((candidate, index) => ({
    id: OPTION_IDS[index] ?? 'A',
    text: candidate.text,
  }));
  const correctIndex = ordered.findIndex((candidate) => candidate.role === 'correct');
  const typicalIndex = ordered.findIndex((candidate) => candidate.role === 'typical');

  return {
    options,
    correctOptionId: options[correctIndex]?.id ?? OPTION_IDS[0],
    typicalWrongOptionId: options[typicalIndex]?.id ?? OPTION_IDS[1],
  };
}

/** 按考点、过程、公式固定顺序组装三级提示，层级与类型不会写错。 */
export function buildHints(
  concept: string,
  process: string,
  formula: string,
): [QuestionHint, QuestionHint, QuestionHint] {
  return [
    { level: 1, kind: 'concept', text: concept },
    { level: 2, kind: 'process', text: process },
    { level: 3, kind: 'formula', text: formula },
  ];
}

export interface VariantContent {
  readonly stem: string;
  readonly diagram?: QuestionDiagram;
  readonly typicalErrorNote: string;
  readonly options: AssignedOptions;
  readonly hints: readonly [QuestionHint, QuestionHint, QuestionHint];
  readonly solutionSteps: readonly string[];
  readonly params: Record<string, string | number>;
}

/** 把一组候选内容定格成快照，字段顺序与生成时间由这里统一负责。 */
export function toSnapshot(
  templateId: string,
  kind: VariantKind,
  seed: number,
  generatedAt: Date,
  content: VariantContent,
): VariantSnapshot {
  return {
    templateId,
    kind,
    seed,
    params: content.params,
    stem: content.stem,
    ...(content.diagram ? { diagram: content.diagram } : {}),
    options: content.options.options,
    correctOptionId: content.options.correctOptionId,
    typicalWrongOptionId: content.options.typicalWrongOptionId,
    typicalErrorNote: content.typicalErrorNote,
    hints: content.hints,
    solutionSteps: content.solutionSteps,
    generatedAt: generatedAt.toISOString(),
  };
}
