import { useCallback, useEffect, useRef, useState } from 'react';
import { getTranslation, getStoredLanguage, type Language } from '../utils/i18n';
import { getStoredTheme, applyTheme, watchSystemTheme } from '../utils/theme';
import { getActiveTimerDurations, type TimerDurations } from '../utils/timerModes';
import { getUserTags } from '../utils/tags';
import { normalizeTimerState, phaseDurationMs } from '../background/timerEngine';
import { sendCommand, type Command, type CommandResponse } from '../shared/messages';
import { answerReviewPrompt, checkReviewPrompt, shareUrl, type ReviewAnswer } from '../utils/reviewPrompt';
import type { SessionTag } from '../types/settings';
import type { SessionType, TimerStateV2 } from '../types';
import { TagsSelector } from '../components/TagsSelector';
import Countdown, { formatClock } from './Countdown';
import '../styles/icons.css';
import '../popup/styles.css';
import '../styles/tags.css';
import Icon from '../components/Icon';

const SESSION_COLORS: Record<SessionType, string> = {
  work: '#e74c3c', // Tomato red
  shortBreak: '#3498db', // Blue
  longBreak: '#2ecc71', // Green
};

/** The popup is a view: the service worker owns the timer, the popup sends it commands. */
function App() {
  const [timer, setTimer] = useState<TimerStateV2 | null>(null);
  const [durations, setDurations] = useState<TimerDurations | null>(null);
  const [language, setLanguage] = useState<Language>('en');
  const [menuOpen, setMenuOpen] = useState(false);
  const [availableTags, setAvailableTags] = useState<SessionTag[]>([]);
  const [error, setError] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);
  const [reviewCount, setReviewCount] = useState<number | null>(null);
  const reviewChecked = useRef(false);

  const t = (key: string) => getTranslation(key, language);

  // Keep only the newest state: replies and storage events can arrive in any order.
  const showState = useCallback((next: TimerStateV2) => {
    setTimer((prev) => (prev && prev.rev > next.rev ? prev : next));
  }, []);

  const applyResponse = useCallback(
    (response: CommandResponse) => {
      if (response.ok) {
        setError(false);
        if (response.state) showState(response.state);
      } else {
        console.warn('LaTomate: command failed:', response.error);
        setError(true);
      }
    },
    [showState],
  );

  const run = useCallback((command: Command) => sendCommand(command).then(applyResponse), [applyResponse]);

  // Keep <html lang> in step with the UI language (screen readers, hyphenation)
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  useEffect(() => {
    getStoredLanguage().then(setLanguage);
    getStoredTheme().then(applyTheme);
    getUserTags().then(setAvailableTags);
    getActiveTimerDurations().then(setDurations);
    const unwatch = watchSystemTheme(async () => applyTheme(await getStoredTheme()));

    // Show the stored timer at once, then ask the worker, which also completes a
    // session that ended while nothing was running.
    chrome.storage.local.get('timerState').then(({ timerState }) => {
      const stored = normalizeTimerState(timerState);
      if (stored) showState(stored);
    });
    run({ type: 'timer/getState' });

    const handleStorageChange = (changes: { [key: string]: chrome.storage.StorageChange }, area: string) => {
      if (area !== 'local') return;
      if (changes.timerState) {
        const next = normalizeTimerState(changes.timerState.newValue);
        if (next) showState(next);
      }
      if (changes.timerMode || changes.customDurations) getActiveTimerDurations().then(setDurations);
      if (changes.userTags) getUserTags().then(setAvailableTags);
      if (changes.theme) applyTheme(changes.theme.newValue);
      if (changes.language) setLanguage(changes.language.newValue);
    };
    chrome.storage.onChanged.addListener(handleStorageChange);

    return () => {
      chrome.storage.onChanged.removeListener(handleStorageChange);
      unwatch();
    };
  }, [run, showState]);

  // Review prompt: only in the idle popup right after a completed work session
  // (the next phase is then a break), checked once per popup opening.
  useEffect(() => {
    if (!timer || reviewChecked.current) return;
    reviewChecked.current = true;
    if (timer.status === 'idle' && timer.phase !== 'work') {
      checkReviewPrompt().then(setReviewCount).catch(() => undefined);
    }
  }, [timer]);

  const status = timer?.status ?? 'idle';
  const phase = timer?.phase ?? 'work';
  const completedPomodoros = timer?.completedPomodoros ?? 0;
  const selectedTags = timer?.tags ?? [];
  const sessionColor = SESSION_COLORS[phase];

  const handleStart = () => run({ type: 'timer/start', tags: selectedTags });
  const handlePause = () => run({ type: 'timer/pause' });
  const handleResume = () => run({ type: 'timer/resume' });

  // The second button always says what it does: Reset goes back to the start of
  // the current session (work or break); when idle, Skip break goes from a break to
  // Work, and New cycle sets the completed count back to 0.
  const secondary: { label: string; command: Command | null } =
    status !== 'idle'
      ? { label: 'button.reset', command: { type: 'timer/reset' } }
      : phase !== 'work'
        ? { label: 'button.skipBreak', command: { type: 'timer/skip' } }
        : completedPomodoros > 0
          ? { label: 'button.newCycle', command: { type: 'timer/resetAll' } }
          : { label: 'button.reset', command: null };
  const handleSecondary = () => {
    if (secondary.command) run(secondary.command);
  };

  const toggleTag = (tagId: string) => {
    if (!timer) return;
    const tags = selectedTags.includes(tagId) ? selectedTags.filter((id) => id !== tagId) : [...selectedTags, tagId];
    setTimer({ ...timer, tags }); // show it at once; the worker's state follows
    run({ type: 'timer/setTags', tags });
  };

  const handleCountdownZero = useCallback(() => {
    run({ type: 'timer/getState' });
  }, [run]);

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl(language));
      setShareCopied(true);
      window.setTimeout(() => {
        setShareCopied(false);
        setMenuOpen(false);
      }, 1500);
    } catch (copyError) {
      console.warn('LaTomate: could not copy the link', copyError);
    }
  };

  const handleReviewAnswer = (answer: ReviewAnswer) => {
    setReviewCount(null);
    answerReviewPrompt(answer).catch(() => undefined);
  };

  const sessionLabel = () => {
    switch (phase) {
      case 'work':
        return t('session.work');
      case 'shortBreak':
        return t('session.shortBreak');
      case 'longBreak':
        return t('session.longBreak');
    }
  };

  const renderClock = () => {
    const style = { color: sessionColor };
    if (timer?.status === 'running' && timer.endsAt !== null) {
      return <Countdown className="timer-display" style={style} endsAt={timer.endsAt} onZero={handleCountdownZero} />;
    }
    let text = '--:--';
    if (timer?.status === 'paused' && timer.remainingMs !== null) text = formatClock(timer.remainingMs);
    else if (timer && durations) text = formatClock(phaseDurationMs(phase, durations));
    return (
      <div className="timer-display" style={style}>
        {text}
      </div>
    );
  };

  return (
    <div className="app" style={{ borderTopColor: sessionColor }}>
      <header className="header">
        <div className="header-top">
          <h1 className="title">
            <img src="/icons/icon32.png" alt="LaTomate" className="title-icon" />
            {t('app.title')}
          </h1>
          <div className="menu-container">
            <button className="menu-btn" onClick={() => setMenuOpen(!menuOpen)} title="Menu" aria-label="Menu">
              <Icon name="menu" />
            </button>
            {menuOpen && (
              <>
                <div className="menu-backdrop" onClick={() => setMenuOpen(false)} />
                <div className="menu-dropdown">
                  <button
                    className="menu-item"
                    onClick={() => {
                      chrome.tabs.create({ url: chrome.runtime.getURL('stats.html') });
                      setMenuOpen(false);
                    }}
                  >
                    <Icon name="bar_chart" className="menu-icon" />
                    <span className="menu-label">{t('menu.statistics')}</span>
                  </button>
                  <button
                    className="menu-item"
                    onClick={() => {
                      chrome.runtime.openOptionsPage();
                      setMenuOpen(false);
                    }}
                  >
                    <Icon name="settings" className="menu-icon" />
                    <span className="menu-label">{t('menu.settings')}</span>
                  </button>
                  <button className="menu-item" onClick={handleShare}>
                    <Icon name="share" className="menu-icon" />
                    <span className="menu-label">{shareCopied ? t('menu.shareCopied') : t('menu.share')}</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
        <p className="session-type">{sessionLabel()}</p>
      </header>

      <main className="main">
        {renderClock()}

        <div className="pomodoro-count">
          <span className="count-label">{t('stats.completedPomodoros')}:</span>
          <span className="count-value">{completedPomodoros}</span>
        </div>

        <div className="controls">
          {status === 'running' ? (
            <button className="btn btn-pause" onClick={handlePause}>
              {t('button.pause')}
            </button>
          ) : (
            <button
              className="btn btn-start"
              onClick={status === 'paused' ? handleResume : handleStart}
              disabled={!timer}
              style={{ backgroundColor: sessionColor }}
            >
              {status === 'paused' ? t('button.resume') : t('button.start')}
            </button>
          )}
          <button className="btn btn-reset" onClick={handleSecondary} disabled={!timer || !secondary.command}>
            {t(secondary.label)}
          </button>
        </div>

        {error && (
          <p className="popup-error" role="alert">
            {t('popup.error')}
          </p>
        )}

        <div className="progress-dots">
          {[...Array(4)].map((_, i) => (
            <div
              key={i}
              className={`dot ${i < completedPomodoros % 4 ? 'completed' : ''}`}
              style={{ backgroundColor: i < completedPomodoros % 4 ? sessionColor : undefined }}
            />
          ))}
        </div>

        {reviewCount !== null && status === 'idle' && (
          <div className="review-prompt" role="dialog" aria-label={t('review.leave')}>
            <p className="review-text">{t('review.message').replace('{count}', reviewCount.toLocaleString(language))}</p>
            <div className="review-actions">
              <button className="review-btn review-btn-primary" onClick={() => handleReviewAnswer('review')}>
                {t('review.leave')}
              </button>
              <button className="review-btn" onClick={() => handleReviewAnswer('later')}>
                {t('review.later')}
              </button>
              <button className="review-btn review-btn-quiet" onClick={() => handleReviewAnswer('never')}>
                {t('review.never')}
              </button>
            </div>
          </div>
        )}

        {/* Tags: only while idle */}
        {status === 'idle' && (
          <TagsSelector
            availableTags={availableTags}
            selectedTags={selectedTags}
            onToggleTag={toggleTag}
            language={language}
            disabled={!timer}
          />
        )}
      </main>

      <footer className="footer">
        <p className="tagline">
          {t('app.madeBy')}{' '}
          <a href="https://github.com/vFoex" target="_blank" rel="noopener noreferrer">
            vFoex
          </a>
        </p>
      </footer>
    </div>
  );
}

export default App;
