import { useEffect, useState } from 'react';
import type { StartParams } from '../engine/index.ts';
import { engine, useEngineView } from '../engine-adapter.ts';
import { useTheme } from '../hooks/useTheme.ts';
import { Lobby } from './Lobby.tsx';
import { GameScreen } from './GameScreen.tsx';
import { GameOver } from './GameOver.tsx';
import { Tutorial } from './Tutorial.tsx';

type Screen = 'lobby' | 'game' | 'game-over';

export function App() {
  const view = useEngineView();
  const { theme, toggle } = useTheme();
  const [screen, setScreen] = useState<Screen>('lobby');
  const [tutorialOpen, setTutorialOpen] = useState(false);

  // The engine decides when a run ends; the UI only decides when one begins.
  // Watching the prompt rather than setting the screen from inside a click
  // handler means every path to death — purge, endgame, whatever Phase 2 adds —
  // lands here without a matching change up in the handlers.
  useEffect(() => {
    if (view.prompt.type === 'game-over') setScreen('game-over');
  }, [view.prompt.type]);

  const handleStart = (params: StartParams) => {
    engine.startGame(params);
    setScreen('game');
  };

  return (
    <>
      {screen === 'lobby' && (
        <Lobby
          theme={theme}
          onToggleTheme={toggle}
          onShowTutorial={() => setTutorialOpen(true)}
          onStart={handleStart}
        />
      )}

      {screen === 'game' && <GameScreen view={view} theme={theme} onToggleTheme={toggle} />}

      {screen === 'game-over' && view.prompt.type === 'game-over' && (
        <GameOver
          title={view.prompt.title}
          body={view.prompt.body}
          stats={view.prompt.stats}
          onRestart={() => setScreen('lobby')}
        />
      )}

      <Tutorial open={tutorialOpen} onOpenChange={setTutorialOpen} />
    </>
  );
}
