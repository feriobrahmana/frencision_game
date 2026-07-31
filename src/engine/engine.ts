import { clamp } from './helpers.ts';
import { createState, resetState, YOU_ID } from './state.ts';
import { addNode, addEdge, removeNode, neighbors, hasEdge, clearGraph } from './graph.ts';
import { randomSeed, seedLabel } from './rng.ts';
import { JOBS, NARRATIVE, formatCasteName } from './narrative.ts';
import type { Caste, Params, State } from './state.ts';
import type { Graph, GraphNode } from './graph.ts';
import type { Rng, Seed } from './rng.ts';
import type { PurgePhaseId } from './narrative.ts';

/** Narrows a category read off a node into a caste the rules have entries for. */
function isCaste(value: string | null): value is Caste {
  return value === 'The Privileged' || value === 'The Stable' || value === 'The Poor';
}

const CASTE_LIST: readonly Caste[] = ['The Privileged', 'The Stable', 'The Poor'];

const CASTE_PRIORITY: Record<Caste, number> = {
  'The Poor': 0,
  'The Stable': 1,
  'The Privileged': 2,
};

/** How eagerly a caste reaches out, and who it reaches for. */
interface CasteRule {
  makeProb: number;
  weights: Partial<Record<Caste, number>>;
}

const CASTE_RULES: Record<Caste, CasteRule> = {
  'The Privileged': {
    makeProb: 0.7,
    weights: {
      'The Privileged': 0.65,
      'The Stable': 0.25,
      'The Poor': 0.1,
    },
  },
  'The Stable': {
    makeProb: 0.5,
    weights: {
      'The Stable': 0.7,
      'The Poor': 0.3,
    },
  },
  'The Poor': {
    makeProb: 0.4,
    weights: {
      'The Poor': 1,
    },
  },
};

interface ShockOutcome {
  prob: number;
  delta: number;
  hops: number;
}

interface CasteShockRule {
  positive: ShockOutcome;
  negative: ShockOutcome;
}

const CASTE_SHOCK_RULES: Record<Caste | 'default', CasteShockRule> = {
  'The Privileged': {
    positive: { prob: 0.7, delta: 5, hops: 1 },
    negative: { prob: 0.3, delta: -10, hops: 3 },
  },
  'The Stable': {
    positive: { prob: 0.5, delta: 3, hops: 2 },
    negative: { prob: 0.5, delta: -5, hops: 2 },
  },
  'The Poor': {
    positive: { prob: 0.2, delta: 5, hops: 4 },
    negative: { prob: 0.8, delta: -1, hops: 1 },
  },
  default: {
    positive: { prob: 0.5, delta: 2, hops: 1 },
    negative: { prob: 0.5, delta: -2, hops: 2 },
  },
};

const CASTE_PICK_RANGE: Record<Caste | 'default', number> = {
  'The Privileged': 5,
  'The Stable': 3,
  'The Poor': 2,
  default: 3,
};

const PURGE_FINAL_LIMIT = 13;

// --- Public shapes -------------------------------------------------------
// What a caller — the UI, a test, a balancing harness — receives. The engine
// hands out plain data; it never hands out a way to reach back into the rules.

export interface Snapshot {
  day: number;
  seed: string;
  budget: number;
  youScore: number;
  youFriendly: number;
  youCaste: Caste;
  totalNodes: number;
  friends: number;
  gameOver: boolean;
  purgeCount: number;
  maxPurges: number;
  friendBudget: number;
  daysUntilPurge: number;
}

export interface PickOption {
  id: number;
  label: string;
}

/** Discriminated on `type` — every branch carries only its own fields. */
export type Prompt =
  | { type: 'pick'; reason: string; options: PickOption[]; canSkip: boolean; message: string }
  | { type: 'game-over'; title: string; body: string; stats: string }
  | { type: 'continue'; label: string }
  | { type: 'start'; label: string };

/** Position captured before deletion, so the renderer can animate the removal. */
export interface PurgedNode {
  id: number;
  x: number;
  y: number;
  category: string | null;
}

