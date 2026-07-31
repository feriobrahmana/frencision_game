import { createGameEngine } from '../src/engine.ts';
import { addNode, addEdge, neighbors } from '../src/graph.ts';
import { rngFrom } from '../src/rng.ts';

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

function runPassiveFriendSmokeTest() {
  const engine = createGameEngine({ seed: 'passive-friend-smoke' });
  const state = engine.getRawState();
  engine.startGame({
    zMax: 0,
    edgesPerNode: 1,
    pickPeriod: 999,
    shockPeriod: 999,
    purgePeriod: 999,
    budgetMax: 10,
  });

  for (const node of state.graph.nodes.values()) {
    if (node.id !== state.youId) node.category = 'No Rule';
  }

  const sourceId = addNode(state.graph, {
    category: 'The Stable',
    friendly: 0.5,
    score: 0,
    job: 'Test Broker',
  });
  const bridgeId = addNode(state.graph, {
    category: 'No Rule',
    friendly: 0.5,
    score: 0,
    job: 'Test Bridge',
  });
  addEdge(state.graph, sourceId, bridgeId);
  addEdge(state.graph, bridgeId, state.youId);

  const initialFriendCount = neighbors(state.graph, state.youId).length;
  const update = engine.skipPick();
  assert(update.prompt.type === 'continue', 'Initial pick should be skippable for this smoke test.');

  const sequence = [
    0.01, // growth with zMax=0
    0.01, // Test Broker decides to make an edge
    0.01, // desired edge count
    0.01, // weighted caste pick resolves to The Stable
    0.01, // target choice resolves to the only stable target: the player
  ];
  // Swap in a scripted generator for exactly one day. The engine reads
  // state.rng on every draw, so no test-only branch is needed inside it.
  const realRng = state.rng;
  let i = 0;
  state.rng = rngFrom(() => (i < sequence.length ? sequence[i++] : realRng.next()), 'scripted');

  const result = engine.continueGame();
  state.rng = realRng;

  assert(i === sequence.length, `Scripted sequence should be fully consumed (used ${i} of ${sequence.length}).`);

  const currentFriendCount = neighbors(state.graph, state.youId).length;
  assert(currentFriendCount > initialFriendCount, 'Player should gain a passive friend.');

  const passiveLog = engine.getLog().find((line) => line.includes('sought you out'));
  assert(passiveLog, 'Passive friendship should be logged.');
  assert(result.snapshot.friends === currentFriendCount, 'Snapshot friend count should match graph state.');

  return { passiveLog, friendCount: currentFriendCount };
}

const result = runPassiveFriendSmokeTest();
console.log('PASS passive friendship smoke test');
console.log(`Friends: ${result.friendCount}`);
console.log(`Log: ${result.passiveLog}`);
