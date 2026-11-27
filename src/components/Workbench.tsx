import type { ReactNode } from 'react';

interface WorkbenchPageProps {
  readonly children: ReactNode;
  readonly aside?: ReactNode;
}

/** 主栏 + 旁注栏：宽屏三栏中的后两栏，窄屏时旁注自然落到正文下方。 */
export function WorkbenchPage({ children, aside }: WorkbenchPageProps) {
  return (
    <div className="xl:grid xl:grid-cols-[minmax(0,1fr)_16rem] xl:gap-10">
      <div className="min-w-0">{children}</div>
      {aside ? (
        <aside
          aria-label="本页旁注"
          className="mt-10 border-t border-ink/15 pt-6 xl:mt-0 xl:border-t-0 xl:border-l xl:border-ink/15 xl:pl-6 xl:pt-0"
        >
          <div className="space-y-8 xl:sticky xl:top-8">{aside}</div>
        </aside>
      ) : null}
    </div>
  );
}

interface PageHeadingProps {
  readonly kicker: string;
  readonly title: string;
  readonly lead: ReactNode;
  readonly meta?: ReactNode;
}

export function PageHeading({ kicker, title, lead, meta }: PageHeadingProps) {
  return (
    <header>
      <p className="text-[13px] leading-5 tracking-[0.08em] text-ink/45">{kicker}</p>
      <h2 className="mt-2 text-[28px] font-semibold leading-tight tracking-tight sm:text-[32px]">
        {title}
      </h2>
      <div className="mt-3 max-w-[44rem] space-y-1.5 text-base leading-7 text-ink/65">{lead}</div>
      {meta ? (
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px] leading-5 text-ink/50">
          {meta}
        </div>
      ) : null}
    </header>
  );
}

interface AsideBlockProps {
  readonly title: string;
  readonly children: ReactNode;
}

/** 旁注块：楷体小标题 + 细分隔线，像备课本边栏的手写批注。 */
export function AsideBlock({ title, children }: AsideBlockProps) {
  return (
    <section>
      <h3 className="font-kai text-[15px] leading-6 tracking-wide text-ink/70">{title}</h3>
      <div className="mt-2 border-t border-ink/20 pt-2.5 text-[13px] leading-6 text-ink/60">
        {children}
      </div>
    </section>
  );
}

interface NoticeProps {
  readonly tone?: 'neutral' | 'signal';
  readonly children: ReactNode;
}

/** 行内提示：左侧短竖线代替整块卡片，错误类使用红色竖线并保留文字说明。 */
export function Notice({ tone = 'neutral', children }: NoticeProps) {
  return (
    <div
      className={`border-l-2 py-2 pl-3 text-[15px] leading-7 ${
        tone === 'signal' ? 'border-signal text-ink' : 'border-ink/30 bg-mist/60 pr-3 text-ink/75'
      }`}
    >
      {children}
    </div>
  );
}

interface MarkerProps {
  readonly children: ReactNode;
}

/** 荧光笔重点：只包住需要强调的字词或数字。 */
export function Marker({ children }: MarkerProps) {
  return <span className="bg-mark px-0.5">{children}</span>;
}