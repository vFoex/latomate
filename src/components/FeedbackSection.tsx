import { useState } from 'react';
import { Language, getTranslation } from '../utils/i18n';
import Icon from './Icon';

interface FeedbackSectionProps {
  language: Language;
}

const CHROME_STORE_URL = 'https://chromewebstore.google.com/detail/latomate/cjfogkmednfbmgdgnpikdajnkmbpdegl/reviews';
const FEEDBACK_FORM_URL = 'https://forms.gle/zdiiA6m4pvs5zuxG9';
const GITHUB_ISSUES_URL = 'https://github.com/vFoex/latomate/issues';

export default function FeedbackSection({ language }: FeedbackSectionProps) {
  const [expanded, setExpanded] = useState(false);

  const handleRateClick = () => {
    chrome.tabs.create({ url: CHROME_STORE_URL });
  };

  const handleFeedbackClick = () => {
    chrome.tabs.create({ url: FEEDBACK_FORM_URL });
  };

  const handleGitHubClick = () => {
    chrome.tabs.create({ url: GITHUB_ISSUES_URL });
  };

  return (
    <div className="feedback-section">
      <div className="feedback-header" onClick={() => setExpanded(!expanded)}>
        <div className="feedback-title">
          <Icon name="forum" className="icon-md" />
          <h3>{getTranslation('feedback.title', language)}</h3>
        </div>
        <Icon name={expanded ? 'expand_less' : 'expand_more'} className="icon-sm" />
      </div>

      {expanded && (
        <div className="feedback-content">
          <p className="feedback-description">
            {getTranslation('feedback.description', language)}
          </p>

          <div className="feedback-actions">
            <button className="feedback-button primary" onClick={handleRateClick}>
              <Icon name="star" className="icon-sm" />
              {getTranslation('feedback.rate', language)}
            </button>

            <button className="feedback-button" onClick={handleFeedbackClick}>
              <Icon name="lightbulb" className="icon-sm" />
              {getTranslation('feedback.suggest', language)}
            </button>

            <button className="feedback-button" onClick={handleGitHubClick}>
              <Icon name="bug_report" className="icon-sm" />
              {getTranslation('feedback.bug', language)}
            </button>
          </div>

          <div className="feedback-stats">
            <p className="feedback-note">
              {getTranslation('feedback.note', language)}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
