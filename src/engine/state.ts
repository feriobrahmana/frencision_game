import { createGraph } from './graph.ts';
import { createRng, randomSeed } from './rng.ts';
import type { Graph, GraphNode } from './graph.ts';
import type { Rng } from './rng.ts';

export const YOU_ID = 0;

/**
 * The three castes the rules know about. Anything the engine *decides* with is
 * typed as this, so a typo like 'The Stabel' is a compile error rather than a
 * silently missing rule lookup. `GraphNode.category` stays a bare string: the
 * graph is rule-agnostic, and the engine's fallbacks for unknown categories are
 * real code paths that tests exercise.
 */
export type Caste = 'The Privileged' | 'The Stable' | 'The Poor';

/** The lobby's tuning knobs. Seed is deliberately not one of them. */
export interface Params {
  zMax: number;
  edgesPerNode: number;
  pickPeriod: number;
  shockPeriod: number;
  purgePeriod: number;
  budgetMax: number;
}

/** An offer awaiting the player's answer; the day cannot advance until resolved. */
export interface PendingPick {
  reason: string;
  options: GraphNode[];
  message: string;
}

/** The most recent shock, kept for the renderer to highlight. */
export interface ShockRecord {
  src: number;
  affected: Set<number>;
  kind: 'pos' | 'neg';
  delta: number;
  hops: number;
  caste: string;
}

export interface State {
  graph: Graph;
  seed: string;
  rng: Rng;
  youId: number;
  friends: Set<number>;
  t: number;
  params: Params;
  youCaste: Caste;
  budget: number;
  gameOver: boolean;
  gameOverReason: string | null;
  gameOverText: string | null;
  purgeCount: number;
  everFriendIds: Set<number>;
  /** Keyed by category, not `Caste` — unknown categories land in an 'Other' bucket. */
  friendCasteCounts: Map<string, number>;
  pendingPick: PendingPick | null;
  waitingFor: 'start' | 'continue' | null;
  lastShock: ShockRecord | null;
}

// Seeds arrive already normalised — `createGameEngine` and `reset` both run
// their input through `seedLabel` first, so a run is always replayable by the
// string stored here.
export function createState(seed: string = randomSeed()): State {
  return {
    graph: createGraph(),
    seed,
    rng: createRng(seed),
    youId: YOU_ID,
    friends: new Set(),
    t: 0,
    params: {
      zMax: 5,
      edgesPerNode: 2,
      pickPeriod: 7,
      shockPeriod: 3,
      purgePeriod: 10,
      budgetMax: 10,
    },
    youCaste: 'The Stable',
    budget: 10,
    gameOver: false,
    gameOverReason: null,
    gameOverText: null,
    purgeCount: 0,
    everFriendIds: new Set(),
    friendCasteCounts: new Map(),
    pendingPick: null,
    waitingFor: 'start',
    lastShock: null,
  };
}

/**
 * Returns `state` to the shape `createState` produces, in place. Every field
 * declared on `State` is written here — a new field that is added to the
 * interface but not to this function survives a restart into the next run, and
 * that is the kind of bug a golden digest cannot see.
 *
 * `state.params` is deliberately *not* reset: it holds the lobby's settings for
 * the run about to start, so callers assign it before calling — `budget` is
 * read off `params.budgetMax` here.
 */
export function resetState(state: State, seed: string = randomSeed()): void {
  state.graph = createGraph();
  state.seed = seed;
  state.rng = createRng(seed);
  state.friends.clear();
  state.t = 0;
  state.budget = state.params.budgetMax;
  state.youCaste = 'The Stable';
  state.gameOver = false;
  state.gameOverReason = null;
  state.gameOverText = null;
  state.purgeCount = 0;
  state.everFriendIds = new Set();
  state.friendCasteCounts = new Map();
  state.pendingPick = null;
  state.waitingFor = 'start';
  state.lastShock = null;
}
