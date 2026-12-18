import { getTemplateMatchMeta } from '../../data/templateMatchMeta';
import type { ModelMatchCandidate } from '../../lib/modelMatcher';
import { PHYSICS_MODULES } from '../../types/question';
import type { PhysicsModule, QuestionTemplate } from '../../types/question';

const CONFIDENCE_LABELS: Record<ModelMatchCandidate['confidenceLevel'], string> = {
  high: '高匹配',
  medium: '参考匹配',
  low: '弱相关',
};

interface TemplatePickerProps {
  readonly bank: readonly QuestionTemplate[];
  readonly candidates: readonly ModelMatchCandidate[];
  readonly manualCatalog: readonly QuestionTemplate[];
  readonly selectedTemplateId: string;
  readonly moduleFilter: PhysicsModule | 'all';
  readonly manualQuery: string;
  readonly setModuleFilter: (value: PhysicsModule | 'all') => void;
  readonly setManualQuery: (value: string) => void;
  readonly pickCandidate: (candidate: ModelMatchCandidate) => void;
  readonly pickManualTemplate: (templateId: string) => void;
}

/** 题模型选择：自动推荐候选 + 按模块 / 关键词手动浏览全部题模型。 */
export function TemplatePicker({
  bank,
  candidates,
  manualCatalog,
  selectedTemplateId,
  moduleFilter,
  manualQuery,
  setModuleFilter,
  setManualQuery,
  pickCandidate,
  pickManualTemplate,
}: TemplatePickerProps) {
  return (
    <>
      {candidates.length > 0 ? (
        <div className="space-y-2" aria-label="自动推荐匹配题型">
          <p className="text-[13px] font-medium text-ink/70">
            自动推荐匹配题型（点击确认或下方改选）
          </p>
          <div className="space-y-1.5">
            {candidates.map((candidate) => {
              const isSelected = selectedTemplateId === candidate.template.id;
              return (
                <button
                  key={candidate.template.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => pickCandidate(candidate)}
                  className={`block w-full border px-3 py-2.5 text-left transition-colors ${
                    isSelected
                      ? 'border-ink bg-mark/70'
                      : 'border-ink/20 bg-paper hover:border-ink/50 hover:bg-mist/50'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[14px] font-medium text-ink">
                      <span className="mr-1.5 font-mono text-[13px] text-ink/60">
                        {candidate.template.id}
                      </span>
                      {candidate.template.title}
                    </span>
                    <span
                      className={`border px-1.5 py-0.5 text-[11px] leading-4 ${
                        candidate.confidenceLevel === 'high'
                          ? 'border-ink bg-ink text-paper'
                          : 'border-ink/25 text-ink/65'
                      }`}
                    >
                      {CONFIDENCE_LABELS[candidate.confidenceLevel]}
                    </span>
                  </div>
                  <p className="mt-1 text-[12px] leading-5 text-ink/65">
                    {candidate.featureSummary}
                  </p>
                  {candidate.matchedTerms.length > 0 ? (
                    <p className="mt-1 text-[12px] text-ink/50">
                      命中特征：{candidate.matchedTerms.join('、')}
                    </p>
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
      
      {/* 手动按模块浏览全部题模型 */}
      <div className="space-y-2 border border-ink/15 bg-mist/25 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[13px] font-medium text-ink/75">
            全部题模型浏览（共 {bank.length} 类）
          </span>
          <input
            type="search"
            value={manualQuery}
            onChange={(event) => setManualQuery(event.target.value)}
            placeholder="按题号或关键词筛选"
            aria-label="筛选题模型"
            className="w-44 border border-ink/25 bg-paper px-2.5 py-1 text-[13px] text-ink placeholder:text-ink/35"
          />
        </div>
      
        <div role="group" aria-label="按模块筛选题模型" className="flex flex-wrap gap-1.5">
          {(['all', ...PHYSICS_MODULES] as const).map((mod) => {
            const active = moduleFilter === mod;
            return (
              <button
                key={mod}
                type="button"
                aria-pressed={active}
                onClick={() => setModuleFilter(mod)}
                className={`min-h-[34px] border px-2.5 text-[12px] ${
                  active
                    ? 'border-ink bg-ink font-medium text-paper'
                    : 'border-ink/20 bg-paper text-ink/70 hover:border-ink/50 hover:text-ink'
                }`}
              >
                {mod === 'all' ? '全部' : mod}
              </button>
            );
          })}
        </div>
      
        <div className="max-h-48 space-y-1 overflow-y-auto pr-1">
          {manualCatalog.length === 0 ? (
            <p className="py-4 text-center text-[13px] text-ink/50">
              当前筛选下没有匹配的题模型，请换一个模块或清空关键词。
            </p>
          ) : (
            manualCatalog.map((item) => {
              const isSelected = selectedTemplateId === item.id;
              const meta = getTemplateMatchMeta(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => pickManualTemplate(item.id)}
                  className={`block w-full border px-2.5 py-2 text-left ${
                    isSelected
                      ? 'border-ink bg-mark/70'
                      : 'border-ink/15 bg-paper hover:border-ink/45 hover:bg-mist/50'
                  }`}
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="text-[13px] font-medium text-ink">
                      <span className="mr-1.5 font-mono text-[12px] text-ink/55">
                        {item.id}
                      </span>
                      {item.title}
                    </span>
                    <span className="text-[11px] text-ink/45">
                      {item.module}
                      {item.diagram ? ' · 含图' : ''}
                    </span>
                  </div>
                  {meta ? (
                    <p className="mt-0.5 text-[12px] leading-5 text-ink/55">
                      {meta.featureSummary}
                    </p>
                  ) : null}
                </button>
              );
            })
          )}
        </div>
      </div>
    </>
  );
}
