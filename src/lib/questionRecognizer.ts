import type { PhysicsModule, QuestionTemplate } from '../types/question';
import type { ModelMatchMethod } from '../types/wrongQuestion';
import { matchQuestionTemplates } from './modelMatcher';
import type { ModelMatchCandidate } from './modelMatcher';

export interface RecognitionInput {
  /** 用户输入的题干或物理关键词。 */
  readonly text?: string;
  /** 用户拍摄或上传的原题图片（压缩后或原始 Blob）。 */
  readonly imageBlob?: Blob;
  /** 原始文件名（可选，便于调试或下阶段识别提示）。 */
  readonly fileName?: string;
}

export interface RecognitionResult {
  /** 提取后的文本内容（本阶段直接归一化用户文本，下阶段由 OCR/视觉引擎产出）。 */
  readonly extractedText: string;
  /** 可选识别出的物理模块提示。 */
  readonly detectedModule?: PhysicsModule;
  /** 可选识别出的物理特征词列表。 */
  readonly extractedKeywords?: readonly string[];
  /** 提供方标识，用于日志与后续诊断追踪。 */
  readonly providerId: string;
  /** ready 表示已完成文本提取；needs_manual_text 表示仅传图但当前未接入 OCR。 */
  readonly status: 'ready' | 'needs_manual_text';
  /** 面向用户的透明提示文案。 */
  readonly notice?: string;
}

/**
 * 可插拔的错题识别接口：
 * 下阶段接入本地 OCR（如 Tesseract/ONNX）或外部视觉识别 API 时，
 * 只需实现本接口并调用 registerQuestionRecognizer，即可复用完整的题型匹配与录入 UI。
 */
export interface QuestionRecognizer {
  readonly id: string;
  readonly label: string;
  readonly supportsImageOcr: boolean;
  recognize(input: RecognitionInput): Promise<RecognitionResult>;
}

/** 当前阶段默认内置的零依赖文本识别器：不做图片 OCR，诚实提示并复用关键词匹配。 */
export const LOCAL_TEXT_RECOGNIZER: QuestionRecognizer = {
  id: 'local-text-v1',
  label: '本地物理特征词匹配（未启用图片 OCR）',
  supportsImageOcr: false,
  async recognize(input: RecognitionInput): Promise<RecognitionResult> {
    const normalizedText = (input.text ?? '').trim();
    if (!normalizedText && input.imageBlob) {
      return {
        extractedText: '',
        providerId: 'local-text-v1',
        status: 'needs_manual_text',
        notice:
          '当前版本暂未启用图片自动识字（已预留识别接口）；可输入 2—3 个题干关键词实时推荐题型，或在下方按模块手动选择。',
      };
    }
    return {
      extractedText: normalizedText,
      providerId: 'local-text-v1',
      status: 'ready',
    };
  },
};

let activeRecognizer: QuestionRecognizer = LOCAL_TEXT_RECOGNIZER;

export function getQuestionRecognizer(): QuestionRecognizer {
  return activeRecognizer;
}

export function registerQuestionRecognizer(recognizer: QuestionRecognizer): void {
  activeRecognizer = recognizer;
}

export function resetQuestionRecognizer(): void {
  activeRecognizer = LOCAL_TEXT_RECOGNIZER;
}

export interface RecognizeAndMatchOptions {
  readonly moduleFilter?: PhysicsModule | 'all';
  readonly limit?: number;
  readonly recognizer?: QuestionRecognizer;
}

export interface RecognizeAndMatchOutput {
  readonly recognition: RecognitionResult;
  readonly candidates: readonly ModelMatchCandidate[];
  /** 若用户采纳推荐结果，默认记录的归类方式。 */
  readonly suggestedMethod: ModelMatchMethod;
}

/**
 * 统一的「识别 → 题型匹配」两段式管道：
 * 当前阶段完成「文本/关键词 → 推荐 Top 题型」，下阶段替换 recognizer 即可自动升级为「拍照识题 → 自动匹配题型」。
 */
export async function recognizeAndMatchQuestion(
  input: RecognitionInput,
  bank: readonly QuestionTemplate[],
  options: RecognizeAndMatchOptions = {},
): Promise<RecognizeAndMatchOutput> {
  const provider = options.recognizer ?? activeRecognizer;
  const recognition = await provider.recognize(input);
  const candidates = matchQuestionTemplates(
    {
      text: recognition.extractedText,
      extraKeywords: recognition.extractedKeywords,
      moduleHint: recognition.detectedModule,
      moduleFilter: options.moduleFilter,
      hasImage: Boolean(input.imageBlob),
      limit: options.limit ?? 5,
    },
    bank,
  );
  const suggestedMethod: ModelMatchMethod =
    provider.supportsImageOcr && input.imageBlob ? 'auto_recognized' : 'keyword_suggested';

  return {
    recognition,
    candidates,
    suggestedMethod,
  };
}
