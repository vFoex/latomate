import { useEffect, useRef, useState, type CSSProperties } from 'react';

/** mm:ss, rounded up so the display shows 00:00 only once the time is really up. */
export function formatClock(ms: number): string {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

interface CountdownProps {
  endsAt: number;
  /** Called once when the time is up. */
  onZero: () => void;
  className?: string;
  style?: CSSProperties;
}

/**
 * The running countdown, worked out locally from `endsAt`: no storage reads, and
 * only this component re-renders while the timer runs.
 */
export default function Countdown({ endsAt, onZero, className, style }: CountdownProps) {
  const [now, setNow] = useState(() => Date.now());
  const firedFor = useRef<number | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, []);

  const left = endsAt - now;

  useEffect(() => {
    if (left <= 0 && firedFor.current !== endsAt) {
      firedFor.current = endsAt;
      onZero();
    }
  }, [left, endsAt, onZero]);

  return (
    <div className={className} style={style} role="timer" aria-live="off">
      {formatClock(left)}
    </div>
  );
}
