/** Share of a whole, e.g. sessions by type. The legend lists every value and share. */
import { useState } from 'react';
import { arcPath, percent, ringPath, sliceAngles } from './axis';
import type { Tone } from './frame';

export interface DonutSlice {
  label: string;
  tone: Tone;
  value: number;
}

interface Props {
  slices: DonutSlice[];
  /** Shown under the total in the centre, e.g. "Sessions". */
  totalLabel: string;
}

const SIZE = 200;
const C = SIZE / 2;
const OUTER = 92;
const INNER = 60;

export default function Donut({ slices, totalLabel }: Props) {
  const [hover, setHover] = useState<number | null>(null);
  const total = slices.reduce((sum, s) => sum + s.value, 0);
  const angles = sliceAngles(slices.map((s) => s.value), (OUTER + INNER) / 2);
  const filled = slices.filter((s) => s.value > 0).length;
  const sliceClass = (i: number) => `donut-slice chart-fill-${slices[i].tone}${hover !== null && hover !== i ? ' is-dimmed' : ''}`;
  const focus = hover !== null ? slices[hover] : null;

  return (
    <div className="donut" onPointerLeave={() => setHover(null)}>
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} aria-hidden="true" focusable="false">
        {slices.map((s, i) => {
          if (s.value <= 0) return null;
          const d = filled === 1 ? ringPath(C, C, OUTER, INNER) : angles[i] && arcPath(C, C, OUTER, INNER, angles[i]!.start, angles[i]!.end);
          return d ? <path key={s.label} className={sliceClass(i)} d={d} fillRule="evenodd" onPointerEnter={() => setHover(i)} /> : null;
        })}
        <text className="donut-total" x={C} y={C - 2} textAnchor="middle">{focus ? focus.value : total}</text>
        <text className="donut-caption" x={C} y={C + 20} textAnchor="middle">{focus ? focus.label : totalLabel}</text>
      </svg>
      <ul className="donut-legend">
        {slices.map((s, i) => (
          <li key={s.label} className={hover === i ? 'is-active' : undefined} onPointerEnter={() => setHover(i)}>
            <span className={`chart-swatch chart-bg-${s.tone}`} aria-hidden="true" />
            <span>{s.label}</span>
            <span className="donut-value">{s.value}</span>
            <span className="donut-share">{percent(s.value, total)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
