// Proves the property 0.2 exists to deliver: a run is fully reproducible from
// its seed. This is also the safety net for the adjacency-list refactor (0.1) —
// a pure data-structure change must leave every fingerprint below untouched.

import { createGameEngine } from '../src/engine.ts';
import { edgeEntries } from '../src/graph.ts';
import { sweep, STRATEGIES } from './balance.js';

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

// Default lobby settings. Most runs end early here — the player usually falls at
// the first Purge — so a second scenario keeps the network alive long enough to
// exercise growth, brokering and shocks at scale.
const PARAMS = {
  zMax: 5,
  edgesPerNode: 2,
  pickPeriod: 7,
  shockPeriod: 3,
  purgePeriod: 10,
  budgetMax: 10,
};

const GROWTH_PARAMS = { ...PARAMS, purgePeriod: 999 };

// 40 days grows the network to ~120 nodes, which exercises growth, brokering and
// shock diffusion at a scale worth checking. Before the adjacency list (0.1) this
// cost ~8900ms per run and had to be capped at 22 days; it now costs ~47ms.
const GROWTH_DAYS = 40;

// Golden digests for seed "alpha". These pin the *behaviour* of the simulation,
// which is what lets a refactor be proven rather than assumed: the adjacency
// list (0.1), the TypeScript migration and the framework change must all leave
// these untouched.
//
// If you changed a game rule on purpose, these are supposed to fail — update them
// in the same commit, so the diff records that the game itself changed.
const SCENARIOS = [
  { name: 'lobby defaults', params: PARAMS, days: 40, golden: '6aba9304' },
  { name: 'growth (no purge)', params: GROWTH_PARAMS, days: GROWTH_DAYS, golden: 'd23b8f03' },
];

/** Everything the simulation is allowed to decide, in a stable textual form. */
function fingerprint(engine) {
  const state = engine.getRawState();
  const nodes = [...state.graph.nodes.values()]
    .sort((a, b) => a.id - b.id)
    .map((n) => [n.id, n.type, n.category, n.score, n.friendly.toFixed(12), n.job].join('|'));
  const edges = edgeEntries(state.graph)
    .map(([u, v]) => `${u}-${v}`)
    .sort();
  return JSON.stringify({
    day: state.t,
    youCaste: state.youCaste,
    budget: state.budget,
    purgeCount: state.purgeCount,
    gameOver: state.gameOver,
    gameOverReason: state.gameOverReason ?? null,
    nodes,
    edges,
    log: engine.getLog(),
  });
}

