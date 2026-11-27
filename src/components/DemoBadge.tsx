/** 演示数据标注：题库与演示错题均为内置示例，不是真实学习成果。 */
export function DemoBadge() {
  return (
    <span className="inline-flex items-center border border-ink/25 px-1.5 py-0.5 text-[12px] leading-4 tracking-wide text-ink/70">
      <span aria-hidden="true" className="mr-1.5 inline-block size-2 bg-mark ring-1 ring-ink/20" />
      演示数据
    </span>
  );
}