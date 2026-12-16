import type { WaveGraphDiagram } from '../../types/diagram';
import { DIAGRAM_COLORS, formatTick } from './theme';

const { ink: INK, inkMuted: INK_MUTED, signal: SIGNAL } = DIAGRAM_COLORS;

export function WaveGraphSvg({
  data,
  arrowId,
}: {
  readonly data: WaveGraphDiagram;
  readonly arrowId: string;
}) {
  const W = 380;
  const H = 220;
  const left = 52;
  const right = 342;
  const midY = 116;
  const ampPx = 54;
  const plotW = right - left;

  const mapX = (x: number) => left + (x / data.xMax) * plotW;
  const mapY = (y: number) => midY - (y / data.amplitude) * ampPx;

  const samples = 120;
  const pathParts: string[] = [];
  for (let i = 0; i <= samples; i += 1) {
    const xVal = (i / samples) * data.xMax;
    const yVal = data.amplitude * Math.sin((2 * Math.PI * xVal) / data.wavelength);
    pathParts.push(`${i === 0 ? 'M' : 'L'} ${mapX(xVal).toFixed(1)} ${mapY(yVal).toFixed(1)}`);
  }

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

      <line x1={left} y1="196" x2={left} y2="24" stroke={INK} strokeWidth="1.5" markerEnd={`url(#${arrowId})`} />
      <line x1={left - 8} y1={midY} x2={right + 16} y2={midY} stroke={INK} strokeWidth="1.5" markerEnd={`url(#${arrowId})`} />
      <text x={left + 8} y="24" textAnchor="start" fontSize="12" fontStyle="italic" fill={INK}>
        y / cm
      </text>
      <text x={right + 16} y={midY + 4} textAnchor="start" fontSize="12" fontStyle="italic" fill={INK}>
        x / m
      </text>
      <text x={left - 8} y={midY + 14} textAnchor="end" fontSize="12" fill={INK_MUTED}>
        O
      </text>

      <text x={left - 8} y={midY - ampPx + 4} textAnchor="end" fontSize="11.5" fill={INK}>
        {formatTick(data.amplitude)}
      </text>
      <text x={left - 8} y={midY + ampPx + 4} textAnchor="end" fontSize="11.5" fill={INK}>
        -{formatTick(data.amplitude)}
      </text>
      <line x1={left - 3} y1={midY - ampPx} x2={left + 3} y2={midY - ampPx} stroke={INK} strokeWidth="1.2" />
      <line x1={left - 3} y1={midY + ampPx} x2={left + 3} y2={midY + ampPx} stroke={INK} strokeWidth="1.2" />

      {data.xTicks.map((x) => {
        const px = mapX(x);
        return (
          <g key={`x-${x}`}>
            <line x1={px} y1={midY - 3} x2={px} y2={midY + 3} stroke={INK} strokeWidth="1.2" />
            <text x={px} y={midY + 16} textAnchor="middle" fontSize="11.5" fill={INK}>
              {formatTick(x)}
            </text>
          </g>
        );
      })}

      <path d={pathParts.join(' ')} fill="none" stroke={INK} strokeWidth="2.2" />

      {data.markedPoints.map((pt) => {
        const yVal = data.amplitude * Math.sin((2 * Math.PI * pt.x) / data.wavelength);
        const px = mapX(pt.x);
        const py = mapY(yVal);
        return (
          <g key={pt.label}>
            <circle cx={px} cy={py} r="4" fill={SIGNAL} />
            <text x={px + 6} y={py - 8} fontSize="12.5" fontWeight="600" fill={SIGNAL}>
              {pt.label}
            </text>
          </g>
        );
      })}

      <g>
        <line
          x1={data.direction === 'right' ? 248 : 304}
          y1="32"
          x2={data.direction === 'right' ? 304 : 248}
          y2="32"
          stroke={INK}
          strokeWidth="1.6"
          markerEnd={`url(#${arrowId})`}
        />
        <text x="276" y="24" textAnchor="middle" fontSize="11.5" fill={INK_MUTED}>
          波传播方向
        </text>
      </g>
    </svg>
  );
}
