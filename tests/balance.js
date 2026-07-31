// Headless balancing harness.
//
// Answers "did that rule change actually do anything?" with numbers instead of
// intuition. Every strategy is played against the *same* set of seeded worlds,
// so a difference between two rows is caused by the strategy alone — world
// variance cancels out, because both rows saw the identical worlds.
//
//   npm run balance                       # default sweep
//   npm run balance -- --runs=500         # audit-scale
//   npm run balance -- --purgePeriod=15   # try a rule change
//
// This is a measurement tool, not a pass/fail test: it prints a table and always
// exits 0. `npm test` runs a tiny sweep of it only to keep it from rotting.

import { createGameEngine } from '../src/engine.ts';
import { createRng } from '../src/rng.ts';

export const DEFAULT_PARAMS = {
  zMax: 5,
  edgesPerNode: 2,
  pickPeriod: 7,
  shockPeriod: 3,
  purgePeriod: 10,
  budgetMax: 10,
};

// 13 purges at the default period needs 130 days; the cap leaves room to spare.
export const DEFAULT_MAX_DAYS = 200;

const scoreOf = (state, id) => state.graph.nodes.get(id)?.score ?? 0;

/**
 * A strategy picks one option id, or null to skip. Ties break on id so a
 * strategy is a pure function of the world — never a source of hidden noise.
 */
export const STRATEGIES = {
  highest: {
    label: 'Pick highest influence',
    choose: (options, state) => options
      .slice()
      .sort((a, b) => scoreOf(state, b.id) - scoreOf(state, a.id) || a.id - b.id)[0].id,
  },
  lowest: {
    label: 'Pick lowest influence',
    choose: (options, state) => options
      .slice()
      .sort((a, b) => scoreOf(state, a.id) - scoreOf(state, b.id) || a.id - b.id)[0].id,
  },
  random: {
    label: 'Pick at random',
    // Its own generator: drawing from the simulation's RNG would change the
    // world being measured, and the whole point is that the world is identical.
    choose: (options, state, rng) => rng.pick(options).id,
  },
  skip: {
    label: 'Never play (always skip)',
    choose: () => null,
  },
};

function classify(state) {
  const reason = state.gameOverReason ?? '';
  if (reason.startsWith('Supreme Command')) return 'supreme';
  if (reason.startsWith('Survivor')) return 'survivor';
  if (!state.gameOver) return 'timeout';
  return 'eliminated';
}

/** Plays one seeded world with one strategy and returns its outcome. */
export function runOne(seed, strategyKey, params = DEFAULT_PARAMS, maxDays = DEFAULT_MAX_DAYS) {
  const strategy = STRATEGIES[strategyKey];
  const engine = createGameEngine({ seed });
  const state = engine.getRawState();
  const choiceRng = createRng(`choice:${strategyKey}:${seed}`);

  let update = engine.startGame({ ...params, seed });
  let peakNodes = state.graph.nodes.size;
  let minNodes = state.graph.nodes.size;
  let nodeDaySum = 0;
  let days = 0;

  for (let day = 0; day < maxDays; day += 1) {
    let guard = 0;
    while (update.prompt.type === 'pick') {
      if ((guard += 1) > 10) throw new Error('Pick prompt never resolved.');
      const options = update.prompt.options;
      const choice = options.length && update.snapshot.budget > 0
        ? strategy.choose(options, state, choiceRng)
        : null;
      update = choice === null ? engine.skipPick() : engine.befriend(choice);
    }
    if (update.prompt.type === 'game-over') break;

    update = engine.continueGame();
    days = update.snapshot.day;
    const size = state.graph.nodes.size;
    peakNodes = Math.max(peakNodes, size);
    minNodes = Math.min(minNodes, size);
    nodeDaySum += size;
  }

  return {
    seed,
    days,
    purgesPassed: state.purgeCount,
    friendsMade: state.everFriendIds.size,
    youCaste: state.youCaste,
    outcome: classify(state),
    finalNodes: state.graph.nodes.size,
    peakNodes,
    minNodes,
    avgNodes: days > 0 ? nodeDaySum / days : state.graph.nodes.size,
  };
}

const mean = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

/** 95% margin of error for a proportion. Rare outcomes need this stated. */
const moe = (p, n) => (n > 0 ? 1.96 * Math.sqrt((p * (1 - p)) / n) : 0);

export function summarise(results) {
  const n = results.length;
  const share = (kind) => results.filter((r) => r.outcome === kind).length / n;
  const casteShare = (caste) => results.filter((r) => r.youCaste === caste).length / n;
  const reachedEnding = share('supreme') + share('survivor');
  return {
    runs: n,
    days: mean(results.map((r) => r.days)),
    purgesPassed: mean(results.map((r) => r.purgesPassed)),
    friendsMade: mean(results.map((r) => r.friendsMade)),
    reachedEnding,
    reachedEndingMoe: moe(reachedEnding, n),
    supreme: share('supreme'),
    timeout: share('timeout'),
    endedPrivileged: casteShare('The Privileged'),
    endedStable: casteShare('The Stable'),
    endedPoor: casteShare('The Poor'),
    finalNodes: mean(results.map((r) => r.finalNodes)),
    peakNodes: mean(results.map((r) => r.peakNodes)),
    minNodes: mean(results.map((r) => r.minNodes)),
  };
}

