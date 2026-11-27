import { findQuestionById } from '../../data/questions';
import { OPTION_IDS, VARIANT_KINDS } from '../../types/question';
import type { QuestionTemplate } from '../../types/question';
import { VARIANT_TEMPLATE_IDS } from '../../types/variant';
import type { VariantSnapshot } from '../../types/variant';
import { validateQuestion } from '../questionValidation';
import { applyVariant } from './apply';

function looksLikeSnapshot(value: VariantSnapshot | QuestionTemplate): value is VariantSnapshot {
  return (value as Partial<VariantSnapshot>).templateId !== undefined;
}

function checkIdentity(snapshot: VariantSnapshot, issues: string[]): void {
  if (!(VARIANT_TEMPLATE_IDS as readonly string[]).includes(snapshot.templateId)) {
    issues.push(`变式快照引用了尚未接入变式的题目：${snapshot.templateId}`);
  }
  if (!(VARIANT_KINDS as readonly string[]).includes(snapshot.kind)) {
    issues.push(`未知变式类型：${String(snapshot.kind)}`);
  }
  if (!Number.isInteger(snapshot.seed) || snapshot.seed < 0) {
    issues.push(`变式种子不合法：${String(snapshot.seed)}`);
  }
  if (!snapshot.generatedAt) {
    issues.push('变式快照缺少生成时间');
  }
  const params = snapshot.params as Record<string, unknown> | undefined;
  if (typeof params !== 'object' || params === null) {
    issues.push('变式快照缺少参数表');
    return;
  }
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') {
      issues.push(`变式参数 ${key} 为空`);
    } else if (typeof value === 'number' && !Number.isFinite(value)) {
      issues.push(`变式参数 ${key} 不是有限数值：${String(value)}`);
    }
  }
}

function checkContent(snapshot: VariantSnapshot, issues: string[]): void {
  const ids = snapshot.options.map((option) => option.id);
  if (ids.join('') !== OPTION_IDS.join('')) {
    issues.push(`变式选项编号应为 ${OPTION_IDS.join('/')}，实际 ${ids.join('/') || '（空）'}`);
  }
  for (const text of [...snapshot.options.map((option) => option.text), snapshot.stem]) {
    if (/NaN|Infinity|undefined|\[object Object\]/.test(text)) {
      issues.push(`变式文本含非法占位内容：${text}`);
    }
  }
  if (snapshot.hints.length !== 3) {
    issues.push(`变式提示应为 3 级，实际 ${snapshot.hints.length} 级`);
  }
  if (snapshot.solutionSteps.length < 2) {
    issues.push(`变式分步解析至少 2 步，实际 ${snapshot.solutionSteps.length} 步`);
  }
}

/**
 * 校验一份变式快照：先查快照自身的身份与结构，再套用题模型走题库级校验，
 * 保证动态生成的题面与静态种子题遵守同一套规则。
 * 传入题模型时退化为题库校验。
 */
export function validateVariant(candidate: VariantSnapshot | QuestionTemplate): string[] {
  if (!looksLikeSnapshot(candidate)) {
    return validateQuestion(candidate);
  }
  const issues: string[] = [];
  checkIdentity(candidate, issues);
  checkContent(candidate, issues);
  const template = findQuestionById(candidate.templateId);
  if (template) {
    issues.push(...validateQuestion(applyVariant(template, candidate)));
  }
  return issues;
}
