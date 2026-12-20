// LaTomate demo data, for store screenshots.
//
// HOW TO USE
// 1. Use a separate Chrome profile: this REPLACES the profile's sessions, tags
//    and timer state. What was there before is copied to `demoBackup`
//    (restore snippet at the bottom of this file).
// 2. Open the extension's Statistics or Options page, right-click → Inspect,
//    and paste this whole file into the Console.
// 3. Close and reopen the popup and the Statistics page.
//
// WHAT YOU GET (seeded: every run produces the same year, so the English and
// French screenshot sets match)
// - About a year of sessions, lighter on weekends, with gaps
// - A 23-day streak that includes today (the day before it is empty)
// - A best day of exactly 9 completed work sessions
// - 8 tags with realistic names, used unevenly; "Deep work" is preselected
// Run it after 2 am, so today's sessions fit before the current time.
//
// Format: matches src/types/session.ts (SessionRecord) and
// src/types/settings.ts (UserTags). Durations are in seconds, times are ISO.

(async function generateDemoData() {
  const SEED = 20261219;
  const DAYS = 365;
  const STREAK_DAYS = 23; // today plus the 22 days before it
  const BEST_DAY_AGO = 47; // the day with exactly 9 completed work sessions
  const BEST_DAY_SESSIONS = 9;

  // Small seeded PRNG (mulberry32), so the output is reproducible.
  let state = SEED;
  const rand = () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const randInt = (min, max) => min + Math.floor(rand() * (max - min + 1));
  const weighted = (items) => {
    const total = items.reduce((sum, item) => sum + item.weight, 0);
    let r = rand() * total;
    for (const item of items) {
      r -= item.weight;
      if (r < 0) return item;
    }
    return items[items.length - 1];
  };

  const now = new Date();
  const MINUTE = 60 * 1000;
  const yearAgo = new Date(now.getFullYear() - 1, now.getMonth(), now.getDate());

  // 1. Tags: the colours are the extension's own 8 defaults.
  const tagDefs = [
    { key: 'client', name: 'Client A', color: '#3498db', weight: 30 },
    { key: 'deep', name: 'Deep work', color: '#e74c3c', weight: 20 },
    { key: 'thesis', name: 'Thesis', color: '#9b59b6', weight: 18 },
    { key: 'side', name: 'Side project', color: '#2ecc71', weight: 14 },
    { key: 'writing', name: 'Writing', color: '#e67e22', weight: 6 },
    { key: 'learning', name: 'Learning', color: '#1abc9c', weight: 5 },
    { key: 'reading', name: 'Reading', color: '#f39c12', weight: 4 },
    { key: 'admin', name: 'Admin', color: '#34495e', weight: 3 },
  ];
  const tags = tagDefs.map((def, i) => ({
    id: `tag_demo_${def.key}`,
    name: def.name,
    color: def.color,
    createdAt: new Date(yearAgo.getTime() + i * MINUTE).toISOString(),
  }));
  const tagChoices = tagDefs.map((def, i) => ({ id: tags[i].id, weight: def.weight }));

  // 2. Timer modes, in minutes (src/utils/timerModes.ts).
  const modes = [
    { id: 'pomodoro', work: 25, short: 5, long: 15, weight: 75 },
    { id: 'intensive', work: 45, short: 15, long: 30, weight: 12 },
    { id: '52-17', work: 52, short: 17, long: 17, weight: 13 },
  ];

  // 3. Sessions, day by day, oldest first.
  const sessions = [];
  let idCounter = 0;
  const addSession = (type, timerMode, start, durationSec, completed, tagIds) => {
    sessions.push({
      id: `session_${start.getTime()}_demo${(idCounter++).toString(36)}`,
      type,
      timerMode,
      startTime: start.toISOString(),
      endTime: new Date(start.getTime() + durationSec * 1000).toISOString(),
      duration: durationSec,
      completed,
      interrupted: !completed,
      tags: type === 'work' ? tagIds : [],
    });
  };

  for (let daysAgo = DAYS - 1; daysAgo >= 0; daysAgo--) {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysAgo);
    const weekend = day.getDay() === 0 || day.getDay() === 6;

    let target; // completed work sessions wanted on this day
    if (daysAgo === STREAK_DAYS) target = 0; // the gap that starts the streak
    else if (daysAgo === BEST_DAY_AGO) target = BEST_DAY_SESSIONS;
    else if (daysAgo === 0) target = 3;
    else if (daysAgo < STREAK_DAYS) target = weekend ? randInt(1, 3) : randInt(2, 7);
    else if (rand() < (weekend ? 0.3 : 0.8)) target = weekend ? randInt(1, 3) : randInt(2, 7);
    else target = 0;
    if (target === 0) continue;

    const mode = weighted(modes);
    const dayTags = [weighted(tagChoices).id];

    // Today: schedule backwards so everything ends before the current time.
    let cursor;
    if (daysAgo === 0) {
      const perCycle = (mode.work + mode.short) * MINUTE;
      cursor = new Date(now.getTime() - target * perCycle - 5 * MINUTE);
      if (cursor < day) {
        target = Math.max(1, Math.floor((now - day - 5 * MINUTE) / perCycle));
        cursor = new Date(day.getTime() + 2 * MINUTE);
      }
    } else {
      cursor = new Date(day.getTime() + randInt(8 * 60 + 15, 10 * 60) * MINUTE);
    }

    let completedToday = 0;
    while (completedToday < target) {
      // Most sessions share the day's main tag; some get a second one.
      const sessionTags = rand() < 0.75 ? [...dayTags] : [weighted(tagChoices).id];
      if (rand() < 0.15) {
        const extra = weighted(tagChoices).id;
        if (!sessionTags.includes(extra)) sessionTags.push(extra);
      }

      // ~8% interrupted (never today, to keep the popup count clean).
      if (daysAgo > 0 && daysAgo !== BEST_DAY_AGO && rand() < 0.08) {
        const cut = randInt(3, mode.work - 5);
        addSession('work', mode.id, cursor, cut * 60, false, sessionTags);
        cursor = new Date(cursor.getTime() + (cut + randInt(5, 20)) * MINUTE);
        continue;
      }

      addSession('work', mode.id, cursor, mode.work * 60, true, sessionTags);
      completedToday++;
      cursor = new Date(cursor.getTime() + mode.work * MINUTE);

      if (completedToday < target) {
        const isLong = completedToday % 4 === 0;
        const breakMin = isLong ? mode.long : mode.short;
        addSession(isLong ? 'longBreak' : 'shortBreak', mode.id, cursor, breakMin * 60, true, []);
        cursor = new Date(cursor.getTime() + (breakMin + randInt(0, 3)) * MINUTE);
        if (completedToday === 4) cursor = new Date(cursor.getTime() + randInt(40, 70) * MINUTE); // lunch
      }
    }
  }

  // 4. Back up what was there (only once, so a second run keeps the original).
  const before = await chrome.storage.local.get(['sessions', 'userTags', 'timerState', 'installedAt', 'demoBackup']);
  if (!before.demoBackup) {
    const { demoBackup, ...original } = before;
    await chrome.storage.local.set({ demoBackup: { savedAt: now.toISOString(), ...original } });
  }

  // 5. Write everything.
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const completedTodayCount = sessions.filter(
    (s) => s.type === 'work' && s.completed && new Date(s.startTime) >= todayStart,
  ).length;
  await chrome.storage.local.set({
    sessions,
    userTags: { tags },
    timerState: {
      isRunning: false,
      isPaused: false,
      endTime: null,
      sessionType: 'work',
      completedPomodoros: completedTodayCount,
      selectedTags: ['tag_demo_deep'],
    },
    installedAt: yearAgo.getTime(),
  });

  // 6. Summary, computed the same way as the Statistics page.
  const workDone = sessions.filter((s) => s.type === 'work' && s.completed);
  const perDay = new Map();
  for (const s of workDone) {
    const key = new Date(s.startTime).toDateString();
    perDay.set(key, (perDay.get(key) || 0) + 1);
  }
  let streak = 0;
  const cursorDay = new Date(todayStart);
  if (!perDay.has(cursorDay.toDateString())) cursorDay.setDate(cursorDay.getDate() - 1);
  while (perDay.has(cursorDay.toDateString())) {
    streak++;
    cursorDay.setDate(cursorDay.getDate() - 1);
  }
  const perTag = Object.fromEntries(
    tags.map((t) => [t.name, workDone.filter((s) => s.tags.includes(t.id)).length]),
  );
  console.log('🍅 Demo data written:', {
    sessions: sessions.length,
    completedWork: workDone.length,
    activeDays: perDay.size,
    streak,
    bestDay: Math.max(...perDay.values()),
    completedToday: completedTodayCount,
    perTag,
  });
  console.log('Close and reopen the popup and the Statistics page to see it.');
})();

// RESTORE the data that was there before (paste into the same Console):
//
// (async () => {
//   const { demoBackup } = await chrome.storage.local.get('demoBackup');
//   if (!demoBackup) return console.log('No backup found.');
//   const { savedAt, ...original } = demoBackup;
//   await chrome.storage.local.remove(['sessions', 'userTags', 'timerState', 'installedAt', 'demoBackup']);
//   await chrome.storage.local.set(original);
//   console.log('Restored the data saved on', savedAt);
// })();
