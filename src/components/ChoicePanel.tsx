import type { Prompt } from '../engine/index.ts';
import { Button } from './ui/button.tsx';

interface ChoicePanelProps {
  prompt: Prompt;
  onHover: (id: number | null) => void;
  onContinue: () => void;
  onBefriend: (id: number) => void;
  onSkip: () => void;
}

/**
 * Labels arrive as "Name · details" — a single string the engine composes.
 * Split for layout only; the engine stays the author of the words.
 */
function ChoiceLabel({ label }: { label: string }) {
  const [main, details] = label.split(' · ', 2);
  return (
    <>
      <span>{main}</span>
      {details && <small>{details}</small>}
    </>
  );
}

export function ChoicePanel({
  prompt,
  onHover,
  onContinue,
  onBefriend,
  onSkip,
}: ChoicePanelProps) {
  // 'start' and 'game-over' are handled by the surrounding screens, not here.
  if (prompt.type !== 'continue' && prompt.type !== 'pick') {
    return <div className="controls-container" />;
  }

  return (
    <div className="controls-container">
      <div className="choice-grid">
        {prompt.type === 'continue' && (
          <Button unstyled type="button" className="choice-btn primary" onClick={onContinue}>
            <ChoiceLabel label="Next Day →" />
          </Button>
        )}

        {prompt.type === 'pick' && prompt.options.length === 0 && (
          <div className="log-entry shock">
            No one within reach. Expand your network or wait for the arena to shift.
          </div>
        )}

        {prompt.type === 'pick' &&
          prompt.options.map((option) => (
            <Button
              unstyled
              key={option.id}
              type="button"
              className="choice-btn primary"
              onClick={() => onBefriend(option.id)}
              onMouseEnter={() => onHover(option.id)}
              onMouseLeave={() => onHover(null)}
            >
              <ChoiceLabel label={option.label} />
            </Button>
          ))}

        {prompt.type === 'pick' && prompt.canSkip && (
          <Button unstyled type="button" className="choice-btn" onClick={onSkip}>
            <ChoiceLabel label="Skip Invitation" />
          </Button>
        )}
      </div>
      <div className="control-notice">{prompt.type === 'pick' ? prompt.message : ''}</div>
    </div>
  );
}