function digest(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

/** Deterministic auto-player: always takes the first offered ally it can afford. */
function playRun(seed, days, params = PARAMS) {
  const engine = createGameEngine({ seed });
  let update = engine.startGame({ ...params, seed });

  for (let day = 0; day < days; day += 1) {
    let guard = 0;
    while (update.prompt.type === 'pick') {
      assert((guard += 1) < 10, 'Pick prompt did not resolve — engine would loop forever.');
      const options = update.prompt.options;
      update = options.length && update.snapshot.budget > 0
        ? engine.befriend(options[0].id)
        : engine.skipPick();
    }
    if (update.prompt.type === 'game-over') break;
    update = engine.continueGame();
  }

  return { engine, fingerprint: fingerprint(engine), snapshot: update.snapshot };
}

function testSameSeedIsIdentical() {
  const seeds = ['alpha', 'bravo', 'charlie', '12345', ''];
  for (const { name, params, days } of SCENARIOS) {
    for (const seed of seeds) {
      const a = playRun(seed, days, params);
      const b = playRun(seed, days, params);
      assert(
        a.fingerprint === b.fingerprint,
        `Seed "${seed}" (${name}) produced two different runs `
        + `(${digest(a.fingerprint)} vs ${digest(b.fingerprint)}).`,
      );
    }
    console.log(`PASS same seed reproduces the run exactly — ${name} (${seeds.length} seeds x ${days} days)`);
  }
}

function testDifferentSeedsDiverge() {
  // Divergence shows up within the first few days, so this stays deliberately short.
  const prints = new Map();
  for (let i = 0; i < 12; i += 1) {
    const seed = `seed-${i}`;
    prints.set(seed, playRun(seed, 15, GROWTH_PARAMS).fingerprint);
  }
  const unique = new Set(prints.values());
  assert(
    unique.size === prints.size,
    `Distinct seeds should produce distinct runs — got ${unique.size} outcomes from ${prints.size} seeds.`,
  );
  console.log(`PASS distinct seeds diverge (${unique.size}/${prints.size} unique)`);
}

function testEngineNeverTouchesMathRandom() {
  const original = Math.random;
  let leaked = 0;
  Math.random = () => {
    leaked += 1;
    return original();
  };
  try {
    for (const { params, days } of SCENARIOS) playRun('leak-check', days, params);
  } finally {
    Math.random = original;
  }
  assert(
    leaked === 0,
    `Engine called Math.random ${leaked} time(s) during a seeded run — that randomness is not reproducible.`,
  );
  console.log('PASS seeded run never touches Math.random');
}

/**
 * The graph stores edges twice — as a Set of keys and as an adjacency index.
 * Two representations of one truth can drift, so check they agree after a run
 * that has done plenty of adding and (via purges) removing.
 */
function testGraphIndexStaysConsistent() {
  for (const { name, params, days } of SCENARIOS) {
    const { engine } = playRun('invariant', days, params);
    const graph = engine.getRawState().graph;

    assert(
      graph.adj.size === graph.nodes.size,
      `${name}: adjacency index tracks ${graph.adj.size} nodes but the graph has ${graph.nodes.size}.`,
    );

    let indexed = 0;
    for (const [id, list] of graph.adj) {
      assert(graph.nodes.has(id), `${name}: adjacency index holds removed node ${id}.`);
      assert(
        new Set(list).size === list.length,
        `${name}: node ${id} has a duplicated neighbour in its adjacency list.`,
      );
      for (const nb of list) {
        assert(graph.nodes.has(nb), `${name}: node ${id} still points at removed node ${nb}.`);
        const key = id < nb ? `${id}-${nb}` : `${nb}-${id}`;
        assert(graph.edges.has(key), `${name}: adjacency edge ${key} is missing from the edge set.`);
        assert(
          (graph.adj.get(nb) ?? []).includes(id),
          `${name}: edge ${key} is one-directional — ${nb} does not point back at ${id}.`,
        );
        indexed += 1;
      }
    }

    // Every undirected edge is counted once from each end.
    assert(
      indexed === graph.edges.size * 2,
      `${name}: edge set holds ${graph.edges.size} edges but the index holds ${indexed / 2}.`,
    );
  }
  console.log('PASS edge set and adjacency index agree');
}

function testSeedIsReportedForReplay() {
  const auto = createGameEngine();
  const update = auto.startGame(PARAMS);
  const reported = auto.getSeed();
  assert(reported, 'Engine should report the seed it generated.');
  assert(update.snapshot.seed === reported, 'Snapshot should carry the seed for the UI.');

  // The reported seed must be enough to reproduce the run someone just played.
  const replay = createGameEngine({ seed: reported });
  replay.startGame({ ...PARAMS, seed: reported });
  assert(
    fingerprint(replay) === fingerprint(auto),
    'Replaying a reported seed did not reproduce the original run.',
  );
  console.log(`PASS auto-generated seed is replayable (seed "${reported}")`);
}

testSameSeedIsIdentical();
testDifferentSeedsDiverge();
testEngineNeverTouchesMathRandom();
testGraphIndexStaysConsistent();
testSeedIsReportedForReplay();
testBalanceHarnessRuns();

/**
 * The balancing harness is a tool, not an assertion, so nothing else would catch
 * it breaking. This runs a deliberately tiny sweep: every strategy must play a
 * full game without throwing, and repeat runs must agree.
 */
function testBalanceHarnessRuns() {
  const opts = { runs: 3, maxDays: 30 };
  const first = sweep(opts);
  const second = sweep(opts);

  for (const key of Object.keys(STRATEGIES)) {
    assert(first[key], `Harness produced no results for strategy "${key}".`);
    assert(first[key].runs === 3, `Strategy "${key}" reported ${first[key].runs} runs, expected 3.`);
    assert(first[key].days > 0, `Strategy "${key}" survived 0 days — the harness is not playing.`);
    assert(
      JSON.stringify(first[key]) === JSON.stringify(second[key]),
      `Strategy "${key}" gave different numbers on a repeat sweep — balancing results would be meaningless.`,
    );
  }
  console.log(`PASS balance harness runs and repeats (${Object.keys(STRATEGIES).length} strategies)`);
}

function testBehaviourMatchesGolden() {
  for (const { name, params, days, golden } of SCENARIOS) {
    const sample = playRun('alpha', days, params);
    const actual = digest(sample.fingerprint);
    assert(
      actual === golden,
      `${name}: behaviour changed — expected digest ${golden}, got ${actual}. `
      + 'If this was an intentional rule change, update the golden value in SCENARIOS.',
    );
    console.log(`PASS behaviour matches golden — ${name} (${golden}, reached day ${sample.snapshot.day}, `
      + `${sample.snapshot.totalNodes} nodes)`);
  }
}

testBehaviourMatchesGolden();
