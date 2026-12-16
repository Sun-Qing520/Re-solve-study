import { describe, expect, it } from 'vitest';
import { isQuestionDiagram } from '../../types/diagram';
import { generateVariant, validateVariant } from './index';

const AT = new Date('2026-12-16T08:00:00.000Z');
const SEEDS = [0, 1, 7, 42, 101, 256, 999, 2026, 4096, 8888] as const;
const DIAGRAM_IDS = ['T25', 'T26', 'T27', 'T28', 'T29', 'T30'] as const;

describe('T25—T30 图片题变式生成与配图同步', () => {
  it.each(DIAGRAM_IDS)('%s 在多组种子下均通过全量校验并同步生成合法配图', (templateId) => {
    const stems = new Set<string>();
    for (const seed of SEEDS) {
      const snapshot = generateVariant(templateId, seed, AT);
      expect(validateVariant(snapshot)).toEqual([]);
      expect(snapshot.diagram).toBeDefined();
      expect(isQuestionDiagram(snapshot.diagram)).toBe(true);
      // 确定性：同种子再次生成完全一致
      expect(generateVariant(templateId, seed, AT)).toEqual(snapshot);
      stems.add(snapshot.stem);
    }
    expect(stems.size).toBeGreaterThanOrEqual(2);
  });
});
