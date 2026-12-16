import type { MagneticFieldDiagram } from '../../types/diagram';
import { DIAGRAM_COLORS } from './theme';

const { ink: INK, inkMuted: INK_MUTED, inkFaint: INK_FAINT, signal: SIGNAL } = DIAGRAM_COLORS;

export function MagneticFieldSvg({
  data,
  arrowId,
}: {
  readonly data: MagneticFieldDiagram;
  readonly arrowId: string;
}) {
  const xLeft = 100;
  const xRight = 250;
  const yEntry = 160;
  const d = xRight - xLeft;
  const thetaRad = (data.angleDeg * Math.PI) / 180;
  const radius = d / Math.sin(thetaRad);
  const cy = yEntry - radius;
  const yExit = cy + radius * Math.cos(thetaRad);

  const crosses: Array<{ x: number; y: number }> = [];
  for (let x = xLeft + 25; x < xRight; x += 34) {
    for (let y = 36; y <= 185; y += 36) {
      crosses.push({ x, y });
    }
  }

  return (
    <svg
      viewBox="0 0 380 220"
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

      <rect x={xLeft} y="20" width={d} height="176" fill="#f7f7f7" />
      <line x1={xLeft} y1="20" x2={xLeft} y2="196" stroke={INK} strokeWidth="1.5" strokeDasharray="6 4" />
      <line x1={xRight} y1="20" x2={xRight} y2="196" stroke={INK} strokeWidth="1.5" strokeDasharray="6 4" />

      {crosses.map((pt, idx) =>
        data.fieldDirection === 'in' ? (
          <g key={idx} stroke={INK_FAINT} strokeWidth="1.2">
            <line x1={pt.x - 4} y1={pt.y - 4} x2={pt.x + 4} y2={pt.y + 4} />
            <line x1={pt.x + 4} y1={pt.y - 4} x2={pt.x - 4} y2={pt.y + 4} />
          </g>
        ) : (
          <circle key={idx} cx={pt.x} cy={pt.y} r="2" fill={INK_FAINT} />
        ),
      )}

      <text x={xRight - 14} y="38" textAnchor="end" fontSize="13" fontStyle="italic" fontWeight="600" fill={INK}>
        B
      </text>

      <line
        x1="40"
        y1={yEntry}
        x2={xLeft - 2}
        y2={yEntry}
        stroke={INK}
        strokeWidth="1.8"
        markerEnd={`url(#${arrowId})`}
      />
      <text x="66" y={yEntry - 8} textAnchor="middle" fontSize="12" fontStyle="italic" fill={INK}>
        {data.entryLabel ?? 'v'}
      </text>

      <path
        d={`M ${xLeft} ${yEntry} A ${radius.toFixed(1)} ${radius.toFixed(1)} 0 0 0 ${xRight} ${yExit.toFixed(1)}`}
        fill="none"
        stroke={INK}
        strokeWidth="2.2"
      />

      <line
        x1={xRight}
        y1={yExit}
        x2={xRight + 62}
        y2={yExit}
        stroke={INK_MUTED}
        strokeWidth="1"
        strokeDasharray="4 3"
      />
      <line
        x1={xRight}
        y1={yExit}
        x2={xRight + 56 * Math.cos(thetaRad)}
        y2={yExit - 56 * Math.sin(thetaRad)}
        stroke={INK}
        strokeWidth="1.8"
        markerEnd={`url(#${arrowId})`}
      />
      <text x={xRight + 32} y={yExit - 7} fontSize="12" fontWeight="600" fill={SIGNAL}>
        {data.angleDeg}°
      </text>

      <line x1={xLeft} y1="208" x2={xRight} y2="208" stroke={INK_MUTED} strokeWidth="1.2" />
      <line x1={xLeft} y1="203" x2={xLeft} y2="213" stroke={INK_MUTED} strokeWidth="1.2" />
      <line x1={xRight} y1="203" x2={xRight} y2="213" stroke={INK_MUTED} strokeWidth="1.2" />
      <text x={(xLeft + xRight) / 2} y="205" textAnchor="middle" fontSize="12" fill={INK}>
        {data.widthLabel}
      </text>
    </svg>
  );
}
