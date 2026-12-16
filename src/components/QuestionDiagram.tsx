import { useId, useState } from 'react';
import type { QuestionDiagram as QuestionDiagramSpec } from '../types/diagram';
import { CircuitSvg } from './diagrams/CircuitSvg';
import { EkNuGraphSvg } from './diagrams/EkNuGraphSvg';
import { MagneticFieldSvg } from './diagrams/MagneticFieldSvg';
import { PvDiagramSvg } from './diagrams/PvDiagramSvg';
import { VtGraphSvg } from './diagrams/VtGraphSvg';
import { WaveGraphSvg } from './diagrams/WaveGraphSvg';
import { Modal } from './Modal';

interface QuestionDiagramProps {
  readonly diagram: QuestionDiagramSpec;
  /** 打印模式或紧凑卡片中可隐藏放大按钮 */
  readonly zoomable?: boolean;
  readonly className?: string;
}

function DiagramGraphic({
  diagram,
  arrowId,
}: {
  readonly diagram: QuestionDiagramSpec;
  readonly arrowId: string;
}) {
  switch (diagram.kind) {
    case 'vt_graph':
      return <VtGraphSvg data={diagram} arrowId={arrowId} />;
    case 'circuit_diagram':
      return <CircuitSvg data={diagram} arrowId={arrowId} />;
    case 'magnetic_field':
      return <MagneticFieldSvg data={diagram} arrowId={arrowId} />;
    case 'pv_diagram':
      return <PvDiagramSvg data={diagram} arrowId={arrowId} />;
    case 'wave_graph':
      return <WaveGraphSvg data={diagram} arrowId={arrowId} />;
    case 'ek_nu_graph':
      return <EkNuGraphSvg data={diagram} arrowId={arrowId} />;
    case 'image':
      return (
        <img
          src={diagram.src}
          alt={diagram.alt}
          loading="lazy"
          className="mx-auto block max-h-[260px] w-auto max-w-full object-contain"
        />
      );
  }
}

export function QuestionDiagram({
  diagram,
  zoomable = true,
  className = '',
}: QuestionDiagramProps) {
  const arrowId = useId();
  const modalArrowId = useId();
  const [zoomOpen, setZoomOpen] = useState(false);

  return (
    <>
      <figure
        className={`my-4 max-w-[26rem] border border-ink/20 bg-paper p-3 ${className}`.trim()}
      >
        <DiagramGraphic diagram={diagram} arrowId={arrowId} />
        <figcaption className="mt-2 flex items-center justify-between gap-2 border-t border-ink/10 pt-1.5 text-[12px] leading-5 text-ink/55">
          <span>{diagram.caption ?? diagram.alt}</span>
          {zoomable ? (
            <button
              type="button"
              onClick={() => setZoomOpen(true)}
              className="print-hidden shrink-0 text-ink/60 hover:text-ink"
            >
              <span className="note-underline">放大看图</span>
            </button>
          ) : null}
        </figcaption>
      </figure>

      {zoomable ? (
        <Modal
          open={zoomOpen}
          wide
          title={diagram.caption ?? '题目配图'}
          subtitle={diagram.alt}
          onClose={() => setZoomOpen(false)}
        >
          <div className="mx-auto max-w-[34rem] border border-ink/15 bg-paper p-4">
            <DiagramGraphic diagram={diagram} arrowId={modalArrowId} />
          </div>
        </Modal>
      ) : null}
    </>
  );
}
