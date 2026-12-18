import { describe, expect, it } from 'vitest';
import { questionTemplates as QUESTION_BANK } from '../data/questions';
import { getTemplateMatchMeta } from '../data/templateMatchMeta';
import { matchQuestionTemplates } from './modelMatcher';

describe('modelMatcher 与 30 题物理特征词库', () => {
  it('全部内置题模型均配置了特征摘要与核心关键词', () => {
    for (const question of QUESTION_BANK) {
      const meta = getTemplateMatchMeta(question.id);
      expect(meta, `${question.id} 缺少特征词配置`).toBeDefined();
      expect(meta?.featureSummary.trim().length).toBeGreaterThan(5);
      expect(meta?.coreKeywords.length).toBeGreaterThanOrEqual(4);
    }
  });

  it.each([
    ['汽车以 20 m/s 刹车做匀减速直线运动，求 6 s 内位移', 'T02'],
    ['两滑块在光滑水平面上发生完全非弹性碰撞后粘在一起共速，求动能损失', 'T07'],
    ['平行板电容器充电后断开电源，增大极板间距 d，场强和电势差如何变化', 'T09'],
    ['带电粒子垂直射入有界匀强磁场，离开磁场时偏转角为 30 度，求轨道半径', 'T27'],
    ['简谐横波 y-x 波形图如图所示，用上下坡法判断质点振动方向', 'T29'],
    ['光电效应实验中 Ek-ν 图像斜率和截距分别代表普朗克常量和逸出功', 'T30'],
    ['光电效应 Ek-v 图像 斜率 逸出功', 'T30'],
    ['v-t图 面积 负位移 路程', 'T25'],
    ['p-V图 等压膨胀 对外做功', 'T28'],
    ['y-x图 上下坡法 振动方向', 'T29'],
    ['T15', 'T15'],
  ])('输入真实题干「%s」能将 %s 排在推荐首位', (text, expectedId) => {
    const candidates = matchQuestionTemplates({ text }, QUESTION_BANK);
    expect(candidates.length).toBeGreaterThan(0);
    expect(candidates[0].template.id).toBe(expectedId);
    expect(candidates[0].matchedTerms.length).toBeGreaterThan(0);
    expect(candidates[0].confidence).toBeGreaterThan(0);
    expect(candidates[0].confidence).toBeLessThanOrEqual(1);
  });

  it('支持按物理模块过滤候选模型', () => {
    const candidates = matchQuestionTemplates(
      { text: '图像 面积 路程', moduleFilter: '热学' },
      QUESTION_BANK,
    );
    expect(candidates.length).toBeGreaterThan(0);
    expect(candidates.every((item) => item.template.module === '热学')).toBe(true);
  });

  it('空文本或无关文本安全返回空列表', () => {
    expect(matchQuestionTemplates({ text: '   ' }, QUESTION_BANK)).toEqual([]);
    expect(matchQuestionTemplates({ text: '语文古诗词默写' }, QUESTION_BANK)).toEqual([]);
  });

  it('扩展题号包含正则元字符时仍安全匹配不抛错', () => {
    const customBank = [
      {
        ...QUESTION_BANK[0],
        id: 'E01+1',
      },
    ];
    const matched = matchQuestionTemplates({ text: 'E01+1' }, customBank);
    expect(matched).toHaveLength(1);
    expect(matched[0].template.id).toBe('E01+1');
  });
});