/** Runs every strategy across the same seeds. Returns { strategyKey: summary }. */
export function sweep({
  runs = 200,
  params = DEFAULT_PARAMS,
  maxDays = DEFAULT_MAX_DAYS,
  strategies = Object.keys(STRATEGIES),
  seedPrefix = 'world',
} = {}) {
  const seeds = Array.from({ length: runs }, (_, i) => `${seedPrefix}-${i}`);
  const out = {};
  for (const key of strategies) {
    out[key] = summarise(seeds.map((seed) => runOne(seed, key, params, maxDays)));
  }
  return out;
}

// --- CLI -------------------------------------------------------------------

function parseArgs(argv) {
  const opts = { runs: 200, params: { ...DEFAULT_PARAMS }, maxDays: DEFAULT_MAX_DAYS };
  for (const arg of argv) {
    const m = /^--([A-Za-z]+)=(.+)$/.exec(arg);
    if (!m) continue;
    const [, key, raw] = m;
    const value = Number(raw);
    if (key === 'runs') opts.runs = value;
    else if (key === 'maxDays') opts.maxDays = value;
    else if (key in opts.params) opts.params[key] = value;
    else if (key === 'strategies') opts.strategies = raw.split(',');
    else console.warn(`Ignoring unknown option --${key}`);
  }
  return opts;
}

function pct(x) {
  return `${(x * 100).toFixed(1)}%`;
}

function printTable(rows, columns) {
  const widths = columns.map((c) => Math.max(
    c.head.length,
    ...rows.map((r) => String(c.cell(r)).length),
  ));
  const line = (cells) => cells
    .map((cell, i) => (columns[i].right ? String(cell).padStart(widths[i]) : String(cell).padEnd(widths[i])))
    .join('  ');
  console.log(line(columns.map((c) => c.head)));
  console.log(widths.map((w) => '-'.repeat(w)).join('  '));
  for (const row of rows) console.log(line(columns.map((c) => c.cell(row))));
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  const started = Date.now();
  const results = sweep(opts);
  const elapsed = ((Date.now() - started) / 1000).toFixed(1);

  const settings = Object.entries(opts.params).map(([k, v]) => `${k} ${v}`).join(', ');
  console.log(`Balance sweep — ${opts.runs} seeded worlds per strategy, max ${opts.maxDays} days`);
  console.log(`Params: ${settings}`);
  console.log(`Every strategy plays the identical set of worlds.\n`);

  const rows = Object.entries(results).map(([key, s]) => ({ key, ...s }));
  printTable(rows, [
    { head: 'Strategy', cell: (r) => STRATEGIES[r.key].label },
    { head: 'Days', cell: (r) => r.days.toFixed(1), right: true },
    { head: 'Purges/13', cell: (r) => r.purgesPassed.toFixed(2), right: true },
    { head: 'Friends', cell: (r) => r.friendsMade.toFixed(1), right: true },
    { head: 'Reached end', cell: (r) => `${pct(r.reachedEnding)} ±${pct(r.reachedEndingMoe)}`, right: true },
    { head: 'Supreme', cell: (r) => pct(r.supreme), right: true },
  ]);

  console.log('\nCaste the player ended in (exposure to shocks follows caste):');
  printTable(rows, [
    { head: 'Strategy', cell: (r) => STRATEGIES[r.key].label },
    { head: 'Privileged', cell: (r) => pct(r.endedPrivileged), right: true },
    { head: 'Stable', cell: (r) => pct(r.endedStable), right: true },
    { head: 'Poor', cell: (r) => pct(r.endedPoor), right: true },
  ]);

  console.log('\nNetwork size (the world should feel alive, not shrink):');
  printTable(rows, [
    { head: 'Strategy', cell: (r) => STRATEGIES[r.key].label },
    { head: 'Peak', cell: (r) => r.peakNodes.toFixed(1), right: true },
    { head: 'Final', cell: (r) => r.finalNodes.toFixed(1), right: true },
    { head: 'Smallest', cell: (r) => r.minNodes.toFixed(1), right: true },
  ]);

  const spread = rows.map((r) => r.days);
  const gap = Math.max(...spread) - Math.min(...spread);
  console.log(`\nSpread between best and worst strategy: ${gap.toFixed(1)} days.`);
  console.log(`Done in ${elapsed}s.`);
}

if (process.argv[1] && process.argv[1].endsWith('balance.js')) {
  main();
}
