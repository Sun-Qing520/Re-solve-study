import {
  DIFFICULTY_LABELS,
  SCORE_BAND_CONFIGS,
  type ScoreBand,
} from '../types/difficulty';
import { Button } from './Button';
import { Modal } from './Modal';

interface ScoreBandDialogProps {
  readonly open: boolean;
  readonly currentBand: ScoreBand | null;
  readonly onSelectBand: (band: ScoreBand) => void;
  readonly onSelectAll: () => void;
  readonly onClose: () => void;
}

/**
 * 随时切换物理分数段的弹窗，切换后立即同步摸底与题模型库的默认难度筛选。
 */
export function ScoreBandDialog({
  open,
  currentBand,
  onSelectBand,
  onSelectAll,
  onClose,
}: ScoreBandDialogProps) {
  return (
    <Modal
      open={open}
      wide
      title="切换物理分数段"
      subtitle="按 100 分制选择当前水平，摸底与题模型库将自动聚焦对应难度的题目。"
      onClose={onClose}
      footer={
        <Button variant="secondary" onClick={onClose}>
          关闭
        </Button>
      }
    >
      <div className="space-y-2.5">
        {SCORE_BAND_CONFIGS.map((config) => {
          const isCurrent = currentBand === config.id;
          return (
            <button
              key={config.id}
              type="button"
              aria-pressed={isCurrent}
              onClick={() => {
                onSelectBand(config.id);
                onClose();
              }}
              className={`block w-full border p-4 text-left ${
                isCurrent
                  ? 'border-2 border-ink bg-mark/45'
                  : 'border-ink/20 bg-paper hover:border-ink/60 hover:bg-mist/50'
              }`}
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="text-[16px] font-semibold text-ink">
                  {config.rangeLabel} · {config.title}
                </p>
                <span className="text-[12px] text-ink/60">
                  精准难度：{DIFFICULTY_LABELS[config.targetDifficulty]}
                  {isCurrent ? '（当前）' : ''}
                </span>
              </div>
              <p className="mt-1 text-[13px] leading-6 text-ink/65">{config.strategy}</p>
            </button>
          );
        })}

        <button
          type="button"
          aria-pressed={currentBand === null}
          onClick={() => {
            onSelectAll();
            onClose();
          }}
          className={`block w-full border p-3.5 text-left ${
            currentBand === null
              ? 'border-2 border-ink bg-mark/45'
              : 'border-ink/20 bg-paper hover:border-ink/60 hover:bg-mist/50'
          }`}
        >
          <p className="text-[15px] font-medium text-ink">
            全部难度（不按分数段限定）{currentBand === null ? ' · 当前' : ''}
          </p>
          <p className="mt-0.5 text-[13px] leading-5 text-ink/60">
            同时展示基础、中档、拔高全部题型，适合考前综合通刷。
          </p>
        </button>
      </div>
    </Modal>
  );
}
