import { useSyncExternalStore } from 'react';
import { createGameEngine, type EngineView, type GameEngine } from './engine/index.ts';

/**
 * The seam between the simulation and React. It lives outside `src/engine/`
 * deliberately: this file is allowed to import React, and nothing inside
 * `src/engine/` is.
 *
 * There is no second store. The roadmap turns down Redux/Zustand for the same
 * reason a cache needs invalidating — a copy of the run's state would have to
 * be kept in step with the run itself, and every bug in that direction is
 * silent. The engine is the store; React only reads it.
 */
export const engine: GameEngine = createGameEngine();

/**
 * `subscribe`/`getView` are passed unbound on purpose — both are closures over
 * the engine instance and use no `this`, and both are stable for the lifetime
 * of the module, which is what useSyncExternalStore requires to avoid
 * resubscribing on every render.
 */
export function useEngineView(): EngineView {
  return useSyncExternalStore(engine.subscribe, engine.getView);
}
