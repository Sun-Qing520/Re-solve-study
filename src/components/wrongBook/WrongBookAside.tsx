import { AsideBlock } from '../Workbench';
import {
  WRONG_QUESTION_STATUS_DESCRIPTIONS,
  WRONG_QUESTION_STATUS_LABELS,
} from '../../data/labels';
import { WRONG_QUESTION_STATUSES } from '../../types/wrongQuestion';

interface WrongBookAsideProps {
  readonly recordCount: number;
  readonly passedCount: number;
  readonly handleExportBackup: () => void;
  readonly onOpenBackup: () => void;
  readonly requestLoadDemo: () => void;
  readonly onRequestClear: () => void;
}

/** 错题本侧栏：状态说明与本地数据备份、演示、清空入口。 */
export function WrongBookAside({
  recordCount,
  passedCount,
  handleExportBackup,
  onOpenBackup,
  requestLoadDemo,
  onRequestClear,
}: WrongBookAsideProps) {
  return (
    <>
      <AsideBlock title="状态说明">
        <ul className="space-y-1.5">
          {WRONG_QUESTION_STATUSES.map((status) => (
            <li key={status}>
              <span className="font-medium text-ink/75">
                {WRONG_QUESTION_STATUS_LABELS[status]}
              </span>
              <span className="block text-[12px] leading-5 text-ink/45">
                {WRONG_QUESTION_STATUS_DESCRIPTIONS[status]}
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-[12px] leading-5 text-ink/40">
          当天复训通过只算「当次复训通过」，完成 1、3、7、14、30 天五轮回测才进入阶段掌握。
        </p>
      </AsideBlock>

      <AsideBlock title="我的数据与备份">
        <p>
          错题、初筛已会与全部尝试只保存在当前浏览器；可随时导出 JSON 备份或跨设备导入恢复。
        </p>
        <div className="mt-3 flex flex-col items-stretch gap-2">
          <button
            type="button"
            onClick={handleExportBackup}
            disabled={recordCount === 0 && passedCount === 0}
            className="inline-flex min-h-[44px] items-center justify-center border border-ink bg-ink px-4 text-[14px] font-medium text-paper hover:bg-ink/80 disabled:cursor-not-allowed disabled:border-ink/15 disabled:bg-ink/5 disabled:text-ink/35"
          >
            导出 JSON 备份
          </button>
          <button
            type="button"
            onClick={onOpenBackup}
            className="inline-flex min-h-[44px] items-center justify-center border border-ink/30 px-4 text-[14px] font-medium text-ink hover:border-ink hover:bg-mist"
          >
            导入 JSON 备份
          </button>
          <button
            type="button"
            onClick={requestLoadDemo}
            className="inline-flex min-h-[44px] items-center justify-center border border-ink/20 px-4 text-[14px] text-ink/75 hover:border-ink hover:bg-mist hover:text-ink"
          >
            载入演示数据
          </button>
          <button
            type="button"
            onClick={onRequestClear}
            disabled={recordCount === 0}
            className="inline-flex min-h-[44px] items-center justify-center border border-signal bg-signal px-4 text-[14px] font-medium text-ink hover:bg-signal/85 disabled:cursor-not-allowed disabled:border-ink/15 disabled:bg-ink/5 disabled:text-ink/35"
          >
            恢复空白数据
          </button>
        </div>
        {recordCount === 0 ? (
          <p className="mt-2 text-[12px] leading-5 text-ink/40">
            当前没有错题记录，「恢复空白数据」暂时不可用。
          </p>
        ) : null}
      </AsideBlock>
    </>
  );
}
