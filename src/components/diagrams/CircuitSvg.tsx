import type { CircuitDiagram } from '../../types/diagram';
import { DIAGRAM_COLORS } from './theme';

const { ink: INK, inkMuted: INK_MUTED, signal: SIGNAL, paper: PAPER } = DIAGRAM_COLORS;

export function CircuitSvg({
  data,
  arrowId,
}: {
  readonly data: CircuitDiagram;
  readonly arrowId: string;
}) {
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
          <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill={SIGNAL} />
        </marker>
      </defs>

      {/* 电源：x=72，左侧留足空间避免 E=12V / r=2Ω 文字裁切 */}
      <line x1="72" y1="36" x2="72" y2="96" stroke={INK} strokeWidth="1.6" />
      <line x1="56" y1="96" x2="88" y2="96" stroke={INK} strokeWidth="2.2" />
      <line x1="63" y1="108" x2="81" y2="108" stroke={INK} strokeWidth="3.2" />
      <line x1="72" y1="108" x2="72" y2="184" stroke={INK} strokeWidth="1.6" />
      <text x="50" y="100" textAnchor="end" fontSize="11.5" fill={INK} fontStyle="italic">
        {data.emfLabel}
      </text>
      <text x="50" y="116" textAnchor="end" fontSize="11" fill={INK_MUTED} fontStyle="italic">
        {data.rLabel}
      </text>

      {/* 上导线与定值电阻 R1 */}
      <line x1="72" y1="36" x2="120" y2="36" stroke={INK} strokeWidth="1.6" />
      <rect x="120" y="26" width="56" height="20" fill={PAPER} stroke={INK} strokeWidth="1.6" />
      <text x="148" y="20" textAnchor="middle" fontSize="12" fill={INK}>
        {data.r1Label}
      </text>
      <line x1="176" y1="36" x2="328" y2="36" stroke={INK} strokeWidth="1.6" />

      {/* 下导线 */}
      <line x1="72" y1="184" x2="328" y2="184" stroke={INK} strokeWidth="1.6" />

      {/* 左并联支路：滑动变阻器 R2 */}
      <circle cx="216" cy="36" r="2.8" fill={INK} />
      <circle cx="216" cy="184" r="2.8" fill={INK} />
      <line x1="216" y1="36" x2="216" y2="78" stroke={INK} strokeWidth="1.6" />
      <rect x="206" y="78" width="20" height="64" fill={PAPER} stroke={INK} strokeWidth="1.6" />
      <line x1="216" y1="142" x2="216" y2="184" stroke={INK} strokeWidth="1.6" />
      <line x1="184" y1="110" x2="204" y2="110" stroke={INK} strokeWidth="1.6" />
      <polygon points="206,110 198,106 198,114" fill={INK} />
      <text x="176" y="114" textAnchor="end" fontSize="12" fontWeight="600" fill={INK}>
        P
      </text>
      <text x="234" y="114" textAnchor="start" fontSize="12" fill={INK}>
        {data.r2Label}
      </text>

      {data.sliderDirection ? (
        <g>
          <line
            x1="188"
            y1={data.sliderDirection === 'right' ? 88 : 132}
            x2="188"
            y2={data.sliderDirection === 'right' ? 132 : 88}
            stroke={SIGNAL}
            strokeWidth="1.6"
            markerEnd={`url(#${arrowId})`}
          />
        </g>
      ) : null}

      {/* 右并联支路：电压表 V */}
      <line x1="328" y1="36" x2="328" y2="92" stroke={INK} strokeWidth="1.6" />
      <circle cx="328" cy="110" r="18" fill={PAPER} stroke={INK} strokeWidth="1.6" />
      <text x="328" y="115" textAnchor="middle" fontSize="14" fontWeight="600" fill={INK}>
        V
      </text>
      <line x1="328" y1="128" x2="328" y2="184" stroke={INK} strokeWidth="1.6" />

      {/* 干路电流表 A */}
      <circle cx="126" cy="184" r="15" fill={PAPER} stroke={INK} strokeWidth="1.6" />
      <text x="126" y="189" textAnchor="middle" fontSize="13" fontWeight="600" fill={INK}>
        A
      </text>
    </svg>
  );
}
