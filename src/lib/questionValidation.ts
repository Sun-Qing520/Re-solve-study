import { findMathIssues } from './latex';
import { isQuestionDiagram } from '../types/diagram';
import {
  ERROR_TYPES,
  HINT_KINDS,
  OPTION_IDS,
  PHYSICS_MODULES,
  VARIANT_KINDS,
  type QuestionTemplate,
} from '../types/question';

/** 原始 12 道种子题必须保留；题库可在其后按编号连续扩容。 */
export const REQUIRED_SEED_IDS = [
  'T01',
  'T02',
  'T03',
  'T04',
  'T05',
  'T06',
  'T07',
  'T08',
  'T09',
  'T10',
  'T11',
  'T12',
] as const;

export interface ValidationIssue {
  readonly questionId: string;
  readonly message: string;
}

/** 提示语不得直接报出正确选项，否则复训就失去意义。 */
const ANSWER_LEAK_PATTERN = /正确答案|所以选|故选|答案选|选项\s*[A-D]|选\s*[A-D](?![A-Za-z])/;

function isNonEmpty(value: string): boolean {
  return value.trim() !== '';
}

function checkUnique(values: readonly string[], label: string, issues: string[]): void {
  const seen = new Set<string>();
  for (const value of values) {
    if (seen.has(value)) {
      issues.push(`${label}重复：${value}`);
    }
    seen.add(value);
  }
}

function checkMath(fieldLabel: string, value: string, issues: string[]): void {
  for (const issue of findMathIssues(value)) {
    issues.push(`${fieldLabel} 公式无法渲染（${issue.message}）：${issue.expression}`);
  }
}

function inSet<T extends string>(value: string, candidates: readonly T[]): value is T {
  return (candidates as readonly string[]).includes(value);
}