export interface EngineUpdate {
  events: string[];
  prompt: Prompt;
  snapshot: Snapshot;
  purgedNodes?: PurgedNode[];
  /** Set when the call was rejected; the run is otherwise untouched. */
  error?: string;
}

/** Lobby settings, plus the run identity. */
export interface StartParams extends Partial<Params> {
  seed?: Seed;
}

export interface EngineOptions {
  seed?: Seed;
}

/**
 * An immutable read of everything the UI needs, rebuilt once per call that
 * touches the run. Its object identity is stable in between, which is the
 * contract `useSyncExternalStore` checks — a view rebuilt on every read would
 * loop forever.
 */
export interface EngineView {
  /** Bumped once per call, accepted or rejected. */
  version: number;
  /**
   * The whole story so far, not just the lines this call added. Rejected calls
   * report `events: []`, and a consumer rendering that verbatim would blank the
   * feed rather than leave it alone.
   */
  events: string[];
  prompt: Prompt;
  snapshot: Snapshot;
  /** Positions of nodes the last call removed, for the purge animation. */
  purgedNodes: PurgedNode[];
  /** Set when the last call was rejected; the run is otherwise untouched. */
  error?: string;
}

export interface GameEngine {
  startGame(params?: StartParams): EngineUpdate;
  continueGame(): EngineUpdate;
  befriend(id: number): EngineUpdate;
  skipPick(): EngineUpdate;
  getLog(): string[];
  getSeed(): string;
  getSnapshot(): Snapshot;
  getPrompt(): Prompt;
  getRawState(): State;
  getState(): State;
  /**
   * Observation, not integration: the engine learns that someone is watching
   * and nothing else. No framework type appears in this signature, so a test
   * or a headless sweep can subscribe exactly as React does.
   *
   * Returns the unsubscribe function.
   */
  subscribe(listener: () => void): () => void;
  getView(): EngineView;
}

// --- Rules ---------------------------------------------------------------

function randomCategory(rng: Rng): Caste {
  const r = rng.next();
  if (r < 0.05) return 'The Privileged';
  if (r < 0.65) return 'The Stable';
  return 'The Poor';
}

function jobForCaste(rng: Rng, caste: Caste): string {
  const list = JOBS[caste] || JOBS['The Stable'];
  // Every caste's list is non-empty, so pick() always returns one.
  return rng.pick(list)!;
}

// Every ordinary inhabitant is drawn the same way, in a fixed RNG order:
// friendliness, then caste, then job. Keeping the order in one place is what
// makes a run reproducible from its seed.
function spawnPerson(state: State): number {
  const rng = state.rng;
  const friendly = rng.next();
  const category = randomCategory(rng);
  const job = jobForCaste(rng, category);
  return addNode(state.graph, { friendly, score: 0, category, job });
}

function nodesWithinDistance(graph: Graph, startId: number, maxDistance: number): Set<number> {
  const visited = new Set([startId]);
  const reachable = new Set<number>();
  const queue: { id: number; d: number }[] = [{ id: startId, d: 0 }];
  while (queue.length) {
    const { id, d } = queue.shift()!;
    if (d === maxDistance) continue;
    for (const nb of neighbors(graph, id)) {
      if (visited.has(nb)) continue;
      visited.add(nb);
      reachable.add(nb);
      queue.push({ id: nb, d: d + 1 });
    }
  }
  reachable.delete(startId);
  return reachable;
}

function median(values: number[]): number {
  if (!values.length) return 0;
  const sorted = values.slice().sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 0) return (sorted[mid - 1] + sorted[mid]) / 2;
  return sorted[mid];
}

function sampleArray<T>(rng: Rng, arr: readonly T[], count: number): T[] {
  const pool = arr.slice();
  const take = Math.min(count, pool.length);
  const out: T[] = [];
  for (let i = 0; i < take; i += 1) {
    const idx = rng.int(0, pool.length - 1);
    out.push(pool[idx]);
    pool.splice(idx, 1);
  }
  return out;
}

type PurgePhase =
  | { kind: 'median'; id: PurgePhaseId }
  | { kind: 'topPercent'; percent: number; id: PurgePhaseId };

