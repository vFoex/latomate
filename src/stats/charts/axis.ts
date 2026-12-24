/** Shared geometry for the Statistics charts. Pure functions, unit tested. */

export interface Scale {
  /** Value at the top grid line. */
  top: number;
  /** Distance between grid lines. */
  step: number;
}

/**
 * Picks a readable y-axis: the top is `max` rounded up to a step of 1, 2 or 5 × 10ⁿ,
 * with about `ticks` grid lines. Steps never go below 1, since every chart counts
 * whole sessions or whole minutes.
 */
export function niceScale(max: number, ticks = 4): Scale {
  if (!(max > 0)) return { top: ticks, step: 1 };
  const raw = max / ticks;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const norm = raw / magnitude;
  const nice = norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 5 ? 5 : 10;
  const step = Math.max(1, nice * magnitude);
  return { top: Math.ceil(max / step) * step, step };
}

/** Grid values from 0 to `top` inclusive. */
export function tickValues({ top, step }: Scale): number[] {
  const values: number[] = [];
  for (let v = 0; v <= top + step / 2; v += step) values.push(Math.round(v));
  return values;
}

/**
 * Outline of a vertical bar whose top corners are rounded and whose base stays square,
 * so it sits flat on the baseline.
 */
export function barPath(x: number, y: number, width: number, height: number, radius = 4): string {
  const r = Math.max(0, Math.min(radius, width / 2, height));
  const base = y + height;
  return [
    `M${x},${base}`,
    `V${y + r}`,
    `A${r},${r} 0 0 1 ${x + r},${y}`,
    `H${x + width - r}`,
    `A${r},${r} 0 0 1 ${x + width},${y + r}`,
    `V${base}`,
    'Z',
  ].join('');
}

/** Point on a circle, with angle 0 at twelve o'clock and growing clockwise. */
function polar(cx: number, cy: number, radius: number, angle: number): string {
  const x = cx + radius * Math.sin(angle);
  const y = cy - radius * Math.cos(angle);
  return `${x.toFixed(2)},${y.toFixed(2)}`;
}

/** One slice of a ring between two angles, in radians. */
export function arcPath(cx: number, cy: number, outer: number, inner: number, start: number, end: number): string {
  const large = end - start > Math.PI ? 1 : 0;
  return [
    `M${polar(cx, cy, outer, start)}`,
    `A${outer},${outer} 0 ${large} 1 ${polar(cx, cy, outer, end)}`,
    `L${polar(cx, cy, inner, end)}`,
    `A${inner},${inner} 0 ${large} 0 ${polar(cx, cy, inner, start)}`,
    'Z',
  ].join('');
}

/** A whole ring, for a donut with a single slice. Draw it with fill-rule="evenodd". */
export function ringPath(cx: number, cy: number, outer: number, inner: number): string {
  const circle = (r: number) =>
    `M${cx + r},${cy}A${r},${r} 0 1 1 ${cx - r},${cy}A${r},${r} 0 1 1 ${cx + r},${cy}Z`;
  return circle(outer) + circle(inner);
}

/**
 * Splits a ring into slices proportional to `values`, leaving a gap of `gap` pixels
 * (measured at `midRadius`) between neighbours. Slices too small to survive the gap
 * come back as null; the legend and table still list them.
 */
export function sliceAngles(values: number[], midRadius: number, gap = 2): ({ start: number; end: number } | null)[] {
  const total = values.reduce((sum, v) => sum + Math.max(0, v), 0);
  if (total <= 0) return values.map(() => null);
  const pad = gap / midRadius;
  let cursor = 0;
  return values.map((value) => {
    const span = (Math.max(0, value) / total) * Math.PI * 2;
    const start = cursor + pad / 2;
    const end = cursor + span - pad / 2;
    cursor += span;
    return end > start ? { start, end } : null;
  });
}

/** Whole-number share of `value` in `total`, as a percentage. */
export function percent(value: number, total: number): number {
  return total > 0 ? Math.round((value / total) * 100) : 0;
}
