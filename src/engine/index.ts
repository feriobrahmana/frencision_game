// The engine's public surface. Everything outside this folder — the React UI,
// the tests, the balancing harness — imports from here and nothing deeper, so
// the boundary is visible in the import list rather than in a convention.
//
// The rule this folder exists to enforce: no framework, no DOM. Nothing in
// src/engine/* may import React or touch `document`/`window`. The UI observes
// the simulation; the simulation never learns whether its input came from a
// button, a test script, or a headless sweep of 2,000 worlds.
//
// Imports name the real file ('./graph.ts', not './graph.js') because Node
// strips types without rewriting specifiers — that is what lets the tests read
// engine source directly with no build step.

export { createGameEngine } from './engine.ts';
export type {
  GameEngine,
  EngineOptions,
  EngineUpdate,
  EngineView,
  StartParams,
  Snapshot,
  Prompt,
  PickOption,
  PurgedNode,
} from './engine.ts';

export { YOU_ID, createState, resetState } from './state.ts';
export type { Caste, Params, State, PendingPick, ShockRecord } from './state.ts';

// Graph primitives: the UI reads neighbours to render, and tests build fixture
// worlds by hand. Both are legitimate uses of a rule-agnostic data structure.
export {
  createGraph,
  clearGraph,
  addNode,
  addEdge,
  hasEdge,
  removeNode,
  neighbors,
  edgeEntries,
} from './graph.ts';
export type { Graph, GraphNode, NodeInit } from './graph.ts';

export { createRng, rngFrom, seedLabel, randomSeed } from './rng.ts';
export type { Rng, Seed } from './rng.ts';

export { JOBS, NARRATIVE, PURGE_RULE_LABELS, formatCasteName } from './narrative.ts';
export type { PurgePhaseId } from './narrative.ts';

export { clamp } from './helpers.ts';
