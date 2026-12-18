import { afterEach, describe, expect, it } from 'vitest';
import { questionTemplates as QUESTION_BANK } from '../data/questions';
import {
  getQuestionRecognizer,
  LOCAL_TEXT_RECOGNIZER,
  recognizeAndMatchQuestion,
  registerQuestionRecognizer,
  resetQuestionRecognizer,
} from './questionRecognizer';
import type { QuestionRecognizer } from './questionRecognizer';

describe('questionRecognizer 可插拔识别与匹配管道', () => {
  afterEach(() => {
    resetQuestionRecognizer();
  });

  it('默认内置识别器在仅传图未输文字时诚实提示未启用 OCR', async () => {
    expect(getQuestionRecognizer().id).toBe(LOCAL_TEXT_RECOGNIZER.id);
    const fakeImage = new Blob(['fake-image'], { type: 'image/png' });
    const result = await recognizeAndMatchQuestion({ imageBlob: fakeImage }, QUESTION_BANK);

    expect(result.recognition.status).toBe('needs_manual_text');
    expect(result.recognition.notice).toContain('未启用图片自动识字');
    expect(result.candidates).toEqual([]);
    expect(result.suggestedMethod).toBe('keyword_suggested');
  });

  it('默认识别器输入文本时返回特征词推荐与 keyword_suggested 方式', async () => {
    const result = await recognizeAndMatchQuestion(
      { text: '理想变压器原线圈电压不变，副线圈负载电阻增大' },
      QUESTION_BANK,
    );
    expect(result.recognition.status).toBe('ready');
    expect(result.candidates[0]?.template.id).toBe('T17');
    expect(result.suggestedMethod).toBe('keyword_suggested');
  });

  it('下阶段注册支持 OCR 的识别器后，传图即可自动提取并匹配为 auto_recognized', async () => {
    const mockOcrRecognizer: QuestionRecognizer = {
      id: 'mock-vision-ocr',
      label: '模拟视觉识别引擎',
      supportsImageOcr: true,
      async recognize(input) {
        return {
          extractedText: input.imageBlob
            ? '带电粒子垂直射入有界匀强磁场，偏转角为 60 度，求轨道半径'
            : (input.text ?? ''),
          detectedModule: '电磁学',
          extractedKeywords: ['有界磁场', '偏转角'],
          providerId: 'mock-vision-ocr',
          status: 'ready',
        };
      },
    };
    registerQuestionRecognizer(mockOcrRecognizer);

    const fakeImage = new Blob(['img'], { type: 'image/jpeg' });
    const result = await recognizeAndMatchQuestion({ imageBlob: fakeImage }, QUESTION_BANK);
    expect(result.recognition.providerId).toBe('mock-vision-ocr');
    expect(result.candidates[0]?.template.id).toBe('T27');
    expect(result.suggestedMethod).toBe('auto_recognized');
  });
});
