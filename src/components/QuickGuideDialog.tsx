import { useNavigate } from 'react-router-dom';
import { Button } from './Button';
import { Modal } from './Modal';

interface QuickGuideDialogProps {
  readonly open: boolean;
  readonly onClose: () => void;
}

const GUIDE_STEPS = [
  {
    step: '01',
    title: '去「题模型库」挑一道你做错过的题',
    detail: '30 道高考物理高频单选模型（含 6 道常考图片题），展开即可看题干、配图与解析。想先热身点「试练一道变式」；真做错的点「我曾做错这道题」。',
  },
  {
    step: '02',
    title: '完成「错因自评」',
    detail: '系统会按典型误选给出检查点建议，由你自己确认真正错因，确认后立即可以开始复训。',
  },
  {
    step: '03',
    title: '做一道「同型新变式」复训',
    detail: '不是死记原题答案，而是换参数或条件重新推算；答错可按级解锁提示，或换一道新变式重测。',
  },
  {
    step: '04',
    title: '按 1、3、7、14、30 天长周期回测，进入阶段掌握',
    detail: '每天打开「今日」页直接点最上面的主按钮处理到期回测。回测答错会退回待复训并记一次复发，防止假掌握。',
  },
] as const;

export function QuickGuideDialog({ open, onClose }: QuickGuideDialogProps) {
  const navigate = useNavigate();

  function jump(to: string) {
    onClose();
    navigate(to);
  }

  return (
    <Modal
      open={open}
      wide
      title="15 秒看懂怎么用"
      subtitle="「再解（Re-solve）」不是错题收藏夹，而是按步骤把做错过的题真正练会的闭环工作台"
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={() => jump('/bank')}>
            去题模型库挑题
          </Button>
          <Button variant="primary" onClick={() => jump('/')}>
            回到今日页
          </Button>
        </>
      }
    >
      <ol className="space-y-3">
        {GUIDE_STEPS.map((item) => (
          <li
            key={item.step}
            className="grid grid-cols-[2rem_minmax(0,1fr)] gap-2 border-b border-ink/10 pb-3 last:border-b-0 last:pb-0"
          >
            <span className="font-mono text-[13px] font-semibold leading-6 text-ink/45">
              {item.step}
            </span>
            <div>
              <p className="text-[15px] font-medium leading-6 text-ink">{item.title}</p>
              <p className="mt-0.5 text-[14px] leading-6 text-ink/65">{item.detail}</p>
            </div>
          </li>
        ))}
      </ol>

      <div className="border-t border-ink/15 pt-3 text-[13px] leading-6 text-ink/60">
        <p className="font-kai text-[14px] text-ink/75">四个页面分别看什么</p>
        <ul className="mt-1 space-y-1">
          <li>
            <strong className="font-medium text-ink">今日</strong>：每天打开第一站，直接告诉你现在最该点哪一道题。
          </li>
          <li>
            <strong className="font-medium text-ink">题模型库</strong>：内置 30 道高频高考物理题库（含常见图像与电路/磁场配图题），用来找同型错题或自由试练变式。
          </li>
          <li>
            <strong className="font-medium text-ink">错题本</strong>：你个人录入的错题清单，按状态查看进度、管理演示数据。
          </li>
          <li>
            <strong className="font-medium text-ink">学习记录</strong>：统计复训次数、回测通过率与错误复发情况。
          </li>
        </ul>
      </div>
    </Modal>
  );
}