/** 校验单道题：唯一正确答案、典型误选、三级提示、解析与公式可用性。 */
export function validateQuestion(question: QuestionTemplate): string[] {
  const issues: string[] = [];

  if (!/^T\d{2,}$/.test(question.id)) {
    issues.push(`题号格式不正确：${question.id}`);
  }

  for (const field of [
    ['标题', question.title],
    ['知识点', question.knowledgePoint],
    ['题干', question.stem],
    ['典型错误机制', question.typicalErrorNote],
  ] as const) {
    if (!isNonEmpty(field[1])) {
      issues.push(`${field[0]}不能为空`);
    }
  }

  checkMath('题干', question.stem, issues);

  const optionIds = question.options.map((option) => option.id);
  if (question.options.length !== OPTION_IDS.length) {
    issues.push(`选项数量应为 ${OPTION_IDS.length} 个，实际 ${question.options.length} 个`);
  }
  if (optionIds.join('') !== OPTION_IDS.join('')) {
    issues.push(`选项编号应为 ${OPTION_IDS.join('/')}，实际 ${optionIds.join('/')}`);
  }
  checkUnique(
    question.options.map((option) => option.text),
    '选项内容',
    issues,
  );
  for (const option of question.options) {
    if (!isNonEmpty(option.text)) {
      issues.push(`选项 ${option.id} 内容为空`);
    }
    checkMath(`选项 ${option.id}`, option.text, issues);
  }

  if (!inSet(question.correctOptionId, optionIds)) {
    issues.push(`正确答案 ${question.correctOptionId} 不在选项范围内`);
  }
  if (!inSet(question.typicalWrongOptionId, optionIds)) {
    issues.push(`典型误选 ${question.typicalWrongOptionId} 不在选项范围内`);
  }
  if (question.typicalWrongOptionId === question.correctOptionId) {
    issues.push('典型误选不能与正确答案相同');
  }

  if (question.errorTypes.length === 0) {
    issues.push('至少需要一个错因类型');
  }
  checkUnique(question.errorTypes, '错因类型', issues);
  for (const errorType of question.errorTypes) {
    if (!inSet(errorType, ERROR_TYPES)) {
      issues.push(`未知错因类型：${errorType}`);
    }
  }

  if (question.hints.length !== HINT_KINDS.length) {
    issues.push(`提示应为 ${HINT_KINDS.length} 级，实际 ${question.hints.length} 级`);
  }
  question.hints.forEach((hint, index) => {
    const label = `第 ${hint.level} 级提示`;
    if (hint.level !== index + 1) {
      issues.push(`${label}层级不连续，实际为 ${hint.level}`);
    }
    if (hint.kind !== HINT_KINDS[index]) {
      issues.push(`${label}类型应为 ${HINT_KINDS[index]}，实际为 ${hint.kind}`);
    }
    if (!isNonEmpty(hint.text)) {
      issues.push(`${label}内容为空`);
    }
    if (ANSWER_LEAK_PATTERN.test(hint.text)) {
      issues.push(`${label}直接暴露了答案或选项`);
    }
    checkMath(label, hint.text, issues);
  });
  checkUnique(
    question.hints.map((hint) => hint.text),
    '提示内容',
    issues,
  );

  if (question.solutionSteps.length < 2) {
    issues.push(`分步解析至少 2 步，实际 ${question.solutionSteps.length} 步`);
  }
  question.solutionSteps.forEach((step, index) => {
    if (!isNonEmpty(step)) {
      issues.push(`分步解析第 ${index + 1} 步为空`);
    }
    checkMath(`分步解析第 ${index + 1} 步`, step, issues);
  });
  const conclusion = `所以选 ${question.correctOptionId}`;
  if (!question.solutionSteps.some((step) => step.includes(conclusion))) {
    issues.push(`分步解析缺少与正确答案一致的结论句“${conclusion}”`);
  }

  if (!inSet(question.variantKind, VARIANT_KINDS)) {
    issues.push(`未知变式类型：${question.variantKind}`);
  }
  if (question.variantConstraints.length === 0) {
    issues.push('缺少变式约束');
  }
  question.variantConstraints.forEach((constraint, index) => {
    if (!isNonEmpty(constraint)) {
      issues.push(`变式约束第 ${index + 1} 条为空`);
    }
    checkMath(`变式约束第 ${index + 1} 条`, constraint, issues);
  });

  if (question.diagram !== undefined && !isQuestionDiagram(question.diagram)) {
    issues.push('配图数据格式不合法');
  }

  return issues;
}

/** 校验整库：保留原始种子题、题号连续去重、模块归属，以及每道题自身的规则。 */
export function validateBank(bank: readonly QuestionTemplate[]): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  for (const question of bank) {
    for (const message of validateQuestion(question)) {
      issues.push({ questionId: question.id, message });
    }
  }

  const seenIds = new Set<string>();
  for (const question of bank) {
    if (seenIds.has(question.id)) {
      issues.push({ questionId: question.id, message: `题号重复：${question.id}` });
    }
    seenIds.add(question.id);
  }

  for (const requiredId of REQUIRED_SEED_IDS) {
    if (!seenIds.has(requiredId)) {
      issues.push({ questionId: 'BANK', message: `缺少原始种子题 ${requiredId}，T01—T12 必须保留` });
    }
  }

  // 题号必须从 T01 起按编号递增连续（T01..TNN），不允许跳号或缺口。
  const numbers = bank
    .map((question) => question.id)
    .filter((id) => /^T\d{2,}$/.test(id))
    .map((id) => Number(id.slice(1)))
    .sort((a, b) => a - b);
  const contiguous = numbers.length === bank.length && numbers.every((value, index) => value === index + 1);
  if (!contiguous) {
    issues.push({
      questionId: 'BANK',
      message: `题号必须从 T01 起递增连续，实际为 ${bank.map((question) => question.id).join(',') || '（空）'}`,
    });
  }

  for (const question of bank) {
    if (!inSet(question.module, PHYSICS_MODULES)) {
      issues.push({ questionId: question.id, message: `未知模块：${question.module}` });
    }
  }

  return issues;
}
