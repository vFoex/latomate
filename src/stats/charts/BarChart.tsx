/** Grouped bars per category, e.g. completed and interrupted sessions per day. */
import { useState } from 'react';
import { barPath, niceScale } from './axis';
import {
  bandLayout, ChartTooltip, DataTable, HitBands, Legend, PLOT_HEIGHT, useWidth, XLabels, YGrid, type Tone,
} from './frame';

export interface BarSeries {
  label: string;
  tone: Tone;
  values: number[];
}

interface Props {
  /** Names the table view for screen readers. */
  caption: string;
  /** Header of the table's first column. */
  categoryLabel: string;
  categories: string[];
  series: BarSeries[];
}

const MAX_BAR = 24;
const GAP = 2;

export default function BarChart({ caption, categoryLabel, categories, series }: Props) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);

  const scale = niceScale(Math.max(0, ...series.flatMap((s) => s.values)));
  const layout = bandLayout(width, categories.length, scale);
  const count = series.length;
  const barWidth = Math.max(2, Math.min(MAX_BAR, (layout.band * 0.6 - GAP * (count - 1)) / count));
  const groupWidth = barWidth * count + GAP * (count - 1);
  const baseline = layout.y(0);

  return (
    <div className="chart">
      {count > 1 && <Legend items={series} />}
      <div className="chart-plot" ref={ref} onPointerLeave={() => setHover(null)}>
        {width > 0 && (
          <svg width={width} height={PLOT_HEIGHT} aria-hidden="true" focusable="false">
            {hover !== null && (
              <rect
                className="chart-band"
                x={layout.margin.left + layout.band * hover}
                y={layout.margin.top}
                width={layout.band}
                height={layout.plotHeight}
                rx={6}
              />
            )}
            <YGrid layout={layout} scale={scale} />
            {categories.map((_, i) =>
              series.map((s, k) => {
                const value = s.values[i] ?? 0;
                if (value <= 0) return null;
                const x = layout.center(i) - groupWidth / 2 + k * (barWidth + GAP);
                const top = layout.y(value);
                return <path key={`${i}-${k}`} className={`chart-fill-${s.tone}`} d={barPath(x, top, barWidth, baseline - top)} />;
              }),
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
            rows={series.map((s) => ({ label: s.label, tone: s.tone, value: s.values[hover] ?? 0 }))}
          />
        )}
      </div>
      <DataTable
        caption={caption}
        headers={[categoryLabel, ...series.map((s) => s.label)]}
        rows={categories.map((c, i) => [c, ...series.map((s) => s.values[i] ?? 0)])}
      />
    </div>
  );
}
