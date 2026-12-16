import type { EkNuGraphDiagram } from '../../types/diagram';
import { DIAGRAM_COLORS, formatTick } from './theme';

const { ink: INK, inkMuted: INK_MUTED, inkFaint: INK_FAINT, signal: SIGNAL } = DIAGRAM_COLORS;

export function EkNuGraphSvg({
  data,
  arrowId,
}: {
  readonly data: EkNuGraphDiagram;
  readonly arrowId: string;
}) {
  const W = 380;
  const H = 230;
  const left = 68;
  const right = 336;
  const zeroY = 148;
  const top = 26;
  const bottom = 204;

  const nuMax = data.nu1 * 1.28;
  const ekMax = data.ek1 * 1.3;
  const mapX = (nu: number) => left + (nu / nuMax) * (right - left);
  const mapY = (ek: number) => zeroY - (ek / ekMax) * (zeroY - top);

  const x0 = mapX(data.nu0);
  const x1 = mapX(data.nu1);
  const y1 = mapY(data.ek1);
  const slope = (y1 - zeroY) / (x1 - x0);
  const yIntercept = Math.min(bottom - 4, zeroY + slope * (left - x0));
  const xEnd = mapX(nuMax * 0.94);
  const yEnd = zeroY + slope * (xEnd - x0);

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={data.alt}
      className="block h-auto w-full"
    >
      <defs>
        <marker
          id={arrowId}
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="6"
          markerHeight="6"
          orient="auto-start-reverse"
        >
          <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill={INK} />
        </marker>
      </defs>

      <line x1={left} y1={bottom} x2={left} y2={top - 10} stroke={INK} strokeWidth="1.5" markerEnd={`url(#${arrowId})`} />
      <line x1={left - 8} y1={zeroY} x2={right + 16} y2={zeroY} stroke={INK} strokeWidth="1.5" markerEnd={`url(#${arrowId})`} />

      <text x={left + 8} y={top - 8} textAnchor="start" fontSize="11.5" fill={INK}>
        Ek / {data.ekUnit}
      </text>
      <text x={right + 14} y={zeroY + 4} textAnchor="start" fontSize="11.5" fill={INK}>
        ν / {data.nuUnit}
      </text>
      <text x={left - 8} y={zeroY + 14} textAnchor="end" fontSize="12" fill={INK_MUTED}>
        O
      </text>

      <line x1={left} y1={yIntercept} x2={x0} y2={zeroY} stroke={INK_MUTED} strokeWidth="1.4" strokeDasharray="4 3" />
      <text x={left - 8} y={yIntercept + 4} textAnchor="end" fontSize="11.5" fill={INK_MUTED}>
        -W₀
      </text>

      <line x1={x0} y1={zeroY} x2={xEnd} y2={yEnd} stroke={INK} strokeWidth="2.2" />

      <line x1={left} y1={y1} x2={x1} y2={y1} stroke={INK_FAINT} strokeWidth="1" strokeDasharray="4 3" />
      <line x1={x1} y1={y1} x2={x1} y2={zeroY} stroke={INK_FAINT} strokeWidth="1" strokeDasharray="4 3" />

      <circle cx={x0} cy={zeroY} r="3.2" fill={INK} />
      <text x={x0} y={zeroY + 16} textAnchor="middle" fontSize="11.5" fill={INK}>
        {formatTick(data.nu0)}
      </text>

      <circle cx={x1} cy={y1} r="3.5" fill={SIGNAL} />
      <text x={x1} y={zeroY + 16} textAnchor="middle" fontSize="11.5" fill={INK}>
        {formatTick(data.nu1)}
      </text>
      <text x={left - 8} y={y1 + 4} textAnchor="end" fontSize="11.5" fill={INK}>
        {formatTick(data.ek1)}
      </text>
    </svg>
  );
}
