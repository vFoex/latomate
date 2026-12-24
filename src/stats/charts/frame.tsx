/** Pieces shared by the day-by-day charts: sizing, grid, labels, tooltip, table view. */
import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { tickValues, type Scale } from './axis';

/** Colour slots, defined as --chart-* in stats.css for each theme. */
export type Tone = 'red' | 'green' | 'blue';

export const PLOT_HEIGHT = 240;

/** Width of the element behind `ref`, kept current as the page resizes. 0 before the first layout. */
export function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    setWidth(Math.floor(el.clientWidth));
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

export interface BandLayout {
  margin: { top: number; right: number; bottom: number; left: number };
  plotWidth: number;
  plotHeight: number;
  /** Width given to each category. */
  band: number;
  /** Horizontal centre of category `i`. */
  center: (i: number) => number;
  /** Vertical position of a value. */
  y: (value: number) => number;
}

/** Lays out `count` equal categories across `width`, with room on the left for the y labels. */
export function bandLayout(width: number, count: number, scale: Scale): BandLayout {
  const margin = { top: 24, right: 8, bottom: 28, left: 14 + String(scale.top).length * 7 };
  const plotWidth = Math.max(0, width - margin.left - margin.right);
  const plotHeight = PLOT_HEIGHT - margin.top - margin.bottom;
  const band = count > 0 ? plotWidth / count : 0;
  return {
    margin,
    plotWidth,
    plotHeight,
    band,
    center: (i) => margin.left + band * (i + 0.5),
    y: (value) => margin.top + plotHeight - (value / scale.top) * plotHeight,
  };
}

/** Hairline grid with its values on the left. The line at 0 doubles as the baseline. */
export function YGrid({ layout, scale }: { layout: BandLayout; scale: Scale }) {
  const { margin, plotWidth } = layout;
  return (
    <g className="chart-grid">
      {tickValues(scale).map((value) => {
        const y = Math.round(layout.y(value)) + 0.5;
        return (
          <g key={value}>
            <line x1={margin.left} x2={margin.left + plotWidth} y1={y} y2={y} />
            <text x={margin.left - 6} y={y} dy="0.32em" textAnchor="end">{value}</text>
          </g>
        );
      })}
    </g>
  );
}

/** Category names under the plot; the hovered one is emphasised. */
export function XLabels({ layout, labels, active }: { layout: BandLayout; labels: string[]; active: number | null }) {
  const y = layout.margin.top + layout.plotHeight + 18;
  return (
    <g>
      {labels.map((label, i) => (
        <text key={i} className={`chart-axis${i === active ? ' is-active' : ''}`} x={layout.center(i)} y={y} textAnchor="middle">
          {label}
        </text>
      ))}
    </g>
  );
}

/** Invisible full-height targets, one per category, so hovering anywhere in a column works. */
export function HitBands({ layout, count, onHover }: { layout: BandLayout; count: number; onHover: (i: number) => void }) {
  const { margin, band, plotHeight } = layout;
  return (
    <g>
      {Array.from({ length: count }, (_, i) => (
        <rect
          key={i}
          className="chart-hit"
          x={margin.left + band * i}
          y={margin.top}
          width={band}
          height={plotHeight + margin.bottom}
          onPointerEnter={() => onHover(i)}
        />
      ))}
    </g>
  );
}

export interface TooltipRow {
  label: string;
  value: string | number;
  tone?: Tone;
}

/**
 * Values for the hovered category, set beside its column so it never covers the marks.
 * Decorative only: the same numbers are in the table view.
 */
export function ChartTooltip({ layout, index, count, title, rows }: {
  layout: BandLayout;
  index: number;
  count: number;
  title: string;
  rows: TooltipRow[];
}) {
  const onLeft = index < count / 2;
  const style: CSSProperties = onLeft
    ? { left: layout.margin.left + layout.band * (index + 1) + 4, top: layout.margin.top }
    : { left: layout.margin.left + layout.band * index - 4, top: layout.margin.top, transform: 'translateX(-100%)' };
  return (
    <div className="chart-tooltip" style={style} aria-hidden="true">
      <div className="chart-tooltip-title">{title}</div>
      {rows.map((row) => (
        <div key={row.label} className="chart-tooltip-row">
          {row.tone && <span className={`chart-swatch chart-bg-${row.tone}`} />}
          {row.label}
          <strong>{row.value}</strong>
        </div>
      ))}
    </div>
  );
}

/** Series names, drawn above a chart with two or more series. */
export function Legend({ items }: { items: { label: string; tone: Tone }[] }) {
  return (
    <ul className="chart-legend" aria-hidden="true">
      {items.map((item) => (
        <li key={item.label}>
          <span className={`chart-swatch chart-bg-${item.tone}`} />
          {item.label}
        </li>
      ))}
    </ul>
  );
}

/** The chart's numbers as a table, for screen readers. The drawing itself is hidden from them. */
export function DataTable({ caption, headers, rows }: { caption: string; headers: string[]; rows: (string | number)[][] }) {
  return (
    <table className="visually-hidden">
      <caption>{caption}</caption>
      <thead>
        <tr>
          {headers.map((header) => (
            <th key={header} scope="col">{header}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map(([head, ...cells], i) => (
          <tr key={i}>
            <th scope="row">{head}</th>
            {cells.map((cell, j) => (
              <td key={j}>{cell}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
