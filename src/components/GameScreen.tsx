import { useMemo, useState } from 'react';
import type { EngineView } from '../engine/index.ts';
import { engine } from '../engine-adapter.ts';
import type { Theme } from '../hooks/useTheme.ts';
import { ThemeToggle } from './ThemeToggle.tsx';
import { HudStats } from './HudStats.tsx';
import { NetworkCanvas } from './NetworkCanvas.tsx';
import { CensusTable } from './CensusTable.tsx';
import { StoryLog } from './StoryLog.tsx';
import { ChoicePanel } from './ChoicePanel.tsx';
import { AnalyticsPanel } from './AnalyticsPanel.tsx';

interface GameScreenProps {
  view: EngineView;
  theme: Theme;
  onToggleTheme: () => void;
}

export function GameScreen({ view, theme, onToggleTheme }: GameScreenProps) {
  // The one piece of genuinely shared UI state: three views highlight from it —
  // the canvas, the census table, and the choice buttons. It is not engine
  // state, so it does not belong in the engine.
  const [hoveredId, setHoveredId] = useState<number | null>(null);

  const { prompt, snapshot } = view;

  const pickableIds = useMemo(
    () => new Set(prompt.type === 'pick' ? prompt.options.map((option) => option.id) : []),
    [prompt],
  );

  const progressPercent =
    snapshot.maxPurges > 0 ? Math.min(100, (snapshot.purgeCount / snapshot.maxPurges) * 100) : 0;

  return (
    <main className="view-game">
      <header className="game-hud">
        <div className="hud-left">
          <div className="hud-brand">Long Friendship</div>
          <ThemeToggle theme={theme} onToggle={onToggleTheme} />
        </div>
        <HudStats snapshot={snapshot} />
      </header>

      <div className="game-workspace">
        <section className="viz-column">
          <div className="viz-container">
            <NetworkCanvas
              version={view.version}
              purgedNodes={view.purgedNodes}
              hoveredId={hoveredId}
              onHover={setHoveredId}
              pickableIds={pickableIds}
              onPick={(id) => engine.befriend(id)}
            />
            <div className="viz-overlay">
              <div
                className="viz-status"
                style={{ color: snapshot.gameOver ? 'var(--danger)' : 'var(--success)' }}
              >
                {snapshot.gameOver
                  ? 'ELIMINATED FROM THE RECORD'
                  : `Coalition Active · ${snapshot.friends} allies`}
              </div>
              {!snapshot.gameOver && snapshot.maxPurges > 0 && (
                <div className="progress-container">
                  <div className="progress-label">
                    Purge Progress{' '}
                    <span>
                      {snapshot.purgeCount}/{snapshot.maxPurges}
                    </span>
                  </div>
                  <div className="progress-track">
                    <div className="progress-fill" style={{ width: `${progressPercent}%` }} />
                  </div>
                </div>
              )}
            </div>
          </div>

          <CensusTable
            state={engine.getRawState()}
            version={view.version}
            hoveredId={hoveredId}
            onHover={setHoveredId}
          />
        </section>

        <aside className="narrative-panel">
          <StoryLog events={view.events} />
          <ChoicePanel
            prompt={prompt}
            onHover={setHoveredId}
            onContinue={() => engine.continueGame()}
            onBefriend={(id) => engine.befriend(id)}
            onSkip={() => engine.skipPick()}
          />
          <AnalyticsPanel version={view.version} day={snapshot.day} />
        </aside>
      </div>
    </main>
  );
}
