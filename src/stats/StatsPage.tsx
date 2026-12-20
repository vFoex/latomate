import { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { getSessions, isCountedSession } from '../utils/storage';
import { sendCommand } from '../shared/messages';
import {
  addDays,
  filterByDate,
  localDateKey,
  parseDateKey,
  sessionDayKey,
  startOfWeek,
  weekStartDay,
  type DateFilter,
} from '../utils/dates';
import { getStoredLanguage, getTranslation, type Language } from '../utils/i18n';
import { getStoredTheme, applyTheme, watchSystemTheme } from '../utils/theme';
import type { SessionRecord, SessionType, TimerMode } from '../types';
import type { SessionTag } from '../types/settings';
import { getUserTags } from '../utils/tags';
import { computeStreak } from '../utils/streak';
import PageLayout from '../components/PageLayout';
import { BarChart, Bar, LineChart, Line, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import './stats.css';
import Icon from '../components/Icon';

type Tab = 'overview' | 'details' | 'charts' | 'tags';

type FilterType = 'all' | SessionType;
type FilterMode = 'all' | TimerMode;
type FilterDate = DateFilter;

function StatsPage() {
  const [activeTab, setActiveTab] = useState<Tab>('overview');
  const [sessions, setSessions] = useState<SessionRecord[]>([]);
  const [language, setLanguage] = useState<Language>('en');
  const [loading, setLoading] = useState(true);
  const [availableTags, setAvailableTags] = useState<SessionTag[]>([]);

  // Keep <html lang> in step with the UI language (screen readers, hyphenation)
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  useEffect(() => {
    // Load language
    getStoredLanguage().then(setLanguage);
    
    // Load theme
    getStoredTheme().then((theme) => {
      applyTheme(theme);
    });
    
    // Watch for system theme changes
    const unwatch = watchSystemTheme(async () => {
      const theme = await getStoredTheme();
      applyTheme(theme);
    });
    
    // Load sessions
    loadSessions();
    
    // Load available tags
    getUserTags().then(setAvailableTags);
    
    // Listen for language/theme changes
    const handleStorageChange = (changes: { [key: string]: chrome.storage.StorageChange }) => {
      if (changes.theme) {
        applyTheme(changes.theme.newValue);
      }
      if (changes.language) {
        setLanguage(changes.language.newValue);
      }
      if (changes.sessions) {
        loadSessions();
      }
    };
    
    chrome.storage.onChanged.addListener(handleStorageChange);
    
    return () => {
      unwatch();
      chrome.storage.onChanged.removeListener(handleStorageChange);
    };
  }, []);

  const loadSessions = async () => {
    setLoading(true);
    const allSessions = await getSessions();
    // v1 records that were never finished (the old pause/resume) don't count.
    setSessions(allSessions.filter(isCountedSession));
    setLoading(false);
  };

  return (
    <PageLayout 
      title={getTranslation('stats.title', language)}
      icon={<img src="/icons/icon48.png" alt="LaTomate" />}
      language={language}
    >
      <nav className="stats-tabs">
        <button
          className={`tab ${activeTab === 'overview' ? 'active' : ''}`}
          onClick={() => setActiveTab('overview')}
        >
          {getTranslation('stats.tabs.overview', language)}
        </button>
        <button
          className={`tab ${activeTab === 'details' ? 'active' : ''}`}
          onClick={() => setActiveTab('details')}
        >
          {getTranslation('stats.tabs.details', language)}
        </button>
        <button
          className={`tab ${activeTab === 'charts' ? 'active' : ''}`}
          onClick={() => setActiveTab('charts')}
        >
          {getTranslation('stats.tabs.charts', language)}
        </button>
        <button
          className={`tab ${activeTab === 'tags' ? 'active' : ''}`}
          onClick={() => setActiveTab('tags')}
        >
          {getTranslation('stats.tabs.tags', language)}
        </button>
      </nav>

      <main className="stats-content">
        {loading ? (
          <div className="loading">
            <div style={{ fontSize: '48px', marginBottom: '16px' }}>🍅</div>
            {getTranslation('stats.loading', language)}
          </div>
        ) : sessions.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">
              <Icon name="insights" className="icon-xl" />
            </div>
            <h2 className="empty-state-title">{getTranslation('stats.empty.title', language)}</h2>
            <p className="empty-state-text">
              {getTranslation('stats.empty.text', language)}
            </p>
          </div>
        ) : (
          <>
            {activeTab === 'overview' && <OverviewTab sessions={sessions} language={language} />}
            {activeTab === 'details' && <DetailsTab _sessions={sessions} _language={language} _availableTags={availableTags} />}
            {activeTab === 'charts' && <ChartsTab _sessions={sessions} _language={language} />}
            {activeTab === 'tags' && <TagsTab _sessions={sessions} language={language} _availableTags={availableTags} />}
          </>
        )}
      </main>
    </PageLayout>
  );
}

// Placeholder components
function OverviewTab({ sessions, language }: { sessions: SessionRecord[]; language: Language }) {
  // Calculate today's stats
  const now = new Date();
  const todayKey = localDateKey(now);
  // Sessions from `fromKey` up to today, by the local day each one belongs to.
  const since = (fromKey: string) =>
    sessions.filter((s) => {
      const day = sessionDayKey(s);
      return day >= fromKey && day <= todayKey;
    });
  const todaySessions = since(todayKey);
  const todayCompleted = todaySessions.filter(s => s.completed && s.type === 'work');
  const todayFocusTime = todayCompleted.reduce((total, s) => total + (s.duration || 0), 0);

  // Calculate this week's stats
  // Weeks start on Monday in French and on Sunday in English.
  const weekSessions = since(startOfWeek(todayKey, weekStartDay(language)));
  const weekCompleted = weekSessions.filter(s => s.completed && s.type === 'work');
  const weekFocusTime = weekCompleted.reduce((total, s) => total + (s.duration || 0), 0);

  // Calculate this month's stats
  const monthSessions = since(`${todayKey.slice(0, 8)}01`);
  const monthCompleted = monthSessions.filter(s => s.completed && s.type === 'work');
  const monthFocusTime = monthCompleted.reduce((total, s) => total + (s.duration || 0), 0);

  // Streak: consecutive days with a completed work session. If today is still
  // empty the streak counts up to yesterday and is flagged "at risk".
  const { current: currentStreak, atRisk: streakAtRisk } = computeStreak(sessions, now);

  // Format time helper (duration is in seconds)
  const formatTime = (seconds: number) => {
    const totalMinutes = Math.floor(seconds / 60);
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    
    if (hours > 0) {
      return `${hours}h ${minutes}m`;
    }
    return `${minutes}m`;
  };

  const t = (key: string) => getTranslation(key, language);

  return (
    <div className="overview-tab">
      {/* First Row: Current Streak + Activity Heatmap */}
      <div className="overview-row-1">
        {/* Current Streak Card */}
        <div className="stat-card stat-card-highlight">
          <div className="stat-card-header">
            <Icon name="local_fire_department" className="stat-card-icon" />
            <h3>{t('stats.currentStreak')}</h3>
          </div>
          <div className="stat-card-content stat-card-center">
            <div className="streak-value">{currentStreak}</div>
            <div className="streak-label">{t('stats.days')}</div>
            {streakAtRisk && (
              <div className="streak-hint">{t('stats.streakAtRisk')}</div>
            )}
          </div>
        </div>

        {/* Activity Heatmap */}
        <ActivityHeatmap sessions={sessions} language={language} />
      </div>

      {/* Second Row: Other Stats */}
      <div className="stats-grid">
        {/* Today Card */}
        <div className="stat-card">
          <div className="stat-card-header">
            <Icon name="calendar_today" className="stat-card-icon" />
            <h3>{t('stats.today')}</h3>
          </div>
          <div className="stat-card-content">
            <div className="stat-item">
              <span className="stat-label">{t('stats.sessions')}</span>
              <span className="stat-value">{todaySessions.length}</span>
            </div>
            <div className="stat-item">
              <span className="stat-label">{t('stats.completed')}</span>
              <span className="stat-value stat-value-success">{todayCompleted.length}</span>
            </div>
            <div className="stat-item">
              <span className="stat-label">{t('stats.focusTime')}</span>
              <span className="stat-value stat-value-primary">{formatTime(todayFocusTime)}</span>
            </div>
          </div>
        </div>

        {/* This Week Card */}
        <div className="stat-card">
          <div className="stat-card-header">
            <Icon name="bar_chart" className="stat-card-icon" />
            <h3>{t('stats.thisWeek')}</h3>
          </div>
          <div className="stat-card-content">
            <div className="stat-item">
              <span className="stat-label">{t('stats.sessions')}</span>
              <span className="stat-value">{weekSessions.length}</span>
            </div>
            <div className="stat-item">
              <span className="stat-label">{t('stats.completed')}</span>
              <span className="stat-value stat-value-success">{weekCompleted.length}</span>
            </div>
            <div className="stat-item">
              <span className="stat-label">{t('stats.focusTime')}</span>
              <span className="stat-value stat-value-primary">{formatTime(weekFocusTime)}</span>
            </div>
          </div>
        </div>

        {/* This Month Card */}
        <div className="stat-card">
          <div className="stat-card-header">
            <Icon name="trending_up" className="stat-card-icon" />
            <h3>{t('stats.thisMonth')}</h3>
          </div>
          <div className="stat-card-content">
            <div className="stat-item">
              <span className="stat-label">{t('stats.sessions')}</span>
              <span className="stat-value">{monthSessions.length}</span>
            </div>
            <div className="stat-item">
              <span className="stat-label">{t('stats.completed')}</span>
              <span className="stat-value stat-value-success">{monthCompleted.length}</span>
            </div>
            <div className="stat-item">
              <span className="stat-label">{t('stats.focusTime')}</span>
              <span className="stat-value stat-value-primary">{formatTime(monthFocusTime)}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

interface HeatmapDay {
  key: string;
  date: Date;
  count: number;
  /** False for the blank cells that pad the first and last weeks. */
  inRange: boolean;
}

// Activity Heatmap Component (GitHub-style)
function ActivityHeatmap({ sessions, language }: { sessions: SessionRecord[]; language: Language }) {
  const t = (key: string) => getTranslation(key, language);
  const [tooltip, setTooltip] = useState<{ x: number; y: number; date: string; count: number } | null>(null);

  const firstDay = weekStartDay(language);

  // Columns are calendar weeks (Monday first in French, Sunday in English).
  // Cells before the first of the 365 days and after today are blank.
  const { weeks, totalSessions } = useMemo(() => {
    const todayKey = localDateKey(new Date());
    const firstKey = addDays(todayKey, -364);
    const counts = new Map<string, number>();
    for (const session of sessions) {
      if (session.completed && session.type === 'work') {
        const key = sessionDayKey(session);
        counts.set(key, (counts.get(key) ?? 0) + 1);
      }
    }

    const grid: HeatmapDay[][] = [];
    let total = 0;
    let key = startOfWeek(firstKey, firstDay);
    while (key <= todayKey) {
      const week: HeatmapDay[] = [];
      for (let i = 0; i < 7; i++) {
        const inRange = key >= firstKey && key <= todayKey;
        const count = inRange ? counts.get(key) ?? 0 : 0;
        total += count;
        week.push({ key, date: parseDateKey(key)!, count, inRange });
        key = addDays(key, 1);
      }
      grid.push(week);
    }
    return { weeks: grid, totalSessions: total };
  }, [sessions, firstDay]);

  // Get color intensity based on count
  const getColor = (count: number): string => {
    if (count === 0) return 'var(--heatmap-empty)';
    if (count === 1) return 'var(--heatmap-level-1)';
    if (count <= 3) return 'var(--heatmap-level-2)';
    if (count <= 5) return 'var(--heatmap-level-3)';
    return 'var(--heatmap-level-4)';
  };

  // Labels on the Monday, Wednesday and Friday rows, wherever the week starts.
  // 4 Jan 2026 is a Sunday, so 4 + n falls on weekday n.
  const dayLabels = Array.from({ length: 7 }, (_, row) => {
    const weekday = (firstDay + row) % 7;
    return weekday === 1 || weekday === 3 || weekday === 5
      ? new Date(2026, 0, 4 + weekday).toLocaleDateString(language, { weekday: 'short' })
      : '';
  });

  // Month labels - show month name only once when month changes
  const monthLabels: string[] = [];
  let lastDisplayedMonth = -1;
  let lastDisplayedYear = -1;

  weeks.forEach((week) => {
    const shown = week.find((day) => day.inRange) ?? week[0];
    const currentMonth = shown.date.getMonth();
    const currentYear = shown.date.getFullYear();

    if (currentMonth !== lastDisplayedMonth || currentYear !== lastDisplayedYear) {
      monthLabels.push(shown.date.toLocaleDateString(language, { month: 'short' }));
      lastDisplayedMonth = currentMonth;
      lastDisplayedYear = currentYear;
    } else {
      monthLabels.push('');
    }
  });

  return (
    <div className="activity-heatmap">
      <div className="heatmap-header">
        <h3 className="heatmap-title">
          <Icon name="calendar_month" className="icon-md" />
          {t('stats.activityHeatmap') || 'Activity Heatmap'}
        </h3>
        <div className="heatmap-summary">
          {totalSessions.toLocaleString(language)} {t('stats.sessions').toLowerCase()} {t('stats.last12Months') || 'in the last 12 months'}
        </div>
      </div>
      
      {/* The day labels stay put; when the card is too narrow for 53 weeks, the
          oldest weeks are cut off on the left and the most recent ones stay visible. */}
      <div className="heatmap-container">
        <div className="heatmap-days">
          {dayLabels.map((label, row) => (
            <div key={row} className="day-label">
              {label}
            </div>
          ))}
        </div>

        <div className="heatmap-weeks">
          <div className="heatmap-months">
            {monthLabels.map((label, index) => (
              <div key={index} className="month-label">
                {label}
              </div>
            ))}
          </div>

          <div className="heatmap-grid">
            {weeks.map((week, weekIndex) => (
              <div key={weekIndex} className="heatmap-week">
                {week.map((day) => {
                  if (!day.inRange) {
                    return <div key={day.key} className="heatmap-cell heatmap-cell-pad" aria-hidden="true" />;
                  }
                  const dateStr = day.date.toLocaleDateString(language, { 
                    month: 'short', 
                    day: 'numeric',
                    year: 'numeric'
                  });
                  return (
                    <div
                      key={day.key}
                      className="heatmap-cell"
                      style={{ backgroundColor: getColor(day.count) }}
                      data-count={day.count}
                      data-date={day.key}
                      onMouseEnter={(e) => {
                        if (day.count > 0) {
                          const rect = e.currentTarget.getBoundingClientRect();
                          setTooltip({
                            x: rect.left + rect.width / 2,
                            y: rect.top - 8,
                            date: dateStr,
                            count: day.count
                          });
                        }
                      }}
                      onMouseLeave={() => setTooltip(null)}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Legend */}
      <div className="heatmap-legend">
        <span className="legend-label">{t('stats.less')}</span>
        <div className="legend-colors">
          <div className="legend-cell" style={{ backgroundColor: 'var(--heatmap-empty)' }} />
          <div className="legend-cell" style={{ backgroundColor: 'var(--heatmap-level-1)' }} />
          <div className="legend-cell" style={{ backgroundColor: 'var(--heatmap-level-2)' }} />
          <div className="legend-cell" style={{ backgroundColor: 'var(--heatmap-level-3)' }} />
          <div className="legend-cell" style={{ backgroundColor: 'var(--heatmap-level-4)' }} />
        </div>
        <span className="legend-label">{t('stats.more')}</span>
      </div>

      {/* Tooltip */}
      {tooltip && createPortal(
        <div
          className="heatmap-tooltip"
          style={{
            position: 'fixed',
            left: `${tooltip.x}px`,
            top: `${tooltip.y}px`,
            transform: 'translate(-50%, -100%)',
            pointerEvents: 'none',
            zIndex: 9999
          }}
        >
          <div className="heatmap-tooltip-content">
            <div className="heatmap-tooltip-count">
              {tooltip.count} {tooltip.count === 1 ? t('stats.session') || 'session' : t('stats.sessions') || 'sessions'}
            </div>
            <div className="heatmap-tooltip-date">{tooltip.date}</div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}

interface DateFilterControlsProps {
  language: Language;
  filter: FilterDate;
  onFilterChange: (filter: FilterDate) => void;
  start: string;
  onStartChange: (value: string) => void;
  end: string;
  onEndChange: (value: string) => void;
}

/** The date range picker shared by the Details and Tags tabs. */
function DateFilterControls({ language, filter, onFilterChange, start, onStartChange, end, onEndChange }: DateFilterControlsProps) {
  const t = (key: string) => getTranslation(key, language);
  return (
    <>
      <div className="filter-group">
        <label>{t('stats.filter.date')}</label>
        <select value={filter} onChange={(e) => onFilterChange(e.target.value as FilterDate)}>
          <option value="all">{t('stats.filter.all')}</option>
          <option value="today">{t('stats.filter.today')}</option>
          <option value="week">{t('stats.filter.week')}</option>
          <option value="month">{t('stats.filter.month')}</option>
          <option value="custom">{t('stats.filter.custom')}</option>
        </select>
      </div>

      {filter === 'custom' && (
        <>
          <div className="filter-group">
            <label>{t('stats.filter.from')}</label>
            <input type="date" value={start} onChange={(e) => onStartChange(e.target.value)} className="date-input" />
          </div>
          <div className="filter-group">
            <label>{t('stats.filter.to')}</label>
            <input type="date" value={end} onChange={(e) => onEndChange(e.target.value)} className="date-input" />
          </div>
        </>
      )}
    </>
  );
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
function DetailsTab({ _sessions, _language, _availableTags }: { _sessions: SessionRecord[]; _language: Language; _availableTags: SessionTag[] }) {
  const [filterType, setFilterType] = useState<FilterType>('all');
  const [filterMode, setFilterMode] = useState<FilterMode>('all');
  const [filterDate, setFilterDate] = useState<FilterDate>('all');
  const [customStartDate, setCustomStartDate] = useState<string>('');
  const [customEndDate, setCustomEndDate] = useState<string>('');
  const t = (key: string) => getTranslation(key, _language);

  const filteredSessions = useMemo(() => {
    let filtered = filterByDate(_sessions, filterDate, new Date(), customStartDate, customEndDate);
    if (filterType !== 'all') filtered = filtered.filter((s) => s.type === filterType);
    if (filterMode !== 'all') filtered = filtered.filter((s) => s.timerMode === filterMode);
    return filtered;
  }, [_sessions, filterType, filterMode, filterDate, customStartDate, customEndDate]);

  // The service worker is the only writer of the history; the list reloads
  // through the storage listener once it has deleted the session.
  const handleDelete = async (sessionId: string) => {
    if (!confirm(t('stats.delete.confirm'))) return;
    const response = await sendCommand({ type: 'sessions/delete', id: sessionId });
    if (!response.ok) alert(t('stats.delete.failed'));
  };

  const getTypeEmoji = (type: SessionType) => {
    switch (type) {
      case 'work': return '💼';
      case 'shortBreak': return '☕';
      case 'longBreak': return '🌴';
    }
  };

  const getTypeLabel = (type: SessionType) => {
    switch (type) {
      case 'work': return t('session.work');
      case 'shortBreak': return t('session.shortBreak');
      case 'longBreak': return t('session.longBreak');
    }
  };

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}m ${secs}s`;
  };

  const formatDate = (isoString: string) => {
    const date = new Date(isoString);
    return date.toLocaleDateString(_language, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <div className="details-tab">
      {/* Filters */}
      <div className="filters-container">
        <DateFilterControls
          language={_language}
          filter={filterDate}
          onFilterChange={setFilterDate}
          start={customStartDate}
          onStartChange={setCustomStartDate}
          end={customEndDate}
          onEndChange={setCustomEndDate}
        />

        <div className="filter-group">
          <label>{t('stats.filter.type')}</label>
          <select value={filterType} onChange={(e) => setFilterType(e.target.value as FilterType)}>
            <option value="all">{t('stats.filter.allTypes')}</option>
            <option value="work">💼 {t('session.work')}</option>
            <option value="shortBreak">☕ {t('session.shortBreak')}</option>
            <option value="longBreak">🌴 {t('session.longBreak')}</option>
          </select>
        </div>

        <div className="filter-group">
          <label>{t('stats.filter.mode')}</label>
          <select value={filterMode} onChange={(e) => setFilterMode(e.target.value as FilterMode)}>
            <option value="all">{t('stats.filter.allModes')}</option>
            <option value="pomodoro">{t('timer.mode.pomodoro')}</option>
            <option value="intensive">{t('timer.mode.intensive')}</option>
            <option value="52-17">{t('timer.mode.52-17')}</option>
            <option value="custom">{t('timer.mode.custom')}</option>
          </select>
        </div>

        <div className="filter-results">
          {t('stats.filter.results')
            .replace('{shown}', filteredSessions.length.toLocaleString(_language))
            .replace('{total}', _sessions.length.toLocaleString(_language))}
        </div>
      </div>

      {/* Sessions Table */}
      {filteredSessions.length === 0 ? (
        <div className="empty-state" style={{ marginTop: '40px' }}>
          <div className="empty-state-icon">🔍</div>
          <h3 className="empty-state-title">{t('stats.details.noResults')}</h3>
          <p className="empty-state-text">{t('stats.details.noResultsText')}</p>
        </div>
      ) : (
        <div className="sessions-table-container">
          <table className="sessions-table">
            <thead>
              <tr>
                <th>{t('stats.table.type')}</th>
                <th>{t('stats.table.mode')}</th>
                <th>{t('stats.table.start')}</th>
                <th>{t('stats.table.duration')}</th>
                <th>{t('stats.table.status')}</th>
                <th>{t('stats.table.tags')}</th>
                <th>{t('stats.table.actions')}</th>
              </tr>
            </thead>
            <tbody>
              {filteredSessions.map((session) => (
                <tr key={session.id}>
                  <td>
                    <span className="type-badge" data-type={session.type}>
                      {getTypeEmoji(session.type)} {getTypeLabel(session.type)}
                    </span>
                  </td>
                  <td>
                    <span className="mode-badge">{session.timerMode}</span>
                  </td>
                  <td>{formatDate(session.startTime)}</td>
                  <td>{formatDuration(session.duration)}</td>
                  <td>
                    {session.completed ? (
                      <span className="status-badge status-completed">
                        <Icon name="check_circle" className="icon-sm" /> {t('stats.status.completed')}
                      </span>
                    ) : session.interrupted ? (
                      <span className="status-badge status-interrupted">
                        <Icon name="pause_circle" className="icon-sm" /> {t('stats.status.interrupted')}
                      </span>
                    ) : (
                      <span className="status-badge status-pending">
                        <Icon name="pending" className="icon-sm" /> {t('stats.status.pending')}
                      </span>
                    )}
                  </td>
                  <td>
                    <div className="session-tags">
                      {session.tags && session.tags.length > 0 ? (
                        session.tags.map((tagId) => {
                          const tag = _availableTags.find(t => t.id === tagId);
                          return tag ? (
                            <span
                              key={tag.id}
                              className="tag-badge-small"
                              style={{
                                backgroundColor: tag.color,
                                color: '#fff'
                              }}
                            >
                              {tag.name}
                            </span>
                          ) : null;
                        })
                      ) : (
                        <span className="no-tags">-</span>
                      )}
                    </div>
                  </td>
                  <td>
                    <button
                      className="delete-btn"
                      onClick={() => handleDelete(session.id)}
                      title={t('stats.delete.title')}
                      aria-label={t('stats.delete.title')}
                    >
                      🗑️
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function ChartsTab({ _sessions, _language }: { _sessions: SessionRecord[]; _language: Language }) {
  const t = (key: string) => getTranslation(key, _language);

  // Today and the 6 days before, as local day keys.
  const lastSevenDays = () => {
    const today = localDateKey(new Date());
    return Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  };

  // Prepare data for Sessions Over Time (Last 7 days)
  const getLast7DaysData = () => {
    const data = [];
    for (const key of lastSevenDays()) {
      const date = parseDateKey(key)!;
      const daySessions = _sessions.filter((s) => sessionDayKey(s) === key);
      
      data.push({
        date: date.toLocaleDateString(_language, { month: 'short', day: 'numeric' }),
        completed: daySessions.filter(s => s.completed).length,
        interrupted: daySessions.filter(s => s.interrupted).length,
        total: daySessions.length,
      });
    }
    
    return data;
  };

  // Prepare data for Focus Time by Day (Last 7 days)
  const getFocusTimeData = () => {
    const data = [];
    for (const key of lastSevenDays()) {
      const date = parseDateKey(key)!;
      const daySessions = _sessions.filter((s) => sessionDayKey(s) === key && s.completed && s.type === 'work');
      
      const totalMinutes = daySessions.reduce((sum, s) => {
        return sum + Math.floor((s.duration || 0) / 60);
      }, 0);
      
      data.push({
        date: date.toLocaleDateString(_language, { weekday: 'short' }),
        minutes: totalMinutes,
        hours: (totalMinutes / 60).toFixed(1),
      });
    }
    
    return data;
  };

  // Prepare data for Sessions by Type (Pie Chart)
  const getSessionsByType = () => {
    const workSessions = _sessions.filter(s => s.type === 'work').length;
    const shortBreakSessions = _sessions.filter(s => s.type === 'shortBreak').length;
    const longBreakSessions = _sessions.filter(s => s.type === 'longBreak').length;
    
    return [
      { name: t('stats.charts.work'), value: workSessions, color: '#e74c3c' },
      { name: t('stats.charts.shortBreak'), value: shortBreakSessions, color: '#3498db' },
      { name: t('stats.charts.longBreak'), value: longBreakSessions, color: '#2ecc71' },
    ].filter(item => item.value > 0);
  };

  const last7DaysData = getLast7DaysData();
  const focusTimeData = getFocusTimeData();
  const sessionsByType = getSessionsByType();

  // Calculate completion rate for last 30 days
  const last30DaysCompletion = () => {
    const now = new Date();
    const thirtyDaysAgo = new Date(now);
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    
    const recentSessions = _sessions.filter(s => new Date(s.startTime) >= thirtyDaysAgo);
    const completed = recentSessions.filter(s => s.completed).length;
    const total = recentSessions.length;
    
    return total > 0 ? Math.round((completed / total) * 100) : 0;
  };

  const completionRate = last30DaysCompletion();

  if (_sessions.length === 0) {
    return (
      <div className="charts-tab">
        <div className="empty-state">
          <div className="empty-state-icon">
            <Icon name="insights" className="icon-xl" />
          </div>
          <h2 className="empty-state-title">{t('stats.charts.noData')}</h2>
          <p className="empty-state-text">{t('stats.charts.noDataText')}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="charts-tab">
      <div className="charts-grid">
        {/* Sessions Over Time */}
        <div className="chart-card chart-card-wide">
          <h3 className="chart-title">
            <Icon name="bar_chart" className="icon-md" /> {t('stats.charts.sessionsOverTime')} - {t('stats.charts.last7days')}
          </h3>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={last7DaysData}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
              <XAxis dataKey="date" stroke="var(--text-secondary)" />
              <YAxis stroke="var(--text-secondary)" />
              <Tooltip 
                contentStyle={{ 
                  backgroundColor: 'var(--bg-card)', 
                  border: '1px solid var(--border-color)',
                  borderRadius: '8px'
                }}
              />
              <Legend />
              <Bar dataKey="completed" fill="#2ecc71" name={t('stats.completed')} />
              <Bar dataKey="interrupted" fill="#e74c3c" name={t('stats.interrupted')} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Focus Time by Day */}
        <div className="chart-card chart-card-wide">
          <h3 className="chart-title">
            <Icon name="schedule" className="icon-md" /> {t('stats.charts.focusTimeByDay')} - {t('stats.charts.last7days')}
          </h3>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={focusTimeData}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
              <XAxis dataKey="date" stroke="var(--text-secondary)" />
              <YAxis stroke="var(--text-secondary)" label={{ value: t('stats.minutes'), angle: -90, position: 'insideLeft' }} />
              <Tooltip 
                contentStyle={{ 
                  backgroundColor: 'var(--bg-card)', 
                  border: '1px solid var(--border-color)',
                  borderRadius: '8px'
                }}
              />
              <Legend />
              <Line 
                type="monotone" 
                dataKey="minutes" 
                stroke="#e74c3c" 
                strokeWidth={3}
                name={t('stats.focusTime')}
                dot={{ fill: '#e74c3c', r: 5 }}
                activeDot={{ r: 7 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* Sessions by Type */}
        <div className="chart-card">
          <h3 className="chart-title">
            <Icon name="pie_chart" className="icon-md" /> {t('stats.charts.sessionsByType')}
          </h3>
          <ResponsiveContainer width="100%" height={300}>
            <PieChart>
              <Pie
                data={sessionsByType}
                cx="50%"
                cy="50%"
                labelLine={false}
                label={(entry: any) => `${entry.name}: ${(entry.percent * 100).toFixed(0)}%`}
                outerRadius={100}
                fill="#8884d8"
                dataKey="value"
              >
                {sessionsByType.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip 
                contentStyle={{ 
                  backgroundColor: 'var(--bg-card)', 
                  border: '1px solid var(--border-color)',
                  borderRadius: '8px'
                }}
              />
            </PieChart>
          </ResponsiveContainer>
        </div>

        {/* Completion Rate */}
        <div className="chart-card">
          <h3 className="chart-title">
            <Icon name="check_circle" className="icon-md" /> {t('stats.charts.completionRate')} - {t('stats.charts.last30days')}
          </h3>
          <div className="completion-rate-display">
            <div className="completion-circle">
              <svg viewBox="0 0 200 200">
                <circle
                  cx="100"
                  cy="100"
                  r="80"
                  fill="none"
                  stroke="var(--border-color)"
                  strokeWidth="20"
                />
                <circle
                  cx="100"
                  cy="100"
                  r="80"
                  fill="none"
                  stroke="#2ecc71"
                  strokeWidth="20"
                  strokeDasharray={`${(completionRate / 100) * 502.4} 502.4`}
                  strokeLinecap="round"
                  transform="rotate(-90 100 100)"
                />
              </svg>
              <div className="completion-value">{completionRate}%</div>
            </div>
            <p className="completion-description">
              {completionRate >= 80 ? (
                <><Icon name="celebration" className="icon-sm" /> {t('stats.charts.excellent')}</>
              ) : completionRate >= 60 ? (
                <><Icon name="thumb_up" className="icon-sm" /> {t('stats.charts.goodJob')}</>
              ) : (
                <><Icon name="fitness_center" className="icon-sm" /> {t('stats.charts.keepGoing')}</>
              )}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function TagsTab({ _sessions, language, _availableTags }: { _sessions: SessionRecord[]; language: Language; _availableTags: SessionTag[] }) {
  const [filterDate, setFilterDate] = useState<FilterDate>('all');
  const [customStartDate, setCustomStartDate] = useState<string>('');
  const [customEndDate, setCustomEndDate] = useState<string>('');

  // Calculate tag statistics
  const getTagStats = () => {
    const filtered = filterByDate(_sessions, filterDate, new Date(), customStartDate, customEndDate);

    // Build tag statistics
    const tagStats = new Map<string, { tag: SessionTag; sessionCount: number; totalTime: number; completedSessions: number }>();

    _availableTags.forEach(tag => {
      tagStats.set(tag.id, {
        tag,
        sessionCount: 0,
        totalTime: 0,
        completedSessions: 0
      });
    });

    filtered.forEach(session => {
      if (session.tags && session.tags.length > 0) {
        session.tags.forEach(tagId => {
          const stat = tagStats.get(tagId);
          if (stat) {
            stat.sessionCount += 1;
            stat.totalTime += session.duration || 0;
            if (session.completed && session.type === 'work') {
              stat.completedSessions += 1;
            }
          }
        });
      }
    });

    return Array.from(tagStats.values()).filter(s => s.sessionCount > 0);
  };

  const tagStats = getTagStats();

  const formatTime = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    if (hours > 0) {
      return `${hours}h ${mins}m`;
    }
    return `${mins}m`;
  };

  const getCompletionRate = (stat: { completedSessions: number; sessionCount: number }) => {
    return stat.sessionCount > 0 ? Math.round((stat.completedSessions / stat.sessionCount) * 100) : 0;
  };

  const t = (key: string) => getTranslation(key, language);

  return (
    <div className="tags-tab">
      {/* Filter */}
      <div className="filters-container">
        <DateFilterControls
          language={language}
          filter={filterDate}
          onFilterChange={setFilterDate}
          start={customStartDate}
          onStartChange={setCustomStartDate}
          end={customEndDate}
          onEndChange={setCustomEndDate}
        />
      </div>

      {/* Tag Statistics */}
      {tagStats.length === 0 ? (
        <div className="empty-state" style={{ marginTop: '40px' }}>
          <div className="empty-state-icon">
            <Icon name="label" className="icon-xl" />
          </div>
          <h3 className="empty-state-title">{t('stats.tags.emptyTitle')}</h3>
          <p className="empty-state-text">{t('stats.tags.emptyText')}</p>
        </div>
      ) : (
        <div className="tags-stats-container">
          {tagStats
            .sort((a, b) => b.totalTime - a.totalTime)
            .map(stat => (
              <div key={stat.tag.id} className="tag-stat-card">
                <div className="tag-stat-header">
                  <div className="tag-stat-title">
                    <span
                      className="tag-color-indicator"
                      style={{ backgroundColor: stat.tag.color }}
                    />
                    <h3>{stat.tag.name}</h3>
                  </div>
                </div>

                <div className="tag-stat-metrics">
                  <div className="metric">
                    <span className="metric-label">{t('stats.tags.sessions')}</span>
                    <span className="metric-value">{stat.sessionCount}</span>
                  </div>

                  <div className="metric">
                    <span className="metric-label">{t('stats.tags.totalTime')}</span>
                    <span className="metric-value">{formatTime(stat.totalTime)}</span>
                  </div>

                  <div className="metric">
                    <span className="metric-label">{t('stats.tags.average')}</span>
                    <span className="metric-value">{formatTime(Math.floor(stat.totalTime / stat.sessionCount))}</span>
                  </div>

                  <div className="metric">
                    <span className="metric-label">{t('stats.tags.completionRate')}</span>
                    <span className="metric-value">{getCompletionRate(stat)}%</span>
                  </div>
                </div>

                {/* Progress bar */}
                <div className="tag-progress-container">
                  <div
                    className="tag-progress-bar"
                    style={{
                      backgroundColor: stat.tag.color,
                      width: `${getCompletionRate(stat)}%`
                    }}
                  />
                </div>
              </div>
            ))}
        </div>
      )}
    </div>
  );
}

export default StatsPage;
