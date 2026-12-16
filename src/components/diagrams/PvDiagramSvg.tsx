import type { PvDiagram } from '../../types/diagram';
import { DIAGRAM_COLORS } from './theme';

const { ink: INK, inkMuted: INK_MUTED, inkFaint: INK_FAINT } = DIAGRAM_COLORS;

export function PvDiagramSvg({
  data,
  arrowId,
}: {
  readonly data: PvDiagram;
  readonly arrowId: string;
}) {
  const W = 380;
  const H = 230;
  const left = 64;
  const right = 340;
  const top = 26;
  const bottom = 192;
  const plotW = right - left;
  const plotH = bottom - top;

  const mapX = (v: number) => left + (v / data.vMax) * plotW;
  const mapY = (p: number) => bottom - (p / data.pMax) * plotH;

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
      <line x1={left} y1={bottom} x2={right + 16} y2={bottom} stroke={INK} strokeWidth="1.5" markerEnd={`url(#${arrowId})`} />
      <text x={left - 8} y={top - 12} textAnchor="end" fontSize="12" fontStyle="italic" fill={INK}>
        p
      </text>
      <text x={right + 18} y={bottom + 4} textAnchor="start" fontSize="12" fontStyle="italic" fill={INK}>
        V
      </text>
      <text x={left - 8} y={bottom + 14} textAnchor="end" fontSize="12" fill={INK_MUTED}>
        O
      </text>

      {data.pTicks.map((t) => {
        const y = mapY(t.value);
        return (
          <g key={`p-${t.label}`}>
            <line x1={left - 3} y1={y} x2={left + 3} y2={y} stroke={INK} strokeWidth="1.2" />
            <text x={left - 8} y={y + 4} textAnchor="end" fontSize="11.5" fill={INK}>
              {t.label}
            </text>
          </g>
        );
      })}
      {data.vTicks.map((t) => {
        const x = mapX(t.value);
        return (
          <g key={`v-${t.label}`}>
            <line x1={x} y1={bottom - 3} x2={x} y2={bottom + 3} stroke={INK} strokeWidth="1.2" />
            <text x={x} y={bottom + 16} textAnchor="middle" fontSize="11.5" fill={INK}>
              {t.label}
            </text>
          </g>
        );
      })}

      {data.states.map((s) => {
        const x = mapX(s.v);
        const y = mapY(s.p);
        return (
          <g key={`proj-${s.id}`}>
            <line x1={left} y1={y} x2={x} y2={y} stroke={INK_FAINT} strokeWidth="1" strokeDasharray="4 3" />
            <line x1={x} y1={y} x2={x} y2={bottom} stroke={INK_FAINT} strokeWidth="1" strokeDasharray="4 3" />
          </g>
        );
      })}

      {data.states.slice(0, -1).map((from, idx) => {
        const to = data.states[idx + 1];
        const x1 = mapX(from.v);
        const y1 = mapY(from.p);
        const x2 = mapX(to.v);
        const y2 = mapY(to.p);
        const mx = (x1 + x2) / 2;
        const my = (y1 + y2) / 2;
        return (
          <g key={`seg-${from.id}-${to.id}`}>
            <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={INK} strokeWidth="2.2" />
            <line x1={x1} y1={y1} x2={mx} y2={my} stroke={INK} strokeWidth="2.2" markerEnd={`url(#${arrowId})`} />
          </g>
        );
      })}

      {data.states.map((s) => {
        const x = mapX(s.v);
        const y = mapY(s.p);
        return (
          <g key={`state-${s.id}`}>
            <circle cx={x} cy={y} r="3.2" fill={INK} />
            <text x={x + 7} y={y - 6} fontSize="12.5" fontWeight="600" fill={INK}>
              {s.id}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