interface PurgePlan {
  threshold: number;
  toPurge: number[];
  survivors: number[];
}

// `id` is the stable name of the phase; narrative.ts maps it to display wording.
function determinePurgePhase(index: number): PurgePhase {
  if (index <= 5) return { kind: 'median', id: 'median' };
  if (index <= 8) return { kind: 'topPercent', percent: 0.25, id: 'top25' };
  if (index <= PURGE_FINAL_LIMIT) return { kind: 'topPercent', percent: 0.1, id: 'top10' };
  return { kind: 'median', id: 'median' };
}

function computeMedianPlan(nodes: GraphNode[]): PurgePlan {
  if (!nodes.length) return { threshold: 0, toPurge: [], survivors: nodes.map((n) => n.id) };
  const threshold = median(nodes.map((node) => node.score));
  const toPurge = nodes.filter((node) => node.score < threshold).map((node) => node.id);
  const survivors = nodes.filter((node) => node.score >= threshold).map((node) => node.id);
  return { threshold, toPurge, survivors };
}

function computeTopPercentPlan(nodes: GraphNode[], keepFraction: number): PurgePlan {
  if (!nodes.length) return { threshold: 0, toPurge: [], survivors: [] };
  const sortedDesc = nodes.slice().sort((a, b) => b.score - a.score);
  const survivorsCount = Math.max(1, Math.ceil(sortedDesc.length * keepFraction));
  const survivorsSlice = sortedDesc.slice(0, survivorsCount);
  const survivors = new Set(survivorsSlice.map((node) => node.id));
  const cutoffScore = survivorsSlice[survivorsSlice.length - 1]?.score ?? -Infinity;
  const toPurge = nodes.filter((node) => !survivors.has(node.id)).map((node) => node.id);
  return { threshold: cutoffScore, toPurge, survivors: [...survivors] };
}

function computePurgePlan(nodes: GraphNode[], phase: PurgePhase): PurgePlan {
  if (phase.kind === 'topPercent') return computeTopPercentPlan(nodes, phase.percent);
  return computeMedianPlan(nodes);
}

function recomputeYouCaste(state: State): void {
  const youNode = state.graph.nodes.get(state.youId);
  if (!youNode) return;
  const counts: Record<Caste, number> = {
    'The Privileged': 0,
    'The Stable': 0,
    'The Poor': 0,
  };
  let total = 0;
  for (const id of neighbors(state.graph, state.youId)) {
    const node = state.graph.nodes.get(id);
    // A neighbour whose category is not one of the three castes is not counted
    // — the same nodes the original hasOwnProperty check skipped.
    if (!node || !isCaste(node.category)) continue;
    counts[node.category] += 1;
    total += 1;
  }
  if (total === 0) {
    const fallback = state.youCaste || 'The Stable';
    state.youCaste = fallback;
    if (youNode) youNode.category = fallback;
    return;
  }
  let bestCaste: Caste = state.youCaste || 'The Stable';
  let bestCount = -1;
  let bestPriority = Infinity;
  for (const caste of CASTE_LIST) {
    const count = counts[caste] ?? 0;
    const priority = CASTE_PRIORITY[caste] ?? Infinity;
    if (count > bestCount || (count === bestCount && priority < bestPriority)) {
      bestCaste = caste;
      bestCount = count;
      bestPriority = priority;
    }
  }
  state.youCaste = bestCaste;
  youNode.category = bestCaste;
}

function recordFriendship(state: State, nodeId: number): void {
  if (nodeId === state.youId || state.everFriendIds.has(nodeId)) return;
  const node = state.graph.nodes.get(nodeId);
  const caste = node?.category || 'Other';
  state.everFriendIds.add(nodeId);
  state.friendCasteCounts.set(caste, (state.friendCasteCounts.get(caste) || 0) + 1);
}

