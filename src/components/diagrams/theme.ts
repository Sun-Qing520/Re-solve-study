/** 物理矢量图统一纸墨色板与坐标刻度格式化。 */
export const DIAGRAM_COLORS = {
  ink: '#111111',
  inkMuted: '#555555',
  inkFaint: '#b8b8b8',
  signal: '#ec3929',
  paper: '#ffffff',
} as const;

export function formatTick(value: number): string {
  const rounded = Number(value.toFixed(2));
  return String(Object.is(rounded, -0) ? 0 : rounded);
}
