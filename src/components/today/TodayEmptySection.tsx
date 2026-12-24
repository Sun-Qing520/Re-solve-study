import { Link } from 'react-router-dom';
import { DIFFICULTY_LABELS, type ScoreBandConfig } from '../../types/difficulty';

interface TodayEmptySectionProps {
  readonly total: number;
  readonly matchedTotal: number;
  readonly passedCount: number;
  readonly bandConfig: ScoreBandConfig | null;
  readonly demoRecordCount: number;
  readonly onResetScoreBand: () => void;
  readonly onOpenCustomEntry: () => void;
  readonly onOpenIntro: () => void;
  readonly onLoadDemo: () => void;
}

/** 今日页空白态：引导进入纯净摸底做题、录入自有错题或一键体验演示记录。 */
export function TodayEmptySection({
  total,
  matchedTotal,
  passedCount,
  bandConfig,
  demoRecordCount,
  onResetScoreBand,
  onOpenCustomEntry,
  onOpenIntro,
  onLoadDemo,
}: TodayEmptySectionProps) {
  return (
    <div className="mt-7 space-y-5">
      <section className="border-2 border-ink bg-paper p-6" aria-labelledby="start-screen-heading">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 id="start-screen-heading" className="text-[20px] font-semibold text-ink">
            进入纯净做题，找出真正会错的题
          </h3>
          {passedCount > 0 ? (
            <span className="text-[13px] tabular-nums text-ink/55">
              已会 {passedCount}/{total} 题
            </span>
          ) : null}
        </div>
        <p className="mt-2 text-[15px] leading-7 text-ink/65">
          {bandConfig
            ? `已按你的「${bandConfig.rangeLabel} · ${bandConfig.title}」区间精准定制 ${matchedTotal} 道${DIFFICULTY_LABELS[bandConfig.targetDifficulty]}题（全库共 ${total} 题，做题时可随时切换难度）。`
            : `系统从全部 ${total} 道高考物理高频题中出题，做题时界面无多余干扰；答对自动记住已会，答错一键加入错题本。`}
        </p>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onResetScoreBand}
            className="inline-flex min-h-[44px] items-center text-[13px] text-ink/55 hover:text-ink"
          >
            <span className="note-underline">重新选择分数段</span>
          </button>
          <div className="flex flex-wrap items-center justify-end gap-3">
            <Link
              to="/bank"
              className="inline-flex min-h-[48px] items-center justify-center border border-ink/30 bg-paper px-4 text-[15px] font-medium text-ink hover:border-ink hover:bg-mist"
            >
              先浏览全部 {total} 题
            </Link>
            <button
              type="button"
              onClick={onOpenCustomEntry}
              className="inline-flex min-h-[48px] items-center justify-center border border-ink/50 bg-paper px-4 text-[15px] font-medium text-ink hover:border-ink hover:bg-mark/50"
            >
              录入我的错题
            </button>
            <button
              type="button"
              onClick={onOpenIntro}
              className="inline-flex min-h-[48px] items-center justify-center border border-ink bg-ink px-6 text-[15px] font-medium text-paper hover:bg-ink/80 active:bg-ink/70"
            >
              开始做题 →
            </button>
          </div>
        </div>
      </section>

      <div className="flex flex-col gap-3 border border-ink/20 bg-mist/40 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div className="min-w-0">
          <p className="text-[15px] font-medium leading-6 text-ink">
            想先看完整 1·3·7·14·30 天回测效果？一键载入 {demoRecordCount} 条演示记录
          </p>
          <p className="mt-0.5 text-[13px] leading-5 text-ink/55">
            包含今日到期、逾期回测、待复训和阶段掌握示例，随时可在「错题本」一键清空恢复空白。
          </p>
        </div>
        <button
          type="button"
          onClick={onLoadDemo}
          className="inline-flex min-h-[44px] shrink-0 items-center justify-center border border-ink/40 bg-paper px-4 text-[14px] font-medium text-ink hover:border-ink hover:bg-mark/50"
        >
          一键体验演示数据
        </button>
      </div>
    </div>
  );
}
