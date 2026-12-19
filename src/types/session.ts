// Session recording types

import type { SessionType, TimerMode } from './timer';

export interface SessionRecord {
  id: string;
  type: SessionType;
  timerMode: TimerMode;
  startTime: string; // ISO timestamp
  endTime: string; // ISO timestamp
  duration: number; // in seconds
  completed: boolean;
  interrupted: boolean;
  notes?: string; // Pour Phase 6 (Prise de notes)
  tags?: string[]; // Tags associés à la session (Phase 5.1)
}
