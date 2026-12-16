import { useId, useState } from 'react';
import type {
  CircuitDiagram,
  EkNuGraphDiagram,
  MagneticFieldDiagram,
  PvDiagram,
  QuestionDiagram as QuestionDiagramSpec,
  VtGraphDiagram,
  WaveGraphDiagram,
} from '../types/diagram';
import { Modal } from './Modal';

interface QuestionDiagramProps {
  readonly diagram: QuestionDiagramSpec;
  /** 打印模式或紧凑卡片中可隐藏放大按钮 */
  readonly zoomable?: boolean;
  readonly className?: string;
}

const INK = '#111111';
const INK_MUTED = '#555555';
const INK_FAINT = '#b8b8b8';
const SIGNAL = '#ec3929';
const PAPER = '#ffffff';

function formatTick(value: number): string {
  const rounded = Number(value.toFixed(2));
  return String(Object.is(rounded, -0) ? 0 : rounded);
}

function VtGraphSvg({ data, arrowId }: { readonly data: VtGraphDiagram; readonly arrowId: string }) {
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

  const polyPoints = data.points.map((p) => `${mapX(p.t).toFixed(1)},${mapY(p.v).toFixed(1)}`).join(' ');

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

      {/* 坐标轴 */}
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

      {/* 轴标题 */}
      <text x={left + 8} y={top - 8} textAnchor="start" fontSize="12" fill={INK} fontStyle="italic">
        v / (m·s⁻¹)
      </text>
      <text x={right + 16} y={zeroY + 4} textAnchor="start" fontSize="12" fill={INK} fontStyle="italic">
        t / s
      </text>
      <text x={left - 8} y={zeroY + 14} textAnchor="end" fontSize="12" fill={INK_MUTED}>
        O
      </text>

      {/* t 刻度与辅助虚线 */}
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

      {/* v 刻度 */}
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

      {/* 关键点投影虚线 */}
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

      {/* 速度图线 */}
      <polyline fill="none" stroke={INK} strokeWidth="2.2" points={polyPoints} />

      {/* 关键点圆点与标注 */}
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

function CircuitSvg({ data, arrowId }: { readonly data: CircuitDiagram; readonly arrowId: string }) {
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

      {/* 主干导线：左侧电源 E, r -> 底部开关 -> 右侧并联支路 */}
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
      {/* 滑片 P 箭头 */}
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

function MagneticFieldSvg({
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

      {/* 磁场区域浅底与边界虚线 */}
      <rect x={xLeft} y="20" width={d} height="176" fill="#f7f7f7" />
      <line x1={xLeft} y1="20" x2={xLeft} y2="196" stroke={INK} strokeWidth="1.5" strokeDasharray="6 4" />
      <line x1={xRight} y1="20" x2={xRight} y2="196" stroke={INK} strokeWidth="1.5" strokeDasharray="6 4" />

      {/* 磁场符号 × 或 · */}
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

      {/* 磁场标识 B */}
      <text x={xRight - 14} y="38" textAnchor="end" fontSize="13" fontStyle="italic" fontWeight="600" fill={INK}>
        B
      </text>

      {/* 入射速度箭头 */}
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

      {/* 磁场内圆弧轨迹 */}
      <path
        d={`M ${xLeft} ${yEntry} A ${radius.toFixed(1)} ${radius.toFixed(1)} 0 0 0 ${xRight} ${yExit.toFixed(1)}`}
        fill="none"
        stroke={INK}
        strokeWidth="2.2"
      />

      {/* 出射切线与水平参考线 */}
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
      <text
        x={xRight + 32}
        y={yExit - 7}
        fontSize="12"
        fontWeight="600"
        fill={SIGNAL}
      >
        {data.angleDeg}°
      </text>

      {/* 宽度标注 d */}
      <line x1={xLeft} y1="208" x2={xRight} y2="208" stroke={INK_MUTED} strokeWidth="1.2" />
      <line x1={xLeft} y1="203" x2={xLeft} y2="213" stroke={INK_MUTED} strokeWidth="1.2" />
      <line x1={xRight} y1="203" x2={xRight} y2="213" stroke={INK_MUTED} strokeWidth="1.2" />
      <text x={(xLeft + xRight) / 2} y="205" textAnchor="middle" fontSize="12" fill={INK}>
        {data.widthLabel}
      </text>
    </svg>
  );
}

function PvDiagramSvg({ data, arrowId }: { readonly data: PvDiagram; readonly arrowId: string }) {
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

      {/* 坐标轴 */}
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

      {/* 刻度与辅助虚线 */}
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

      {/* 投影虚线 */}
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

      {/* 状态变化折线与中点方向箭头 */}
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

      {/* 状态点与字母 */}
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

function WaveGraphSvg({ data, arrowId }: { readonly data: WaveGraphDiagram; readonly arrowId: string }) {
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

      {/* 坐标轴 */}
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

      {/* 振幅刻度 */}
      <text x={left - 8} y={midY - ampPx + 4} textAnchor="end" fontSize="11.5" fill={INK}>
        {formatTick(data.amplitude)}
      </text>
      <text x={left - 8} y={midY + ampPx + 4} textAnchor="end" fontSize="11.5" fill={INK}>
        -{formatTick(data.amplitude)}
      </text>
      <line x1={left - 3} y1={midY - ampPx} x2={left + 3} y2={midY - ampPx} stroke={INK} strokeWidth="1.2" />
      <line x1={left - 3} y1={midY + ampPx} x2={left + 3} y2={midY + ampPx} stroke={INK} strokeWidth="1.2" />

      {/* x 刻度 */}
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

      {/* 波形曲线 */}
      <path d={pathParts.join(' ')} fill="none" stroke={INK} strokeWidth="2.2" />

      {/* 标注质点 */}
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

      {/* 传播方向箭头 */}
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

function EkNuGraphSvg({ data, arrowId }: { readonly data: EkNuGraphDiagram; readonly arrowId: string }) {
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
  // 直线延长到 ν=0 处的纵截距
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

      {/* 坐标轴 */}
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

      {/* 虚线延长到纵轴（-W0） */}
      <line x1={left} y1={yIntercept} x2={x0} y2={zeroY} stroke={INK_MUTED} strokeWidth="1.4" strokeDasharray="4 3" />
      <text x={left - 8} y={yIntercept + 4} textAnchor="end" fontSize="11.5" fill={INK_MUTED}>
        -W₀
      </text>

      {/* 实线部分（ν >= ν0） */}
      <line x1={x0} y1={zeroY} x2={xEnd} y2={yEnd} stroke={INK} strokeWidth="2.2" />

      {/* 已知点投影虚线 */}
      <line x1={left} y1={y1} x2={x1} y2={y1} stroke={INK_FAINT} strokeWidth="1" strokeDasharray="4 3" />
      <line x1={x1} y1={y1} x2={x1} y2={zeroY} stroke={INK_FAINT} strokeWidth="1" strokeDasharray="4 3" />

      {/* 关键点与刻度 */}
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
