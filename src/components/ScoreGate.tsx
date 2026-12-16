import { useMemo, useState } from 'react';
import { questionTemplates } from '../data/questions';
import {
  DIFFICULTY_LABELS,
  SCORE_BAND_CONFIGS,
  type QuestionDifficulty,
  type ScoreBand,
} from '../types/difficulty';

interface ScoreGateProps {
  readonly initialBand?: ScoreBand | null;
  readonly onSelectBand: (band: ScoreBand) => void;
  readonly onSkip: () => void;
}

/**
 * 进入程序前的分数选择板块（v0.6.0）：
 * 按高考物理 100 分制分为三个区间（60 分以下 / 60–80 分 / 80 分以上），
 * 精准定制摸底与题模型库的默认难度，后续可随时在侧边栏切换。
 */
export function ScoreGate({ initialBand = null, onSelectBand, onSkip }: ScoreGateProps) {
  const [picked, setPicked] = useState<ScoreBand>(initialBand ?? 'from_60_to_80');

  const countsByDifficulty = useMemo(() => {
    const counts: Record<QuestionDifficulty, { total: number; diagrams: number }> = {
      basic: { total: 0, diagrams: 0 },
      medium: { total: 0, diagrams: 0 },
      hard: { total: 0, diagrams: 0 },
    };
    for (const q of questionTemplates) {
      const diff = q.difficulty ?? 'medium';
      counts[diff].total += 1;
      if (q.diagram) {
        counts[diff].diagrams += 1;
      }
    }
    return counts;
  }, []);

  const activeConfig = SCORE_BAND_CONFIGS.find((item) => item.id === picked) ?? SCORE_BAND_CONFIGS[1];

  return (
    <div className="min-h-screen bg-paper text-ink">
      <main className="mx-auto flex min-h-screen w-full max-w-[56rem] flex-col justify-center px-4 py-10 sm:px-6 lg:py-14">
        <header className="border-b-2 border-ink pb-5">
          <p className="flex items-baseline gap-2.5">
            <span className="font-kai text-[30px] leading-none tracking-[0.12em]">再解</span>
            <span className="font-mono text-[13px] tracking-wide text-ink/45">Re-solve</span>
            <span className="text-[13px] text-ink/45">· 高考物理错题复训工作台</span>
          </p>
          <h1 className="mt-4 text-[26px] font-semibold leading-snug tracking-tight sm:text-[30px]">
            进入前，先选你目前的物理分数段
          </h1>
          <p className="mt-2 max-w-[42rem] text-[15px] leading-7 text-ink/65">
            系统按高考物理 100 分制划分为三个区间，据此为你精准定制摸底与题库的默认难度——既不被偏难题劝退，也不在已稳拿的基础题上浪费时间。进入后随时可以切换。
          </p>
        </header>

        <section className="mt-7" aria-label="选择物理分数区间">
          <div className="grid gap-4 md:grid-cols-3">
            {SCORE_BAND_CONFIGS.map((config) => {
              const isSelected = picked === config.id;
              const stats = countsByDifficulty[config.targetDifficulty];
              return (
                <button
                  key={config.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setPicked(config.id)}
                  className={`flex flex-col justify-between border p-5 text-left transition-colors ${
                    isSelected
                      ? 'border-2 border-ink bg-mark/45'
                      : 'border-ink/25 bg-paper hover:border-ink/60 hover:bg-mist/50'
                  }`}
                >
                  <div>
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-mono text-[13px] font-semibold text-ink/60">
                        {config.rangeLabel}
                      </span>
                      <span
                        className={`border px-1.5 py-0.5 text-[11px] font-medium ${
                          isSelected
                            ? 'border-ink bg-ink text-paper'
                            : 'border-ink/25 text-ink/65'
                        }`}
                      >
                        精准匹配：{DIFFICULTY_LABELS[config.targetDifficulty]}
                      </span>
                    </div>

                    <h2 className="mt-3 text-[20px] font-semibold leading-tight text-ink">
                      {config.title}
                    </h2>
                    <p className="mt-2 text-[14px] leading-6 text-ink/70">{config.subtitle}</p>
                  </div>

                  <div className="mt-5 border-t border-ink/15 pt-3 text-[12px] leading-5 text-ink/55">
                    <p>
                      定制核心题库：<strong className="font-semibold text-ink">{stats.total} 道</strong>
                      （含 {stats.diagrams} 道常考图片题）
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="mt-5 border-l-2 border-ink bg-mist/50 px-4 py-3 text-[14px] leading-6 text-ink/80">
            <span className="font-medium text-ink">
              已选「{activeConfig.rangeLabel} · {activeConfig.title}」：
            </span>
            {activeConfig.strategy}
          </div>
        </section>

        <footer className="mt-7 flex flex-wrap items-center justify-between gap-4 border-t border-ink/15 pt-5">
          <button
            type="button"
            onClick={() => onSelectBand(picked)}
            className="inline-flex min-h-[48px] items-center justify-center border border-ink bg-ink px-7 text-[15px] font-medium text-paper hover:bg-ink/80 active:bg-ink/70"
          >
            按「{activeConfig.rangeLabel}」精准进入工作台 →
          </button>

          <button
            type="button"
            onClick={onSkip}
            className="inline-flex min-h-[44px] items-center text-[14px] text-ink/55 hover:text-ink"
          >
            <span className="note-underline">暂不限定分数段，查看全部 {questionTemplates.length} 题</span>
          </button>
        </footer>
      </main>
    </div>
  );
}
