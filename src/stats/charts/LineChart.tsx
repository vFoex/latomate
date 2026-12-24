/** One series over categories, e.g. focus minutes per day. Single series, so no legend. */
import { useState } from 'react';
import { niceScale } from './axis';
import {
  bandLayout, ChartTooltip, DataTable, HitBands, PLOT_HEIGHT, useWidth, XLabels, YGrid, type Tone,
} from './frame';

interface Props {
  /** Names the table view for screen readers. */
  caption: string;
  /** Header of the table's first column. */
  categoryLabel: string;
  categories: string[];
  values: number[];
  /** What the values are, e.g. "Focus Time". */
  valueLabel: string;
  /** Unit shown above the y axis and in the tooltip, e.g. "minutes". */
  unit: string;
  tone?: Tone;
}

export default function LineChart({ caption, categoryLabel, categories, values, valueLabel, unit, tone = 'red' }: Props) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);

  const scale = niceScale(Math.max(0, ...values));
  const layout = bandLayout(width, categories.length, scale);
  const points = values.map((v, i) => [layout.center(i), layout.y(v)] as const);
  const line = points.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`).join('');
  const baseline = layout.y(0);
  const last = points.length - 1;
  const area = last >= 0 ? `${line}L${points[last][0].toFixed(1)},${baseline}L${points[0][0].toFixed(1)},${baseline}Z` : '';

  return (
    <div className="chart">
      <div className="chart-plot" ref={ref} onPointerLeave={() => setHover(null)}>
        {width > 0 && (
          <svg width={width} height={PLOT_HEIGHT} aria-hidden="true" focusable="false">
            <text className="chart-axis" x={4} y={12}>{unit}</text>
            <YGrid layout={layout} scale={scale} />
            {hover !== null && (
              <line
                className="chart-crosshair"
                x1={layout.center(hover)}
                x2={layout.center(hover)}
                y1={layout.margin.top}
                y2={baseline}
              />
            )}
            <path className={`chart-area chart-fill-${tone}`} d={area} />
            <path className={`chart-line chart-stroke-${tone}`} d={line} />
            {points.map(([x, y], i) => (
              <circle key={i} className={`chart-dot chart-fill-${tone}`} cx={x} cy={y} r={i === hover ? 5.5 : 4} />
            ))}
            {last >= 0 && hover !== last && (
              <text className="chart-value" x={points[last][0] + 9} y={points[last][1]} dy="0.32em">
                {values[last]}
              </text>
            )}
            <XLabels layout={layout} labels={categories} active={hover} />
            <HitBands layout={layout} count={categories.length} onHover={setHover} />
          </svg>
        )}
        {width > 0 && hover !== null && (
          <ChartTooltip
            layout={layout}
            index={hover}
            count={categories.length}
            title={categories[hover]}
            rows={[{ label: valueLabel, tone, value: `${values[hover] ?? 0} ${unit}` }]}
          />
        )}
      </div>
      <DataTable
        caption={caption}
        headers={[categoryLabel, `${valueLabel} (${unit})`]}
        rows={categories.map((c, i) => [c, values[i] ?? 0])}
      />
    </div>
  );
}