function formatFriendSummary(state: State): string {
  const total = state.everFriendIds.size;
  if (total === 0) return NARRATIVE.friendSummary.none;
  const share = (count: number): string => ((count / total) * 100).toFixed(1).replace(/\.0$/, '');
  const parts: string[] = [];
  for (const caste of CASTE_LIST) {
    const count = state.friendCasteCounts.get(caste) || 0;
    if (count > 0) parts.push(NARRATIVE.friendSummary.entry(caste, share(count)));
  }
  let others = 0;
  for (const [caste, count] of state.friendCasteCounts.entries()) {
    if (!isCaste(caste)) others += count;
  }
  if (others > 0) {
    parts.push(NARRATIVE.friendSummary.entry(NARRATIVE.friendSummary.otherLabel, share(others)));
  }
  return NARRATIVE.friendSummary.full(total, parts);
}

function computeAllowedPickIds(state: State): number[] {
  const candidateIds: number[] = [];
  for (const node of state.graph.nodes.values()) {
    if (node.id === state.youId) continue;
    if (hasEdge(state.graph, state.youId, node.id)) continue;
    candidateIds.push(node.id);
  }
  if (!candidateIds.length) return [];

  const currentFriends = neighbors(state.graph, state.youId).length;
  if (currentFriends === 0) {
    return sampleArray(state.rng, candidateIds, 3);
  }

  const range = CASTE_PICK_RANGE[state.youCaste] ?? CASTE_PICK_RANGE.default;
  const reachable = nodesWithinDistance(state.graph, state.youId, range);
  return candidateIds.filter((id) => reachable.has(id));
}

function runCasteConnections(
  state: State,
  newcomerIds: number[],
  logEvent: ((text: string) => void) | null = null,
): { newEdges: number } {
  const rng = state.rng;
  const maxEdges = state.params.edgesPerNode;
  if (maxEdges <= 0) return { newEdges: 0 };

  const newcomerSet = new Set(newcomerIds);
  const newcomersByCaste = new Map<string | null, number[]>();
  for (const id of newcomerIds) {
    const node = state.graph.nodes.get(id);
    if (!node) continue;
    if (!newcomersByCaste.has(node.category)) newcomersByCaste.set(node.category, []);
    newcomersByCaste.get(node.category)!.push(id);
  }

  let createdTotal = 0;
  const nodes = [...state.graph.nodes.values()];
  for (const node of nodes) {
    if (node.id === state.youId) continue;
    const rule = isCaste(node.category) ? CASTE_RULES[node.category] : undefined;
    if (!rule || rule.makeProb <= 0) continue;
    if (rng.next() >= rule.makeProb) continue;

    const desiredEdges = rng.int(1, maxEdges);
    let created = 0;
    while (created < desiredEdges) {
      const candidatesByCaste = new Map<Caste, number[]>();
      const availableCastes: { caste: Caste; weight: number }[] = [];
      const withinTwo = nodesWithinDistance(state.graph, node.id, 2);
      const sourceIsNewcomer = newcomerSet.has(node.id);

      for (const caste of CASTE_LIST) {
        const weight = rule.weights[caste] || 0;
        if (weight <= 0) continue;
        const targets = new Set<number>();

        const ofCaste = newcomersByCaste.get(caste) || [];
        for (const targetId of ofCaste) {
          if (targetId === node.id) continue;
          if (hasEdge(state.graph, node.id, targetId)) continue;
          targets.add(targetId);
        }

        for (const reachId of withinTwo) {
          if (reachId === node.id) continue;
          if (hasEdge(state.graph, node.id, reachId)) continue;
          const targetNode = state.graph.nodes.get(reachId);
          if (!targetNode || targetNode.category !== caste) continue;
          if (sourceIsNewcomer && reachId === state.youId) continue;
          targets.add(reachId);
        }

        if (sourceIsNewcomer) {
          targets.delete(state.youId);
        }

        if (targets.size > 0) {
          availableCastes.push({ caste, weight });
          candidatesByCaste.set(caste, [...targets]);
        }
      }

      if (!availableCastes.length) break;

      const totalWeight = availableCastes.reduce((sum, entry) => sum + entry.weight, 0);
      let r = rng.next() * totalWeight;
      let chosenCaste = availableCastes[availableCastes.length - 1].caste;
      for (const entry of availableCastes) {
        r -= entry.weight;
        if (r <= 0) {
          chosenCaste = entry.caste;
          break;
        }
      }

      const options = candidatesByCaste.get(chosenCaste) || [];
      if (!options.length) break;
      // Guarded non-empty one line above.
      const targetId = rng.pick(options)!;
      if (addEdge(state.graph, node.id, targetId)) {
        created += 1;
        createdTotal += 1;
        if (targetId === state.youId) {
          state.friends.add(node.id);
          recordFriendship(state, node.id);
          const job = node.job || `#${node.id}`;
          if (logEvent) {
            logEvent(NARRATIVE.soughtYouOut(job, node.category));
          }
        }
      } else {
        const remaining = options.filter((id) => id !== targetId);
        if (remaining.length > 0) {
          candidatesByCaste.set(chosenCaste, remaining);
        } else {
          candidatesByCaste.delete(chosenCaste);
        }
        if (!candidatesByCaste.size) break;
      }
    }
  }

  return { newEdges: createdTotal };
}

