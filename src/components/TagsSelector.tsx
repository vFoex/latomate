import React from 'react';
import { SessionTag } from '../types/settings';
import { getTranslation } from '../utils/i18n';
import Icon from './Icon';

interface TagsSelectorProps {
  availableTags: SessionTag[];
  selectedTags: string[];
  onToggleTag: (tagId: string) => void;
  language: 'en' | 'fr';
  disabled?: boolean;
}

/**
 * Tags for the next session, as toggle chips. They sit in the page flow rather than
 * in a floating list, so the popup window never cuts them off; past about three rows
 * they scroll inside the popup.
 */
export const TagsSelector: React.FC<TagsSelectorProps> = ({
  availableTags,
  selectedTags,
  onToggleTag,
  language,
  disabled = false,
}) => {
  if (availableTags.length === 0) {
    return null;
  }

  return (
    <div className="tags-section">
      <p className="tags-label" id="tags-label">
        {getTranslation('tags.selectTags', language)}
      </p>
      <div className="tag-chips" role="group" aria-labelledby="tags-label">
        {availableTags.map((tag) => {
          const selected = selectedTags.includes(tag.id);
          return (
            <button
              key={tag.id}
              type="button"
              className="tag-chip"
              aria-pressed={selected}
              disabled={disabled}
              title={tag.name}
              onClick={() => onToggleTag(tag.id)}
              style={{ '--tag-color': tag.color } as React.CSSProperties}
            >
              <span className="tag-chip-dot" aria-hidden="true" />
              <span className="tag-chip-name">{tag.name}</span>
              {selected && <Icon name="check" className="tag-chip-check" />}
            </button>
          );
        })}
      </div>
    </div>
  );
};
