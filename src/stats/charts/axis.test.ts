import { describe, expect, it } from 'vitest';
import { barPath, niceScale, percent, sliceAngles, tickValues } from './axis';

describe('niceScale', () => {
  it('rounds the top up to a 1, 2 or 5 step', () => {
    expect(niceScale(7)).toEqual({ top: 8, step: 2 });
    expect(niceScale(13)).toEqual({ top: 15, step: 5 });
    expect(niceScale(125)).toEqual({ top: 150, step: 50 });
  });

  it('never uses a step below one', () => {
    expect(niceScale(1)).toEqual({ top: 1, step: 1 });
    expect(niceScale(3)).toEqual({ top: 3, step: 1 });
  });

  it('gives an empty chart a 0–4 axis', () => {
    expect(niceScale(0)).toEqual({ top: 4, step: 1 });
    expect(niceScale(Number.NaN)).toEqual({ top: 4, step: 1 });
  });
});

describe('tickValues', () => {
  it('lists every grid line from zero to the top', () => {
    expect(tickValues({ top: 8, step: 2 })).toEqual([0, 2, 4, 6, 8]);
    expect(tickValues({ top: 150, step: 50 })).toEqual([0, 50, 100, 150]);
  });
});

describe('barPath', () => {
  it('rounds the top corners and keeps the base square', () => {
    expect(barPath(10, 20, 24, 100)).toBe('M10,120V24A4,4 0 0 1 14,20H30A4,4 0 0 1 34,24V120Z');
  });

  it('shrinks the radius for very short bars', () => {
    expect(barPath(0, 98, 24, 2)).toBe('M0,100V100A2,2 0 0 1 2,98H22A2,2 0 0 1 24,100V100Z');
  });
});

describe('sliceAngles', () => {
  it('splits the ring in proportion, with a gap on each side', () => {
    const [a, b] = sliceAngles([1, 1], 100, 2);
    expect(a!.start).toBeCloseTo(0.01);
    expect(a!.end).toBeCloseTo(Math.PI - 0.01);
    expect(b!.start).toBeCloseTo(Math.PI + 0.01);
    expect(b!.end).toBeCloseTo(2 * Math.PI - 0.01);
  });

  it('drops slices too thin to survive the gap', () => {
    const slices = sliceAngles([10000, 1], 74, 2);
    expect(slices[0]).not.toBeNull();
    expect(slices[1]).toBeNull();
  });

  it('draws nothing when every value is zero', () => {
    expect(sliceAngles([0, 0], 74)).toEqual([null, null]);
  });
});

describe('percent', () => {
  it('rounds to whole numbers and survives a zero total', () => {
    expect(percent(1, 3)).toBe(33);
    expect(percent(2, 3)).toBe(67);
    expect(percent(5, 0)).toBe(0);
  });
});