function bfsWithin(state: State, start: number, hops: number): Set<number> {
  const seen = new Set([start]);
  const queue: { id: number; d: number }[] = [{ id: start, d: 0 }];
  while (queue.length) {
    const { id, d } = queue.shift()!;
    if (d === hops) continue;
    for (const nb of neighbors(state.graph, id)) {
      if (!seen.has(nb)) {
        seen.add(nb);
        queue.push({ id: nb, d: d + 1 });
      }
    }
  }
  seen.delete(start);
  return seen;
}

export function createGameEngine(options: EngineOptions = {}): GameEngine {
  const defaultSeed = options.seed;
  const state = createState(defaultSeed === undefined ? randomSeed() : seedLabel(defaultSeed));
  state.t = 0;
  state.pendingPick = null;
  state.waitingFor = 'start';
  state.dayStarted = false;
  const story: string[] = [];

  function snapshot(): Snapshot {
    const you = state.graph.nodes.get(state.youId);
    const daysUntilPurge = state.params.purgePeriod - (state.t % state.params.purgePeriod);

    return {
      day: state.t,
      seed: state.seed,
      budget: state.budget,
      youScore: you?.score ?? 0,
      youFriendly: you?.friendly ?? 0,
      youCaste: state.youCaste,
      totalNodes: state.graph.nodes.size,
      friends: neighbors(state.graph, state.youId).length,
      gameOver: state.gameOver,
      purgeCount: state.purgeCount,
      maxPurges: PURGE_FINAL_LIMIT,
      friendBudget: state.budget,
      daysUntilPurge,
    };
  }

  function log(text: string): string {
    story.push(text);
    return text;
  }

  function reset(params: StartParams = {}): void {
    // `seed` is a run identity, not a simulation parameter — keep it out of
    // state.params so the lobby settings stay a clean set of tuning knobs.
    const { seed, ...simParams } = params;
    const resolvedSeed = seed !== undefined
      ? seedLabel(seed)
      : defaultSeed !== undefined
        ? seedLabel(defaultSeed)
        : randomSeed();
    resetState(state, resolvedSeed);
    state.t = 0;
    state.pendingPick = null;
    state.waitingFor = 'start';
    state.dayStarted = false;
    state.gameOver = false;
    state.gameOverReason = null;
    state.gameOverText = null;
    state.lastShock = null;
    state.lastPurge = null;
    state.purgeCount = 0;
    state.everFriendIds = new Set();
    state.friendCasteCounts = new Map();
    Object.assign(state.params, simParams);
    state.budget = state.params.budgetMax;
    clearGraph(state.graph);
    state.friends.clear();
    story.length = 0;
  }

  function seedWorld(): void {
    const youId = addNode(state.graph, {
      friendly: 0.5,
      type: 'you',
      score: 0,
      category: state.youCaste,
      job: 'You',
    });
    state.youId = youId;
    for (let i = 0; i < 3; i += 1) {
      spawnPerson(state);
    }
    const youNode = state.graph.nodes.get(youId);
    if (youNode) youNode.job = 'You';
    recomputeYouCaste(state);
  }

  function ensurePrompt(): Prompt {
    if (state.pendingPick) {
      return {
        type: 'pick',
        reason: state.pendingPick.reason,
        options: state.pendingPick.options.map((node) => ({
          id: node.id,
          label: NARRATIVE.prompt.optionLabel(node.job, node.id, node.category, node.score),
        })),
        canSkip: true,
        message: state.pendingPick.message,
      };
    }
    if (state.gameOver) {
      return {
        type: 'game-over',
        title: state.gameOverReason || NARRATIVE.prompt.gameOverTitle,
        body: state.gameOverText || (story[story.length - 1] ?? NARRATIVE.prompt.gameOverFallback),
        stats: formatFriendSummary(state),
      };
    }
    if (state.waitingFor === 'continue') {
      return { type: 'continue', label: NARRATIVE.prompt.continue };
    }
    return { type: 'start', label: NARRATIVE.prompt.start };
  }

  function beginPick(reason: string): void {
    const allowedIds = computeAllowedPickIds(state);
    const nodes = allowedIds
      .map((id) => state.graph.nodes.get(id))
      .filter((node): node is GraphNode => Boolean(node))
      .sort((a, b) => b.friendly - a.friendly || b.score - a.score);
    state.pendingPick = {
      reason,
      options: nodes,
      message: reason === 'initial' ? NARRATIVE.prompt.initialPick : NARRATIVE.prompt.laterPick,
    };
    state.waitingFor = null;
  }

  function performPurge(): {
    count: number;
    threshold: number;
    rule: string;
    youRemoved: boolean;
    purgedNodes: PurgedNode[];
  } {
    const nodes = [...state.graph.nodes.values()];
    const upcoming = state.purgeCount + 1;
    const phase = determinePurgePhase(upcoming);
    const plan = computePurgePlan(nodes, phase);
    const youRemoved = plan.toPurge.includes(state.youId);

    // Capture positions before deletion so the renderer can animate them
    const purgedNodes = plan.toPurge
      .map((id) => {
        const n = state.graph.nodes.get(id);
        return n ? { id: n.id, x: n.x, y: n.y, category: n.category } : null;
      })
      .filter((n): n is PurgedNode => n !== null);

    for (const id of plan.toPurge) {
      removeNode(state.graph, id);
      state.friends.delete(id);
    }
    if (!youRemoved) {
      state.purgeCount += 1;
    }
    return {
      count: plan.toPurge.length,
      threshold: plan.threshold,
      rule: NARRATIVE.purgeRuleName(phase.id, plan.threshold),
      youRemoved,
      purgedNodes,
    };
  }

  function growth(): number[] {
    const spawns = state.rng.int(0, state.params.zMax);
    const newcomers: number[] = [];
    for (let i = 0; i < spawns; i += 1) {
      newcomers.push(spawnPerson(state));
    }
    return newcomers;
  }

  function applyShock(): {
    src: number;
    caste: string;
    job: string | null;
    delta: number;
    hops: number;
    kind: 'pos' | 'neg';
    affectedCount: number;
    youHit: boolean;
  } | null {
    let ids = [...state.graph.nodes.keys()];
    if (!state.allowYouAsSource) ids = ids.filter((id) => id !== state.youId);
    if (!ids.length) return null;
    // Guarded non-empty one line above.
    const src = state.rng.pick(ids)!;
    const srcNode = state.graph.nodes.get(src);
    const caste = srcNode?.category || 'The Stable';
    const rules = (isCaste(caste) ? CASTE_SHOCK_RULES[caste] : undefined) || CASTE_SHOCK_RULES.default;
    const positiveRule = rules.positive || CASTE_SHOCK_RULES.default.positive;
    const negativeRule = rules.negative || CASTE_SHOCK_RULES.default.negative;
    const positiveProb = clamp(positiveRule.prob ?? CASTE_SHOCK_RULES.default.positive.prob, 0, 1);
    const isPositive = state.rng.next() < positiveProb;
    const outcome = isPositive ? positiveRule : negativeRule;
    const delta = outcome.delta;
    const hops = outcome.hops;
    const kind = isPositive ? 'pos' : 'neg';
    const affected = bfsWithin(state, src, hops);
    for (const id of affected) {
      const node = state.graph.nodes.get(id);
      if (node) node.score += delta;
    }
    state.lastShock = { src, affected, kind, delta, hops, caste };
    const youHit = affected.has(state.youId);
    return {
      src,
      caste,
      job: srcNode?.job || null,
      delta,
      hops,
      kind,
      affectedCount: affected.size,
      youHit,
    };
  }

  function endGame(reason: string, text: string): void {
    state.gameOver = true;
    state.gameOverReason = reason;
    state.gameOverText = text;
    log(text);
  }

  function checkEndgame(): boolean {
    if (state.purgeCount < PURGE_FINAL_LIMIT) return false;
    const endings = NARRATIVE.endings;
    const youNode = state.graph.nodes.get(state.youId);
    if (!youNode) {
      endGame(endings.erased.reason, endings.erased.text);
      return true;
    }
    let maxScore = -Infinity;
    for (const node of state.graph.nodes.values()) {
      if (node.score > maxScore) maxScore = node.score;
    }
    if (youNode.score >= maxScore) {
      endGame(endings.supreme.reason(state.youCaste), endings.supreme.text);
    } else if (state.youCaste === 'The Privileged') {
      endGame(endings.survivorPrivileged.reason, endings.survivorPrivileged.text);
    } else if (state.youCaste === 'The Stable') {
      endGame(endings.survivorStable.reason, endings.survivorStable.text);
    } else {
      endGame(endings.survivorPoor.reason, endings.survivorPoor.text);
    }
    if (state.gameOver) {
      log(formatFriendSummary(state));
    }
    return state.gameOver;
  }

  function startGame(params: StartParams = {}): EngineUpdate {
    reset(params);
    seedWorld();
    for (const line of NARRATIVE.intro) log(line);
    log(NARRATIVE.seedNotice(state.seed));
    beginPick('initial');
    return {
      events: story.slice(),
      prompt: ensurePrompt(),
      snapshot: snapshot(),
    };
  }

  function continueGame(): EngineUpdate {
    let purgedNodes: PurgedNode[] = [];

    if (state.pendingPick) {
      return { events: [], prompt: ensurePrompt(), snapshot: snapshot(), purgedNodes };
    }
    if (state.gameOver) {
      return { events: [], prompt: ensurePrompt(), snapshot: snapshot(), purgedNodes };
    }
    state.t += 1;
    log(NARRATIVE.dayDivider);
    log(NARRATIVE.dayHeading(state.t));

    if (state.t > 0 && state.t % state.params.purgePeriod === 0) {
      const result = performPurge();
      purgedNodes = result.purgedNodes;
      log(NARRATIVE.purge(result.count, result.rule, result.youRemoved));
      if (result.youRemoved) {
        endGame(NARRATIVE.endings.purged.reason, NARRATIVE.endings.purged.text);
        log(formatFriendSummary(state));
        return { events: story.slice(), prompt: ensurePrompt(), snapshot: snapshot(), purgedNodes };
      }
      if (checkEndgame()) {
        return { events: story.slice(), prompt: ensurePrompt(), snapshot: snapshot(), purgedNodes };
      }
    }

    const newcomers = growth();
    if (newcomers.length > 0) {
      const arrivals = newcomers
        .map((id) => state.graph.nodes.get(id))
        .filter((node): node is GraphNode => Boolean(node))
        .map((node) => NARRATIVE.newcomerName(node.job, node.id));
      log(NARRATIVE.arrivals(arrivals));
    } else {
      log(NARRATIVE.noArrivals);
    }
    const connections = runCasteConnections(state, newcomers, log);
    if (connections.newEdges > 0) {
      log(NARRATIVE.alliancesBrokered(connections.newEdges));
    } else {
      log(NARRATIVE.noAlliances);
    }

    recomputeYouCaste(state);

    if (state.t > 0 && state.t % state.params.shockPeriod === 0) {
      const shock = applyShock();
      if (shock) {
        log(NARRATIVE.shock(
          shock.kind,
          shock.caste,
          shock.job,
          shock.delta,
          shock.hops,
          shock.affectedCount,
          shock.youHit,
        ));
      }
    } else {
      log(NARRATIVE.quietDay);
    }

    if (state.budget > 0 && state.t % state.params.pickPeriod === 0) {
      beginPick(`period ${state.params.pickPeriod}`);
    } else {
      state.waitingFor = 'continue';
    }

    return { events: story.slice(), prompt: ensurePrompt(), snapshot: snapshot(), purgedNodes };
  }

  function befriend(id: number): EngineUpdate {
    if (!state.pendingPick) {
      return {
        error: 'No invitation is pending.',
        events: story.slice(),
        prompt: ensurePrompt(),
        snapshot: snapshot(),
      };
    }
    const target = state.graph.nodes.get(id);
    if (!target) {
      return {
        error: `Node ${id} does not exist.`,
        events: story.slice(),
        prompt: ensurePrompt(),
        snapshot: snapshot(),
      };
    }
    const allowedIds = new Set(state.pendingPick.options.map((node) => node.id));
    if (!allowedIds.has(id)) {
      return {
        error: `Node ${id} cannot be reached right now.`,
        events: story.slice(),
        prompt: ensurePrompt(),
        snapshot: snapshot(),
      };
    }
    if (state.budget <= 0) {
      return {
        error: 'You have no budget left.',
        events: story.slice(),
        prompt: ensurePrompt(),
        snapshot: snapshot(),
      };
    }
    if (hasEdge(state.graph, state.youId, id)) {
      return {
        error: `You are already connected to node ${id}.`,
        events: story.slice(),
        prompt: ensurePrompt(),
        snapshot: snapshot(),
      };
    }
    if (addEdge(state.graph, state.youId, id)) {
      state.friends.add(id);
      recordFriendship(state, id);
      state.budget -= 1;
      const job = target.job || `#${id}`;
      log(NARRATIVE.allianceAccepted(job, target.category, state.budget));
      recomputeYouCaste(state);
    } else {
      log(NARRATIVE.allianceRefused(id));
    }
    state.pendingPick = null;
    if (!state.gameOver) state.waitingFor = 'continue';
    return {
      events: story.slice(),
      prompt: ensurePrompt(),
      snapshot: snapshot(),
    };
  }

  function skipPick(): EngineUpdate {
    if (!state.pendingPick) {
      return {
        error: 'There is nothing to skip.',
        events: story.slice(),
        prompt: ensurePrompt(),
        snapshot: snapshot(),
      };
    }
    log(NARRATIVE.pickSkipped);
    state.pendingPick = null;
    if (!state.gameOver) state.waitingFor = 'continue';
    return {
      events: story.slice(),
      prompt: ensurePrompt(),
      snapshot: snapshot(),
    };
  }

  // --- Observation -------------------------------------------------------
  // Everything below is bookkeeping for watchers. It draws no random numbers
  // and reads no rules, so it cannot move a seeded run.

  const listeners = new Set<() => void>();
  let version = 0;
  let view: EngineView = {
    version,
    events: [],
    prompt: ensurePrompt(),
    snapshot: snapshot(),
    purgedNodes: [],
  };

  function publish(update: EngineUpdate): EngineUpdate {
    version += 1;
    view = {
      version,
      events: story.slice(),
      prompt: update.prompt,
      snapshot: update.snapshot,
      purgedNodes: update.purgedNodes ?? [],
      error: update.error,
    };
    // Iterate a copy: a listener is allowed to unsubscribe while being notified.
    for (const listener of [...listeners]) listener();
    return update;
  }

  return {
    // The four mutators are wrapped here rather than at each `return` inside
    // them — they have a dozen exit branches between them, and a wrapper at the
    // boundary cannot miss one.
    startGame: (params) => publish(startGame(params)),
    continueGame: () => publish(continueGame()),
    befriend: (id) => publish(befriend(id)),
    skipPick: () => publish(skipPick()),
    getLog: () => story.slice(),
    getSeed: () => state.seed,
    getSnapshot: snapshot,
    getPrompt: ensurePrompt,
    getRawState: () => state,
    getState: () => state,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getView: () => view,
  };
}
