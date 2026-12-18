import { getTemplateMatchMeta } from '../data/templateMatchMeta';
import type { PhysicsModule, QuestionTemplate } from '../types/question';

export type MatchConfidenceLevel = 'high' | 'medium' | 'low';

export interface ModelMatchQuery {
  /** 用户输入的题干/关键词，或识别引擎提取的文本。 */
  readonly text: string;
  /** 可选模块限定（用户主动筛选模块时生效）。 */
  readonly moduleFilter?: PhysicsModule | 'all';
  /** 可选识别引擎推断的模块提示（仅加权，不硬排除）。 */
  readonly moduleHint?: PhysicsModule;
  /** 可选额外特征词（如识别引擎提取的物理名词）。 */
  readonly extraKeywords?: readonly string[];
  /** 是否上传了原题配图（在已有文本命中时轻微加权图片题模型）。 */
  readonly hasImage?: boolean;
  /** 最多返回候选条数，默认 5。 */
  readonly limit?: number;
}

export interface ModelMatchCandidate {
  readonly template: QuestionTemplate;
  readonly score: number;
  /** 归一化置信度（0—1），供 UI 与后续识别管道复用。 */
  readonly confidence: number;
  readonly confidenceLevel: MatchConfidenceLevel;
  readonly matchedTerms: readonly string[];
  readonly featureSummary: string;
}

function normalizeForMatch(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/ν/g, 'v')
    .replace(/[－—–]/g, '-')
    .replace(/[，。；：！？、（）()[\]【】《》“”‘’'"\s]+/g, ' ')
    .trim();
}

function escapeRegex(raw: string): string {
  return raw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function splitSegments(raw: string): string[] {
  return raw
    .split(/[、，,：:；;\s/()（）]+/)
    .map((part) => part.trim())
    .filter((part) => part.length >= 2);
}

function keywordWeight(term: string): number {
  const compact = term.replace(/\s+/g, '');
  if (compact.length >= 4) {
    return 14;
  }
  if (compact.length >= 2) {
    return 10;
  }
  return 5;
}

function scoreToConfidence(score: number): number {
  if (score <= 0) {
    return 0;
  }
  const value = 1 - Math.exp(-score / 28);
  return Math.min(0.99, Math.round(value * 100) / 100);
}

function toConfidenceLevel(score: number): MatchConfidenceLevel {
  if (score >= 22) {
    return 'high';
  }
  if (score >= 10) {
    return 'medium';
  }
  return 'low';
}

/**
 * 确定性物理题型匹配纯函数：
 * 根据题干/关键词与特征词库，对内置题模型进行透明打分并给出命中依据。
 * 同样作为下阶段 OCR / 视觉识别提取文本后的统一题型归类后端。
 */
export function matchQuestionTemplates(
  query: ModelMatchQuery,
  bank: readonly QuestionTemplate[],
): readonly ModelMatchCandidate[] {
  const combinedRaw = [query.text, ...(query.extraKeywords ?? [])].join(' ');
  const normalized = normalizeForMatch(combinedRaw);
  const compact = normalized.replace(/\s+/g, '');
  const limit = query.limit ?? 5;

  if (!compact) {
    return [];
  }

  const candidates: ModelMatchCandidate[] = [];

  for (const template of bank) {
    if (query.moduleFilter && query.moduleFilter !== 'all' && template.module !== query.moduleFilter) {
      continue;
    }

    const meta = getTemplateMatchMeta(template.id);
    let score = 0;
    const matchedTerms: string[] = [];
    const seen = new Set<string>();

    const addMatch = (term: string, weight: number) => {
      const key = term.toLowerCase();
      if (seen.has(key)) {
        return;
      }
      seen.add(key);
      score += weight;
      matchedTerms.push(term);
    };

    // 1. 直接输入题号（如 T07 / t07），对编号做正则转义兼容后续扩展编号
    const idLower = template.id.toLowerCase();
    const idPattern = new RegExp(`(^|\\s)${escapeRegex(idLower)}($|\\s)`);
    if (idPattern.test(normalized) || compact === idLower) {
      addMatch(template.id, 100);
    }

    // 2. 命中策展物理核心特征词
    if (meta) {
      for (const kw of meta.coreKeywords) {
        const kwNorm = normalizeForMatch(kw);
        const kwCompact = kwNorm.replace(/\s+/g, '');
        if (kwCompact && (normalized.includes(kwNorm) || compact.includes(kwCompact))) {
          addMatch(kw, keywordWeight(kw));
        }
      }
      if (meta.diagramCues) {
        for (const cue of meta.diagramCues) {
          const cueNorm = normalizeForMatch(cue);
          const cueCompact = cueNorm.replace(/\s+/g, '');
          if (cueCompact && (normalized.includes(cueNorm) || compact.includes(cueCompact))) {
            addMatch(cue, 12);
          }
        }
      }
    }

    // 3. 命中知识点片段
    for (const seg of splitSegments(template.knowledgePoint)) {
      const segNorm = normalizeForMatch(seg);
      const segCompact = segNorm.replace(/\s+/g, '');
      if (segCompact.length >= 2 && (normalized.includes(segNorm) || compact.includes(segCompact))) {
        addMatch(seg, 7);
      }
    }

    // 4. 命中题模型标题片段
    for (const seg of splitSegments(template.title)) {
      const segNorm = normalizeForMatch(seg);
      const segCompact = segNorm.replace(/\s+/g, '');
      if (segCompact.length >= 2 && (normalized.includes(segNorm) || compact.includes(segCompact))) {
        addMatch(seg, 6);
      }
    }

    // 5. 文本中包含模块名称（仅作弱信号）
    const modNorm = normalizeForMatch(template.module);
    if (modNorm && normalized.includes(modNorm)) {
      addMatch(template.module, 4);
    }

    if (score === 0) {
      continue;
    }

    if (query.moduleHint && template.module === query.moduleHint) {
      score += 5;
    }
    if (query.hasImage && template.diagram) {
      score += 2;
    }

    candidates.push({
      template,
      score,
      confidence: scoreToConfidence(score),
      confidenceLevel: toConfidenceLevel(score),
      matchedTerms: matchedTerms.slice(0, 6),
      featureSummary: meta?.featureSummary ?? template.knowledgePoint,
    });
  }

  candidates.sort((a, b) => {
    if (b.score !== a.score) {
      return b.score - a.score;
    }
    if (b.matchedTerms.length !== a.matchedTerms.length) {
      return b.matchedTerms.length - a.matchedTerms.length;
    }
    return a.template.id.localeCompare(b.template.id);
  });

  return candidates.slice(0, limit);
}
