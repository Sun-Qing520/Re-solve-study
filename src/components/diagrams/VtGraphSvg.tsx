import type { VtGraphDiagram } from '../../types/diagram';
import { DIAGRAM_COLORS, formatTick } from './theme';

const { ink: INK, inkMuted: INK_MUTED, inkFaint: INK_FAINT } = DIAGRAM_COLORS;

export function VtGraphSvg({
  data,
  arrowId,
}: {
  readonly data: VtGraphDiagram;
  readonly arrowId: string;
}) {
  const W = 380;
  const H = 230;
  const left = 56;
  const right = 344;
  const top = 26;
  const bottom = 196;
  const plotW = right - left;
  const plotH = bottom - top;

  const mapX = (t: number) => left + (t / data.tMax) * plotW;
  const mapY = (v: number) => bottom - ((v - data.vMin) / (data.vMax - data.vMin)) * plotH;
  const zeroY = mapY(0);

  const polyPoints = data.points
    .map((p) => `${mapX(p.t).toFixed(1)},${mapY(p.v).toFixed(1)}`)
    .join(' ');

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

      <line
        x1={left}
        y1={bottom + 8}
        x2={left}
        y2={top - 10}
        stroke={INK}
        strokeWidth="1.5"
        markerEnd={`url(#${arrowId})`}
      />
      <line
        x1={left - 8}
        y1={zeroY}
        x2={right + 14}
        y2={zeroY}
        stroke={INK}
        strokeWidth="1.5"
        markerEnd={`url(#${arrowId})`}
      />

      <text x={left + 8} y={top - 8} textAnchor="start" fontSize="12" fill={INK} fontStyle="italic">
        v / (m·s⁻¹)
      </text>
      <text x={right + 16} y={zeroY + 4} textAnchor="start" fontSize="12" fill={INK} fontStyle="italic">
        t / s
      </text>
      <text x={left - 8} y={zeroY + 14} textAnchor="end" fontSize="12" fill={INK_MUTED}>
        O
      </text>

      {data.tTicks.map((t) => {
        const x = mapX(t);
        return (
          <g key={`t-${t}`}>
            <line x1={x} y1={zeroY - 3} x2={x} y2={zeroY + 3} stroke={INK} strokeWidth="1.2" />
            <text x={x} y={zeroY + 16} textAnchor="middle" fontSize="11.5" fill={INK}>
              {formatTick(t)}
            </text>
          </g>
        );
      })}

      {data.vTicks.map((v) => {
        if (v === 0) return null;
        const y = mapY(v);
        return (
          <g key={`v-${v}`}>
            <line x1={left - 3} y1={y} x2={left + 3} y2={y} stroke={INK} strokeWidth="1.2" />
            <text x={left - 8} y={y + 4} textAnchor="end" fontSize="11.5" fill={INK}>
              {formatTick(v)}
            </text>
          </g>
        );
      })}

      {data.points.map((p, index) => {
        const x = mapX(p.t);
        const y = mapY(p.v);
        return (
          <g key={`proj-${index}`}>
            {p.t > 0 && p.v !== 0 ? (
              <>
                <line
                  x1={x}
                  y1={y}
                  x2={x}
                  y2={zeroY}
                  stroke={INK_FAINT}
                  strokeWidth="1"
                  strokeDasharray="4 3"
                />
                <line
                  x1={left}
                  y1={y}
                  x2={x}
                  y2={y}
                  stroke={INK_FAINT}
                  strokeWidth="1"
                  strokeDasharray="4 3"
                />
              </>
            ) : null}
          </g>
        );
      })}

      <polyline fill="none" stroke={INK} strokeWidth="2.2" points={polyPoints} />

      {data.points.map((p, index) => {
        const x = mapX(p.t);
        const y = mapY(p.v);
        return (
          <g key={`pt-${index}`}>
            <circle cx={x} cy={y} r="3" fill={INK} />
            {p.label ? (
              <text
                x={x + 6}
                y={p.v >= 0 ? y - 7 : y + 14}
                fontSize="11.5"
                fontWeight="600"
                fill={INK}
              >
                {p.label}
              </text>
            ) : null}
          </g>
        );
      })}
    </svg>
  );
}
