// Guards the contract Phase 1.2 depends on. `useSyncExternalStore` compares the
// value from getSnapshot with Object.is and re-renders when it differs — so an
// engine that built a fresh view object per read would re-render forever, and
// one that never changed identity would never re-render at all. Neither failure
// shows up in the determinism suite: both leave the simulation exactly correct.
//
// No React here on purpose. If this file needed React to state the contract,
// the contract would have leaked into the engine.

import { createGameEngine } from '../src/engine/index.ts';

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

// --- Identity is stable between calls -------------------------------------

const engine = createGameEngine({ seed: 'alpha' });
const initial = engine.getView();

assert(initial === engine.getView(), 'getView must return the same object while nothing changes');
console.log('PASS view identity is stable between reads');

// --- Mutations notify, bump the version, and replace the object -----------

let notifications = 0;
const unsubscribe = engine.subscribe(() => {
  notifications += 1;
});

engine.startGame({ seed: 'alpha', pickPeriod: 1, purgePeriod: 999 });

assert(notifications === 1, `expected 1 notification, got ${notifications}`);
const started = engine.getView();
assert(started !== initial, 'a mutation must produce a new view object');
assert(
  started.version === initial.version + 1,
  `version should advance by 1, got ${initial.version} -> ${started.version}`,
);
assert(started.snapshot.seed === 'alpha', 'the view carries the run it belongs to');
console.log('PASS mutations notify subscribers and replace the view');

// --- A rejected call keeps the log ----------------------------------------
// The engine reports `events: []` for a call it refused. Consumers used to read
// that field directly, which meant a refused click blanked the story feed — an
// empty array is truthy, so the `|| getLog()` fallback never fired. The view
// carries the whole log instead, so there is nothing left to get wrong.

let guard = 0;
while (engine.getPrompt().type !== 'pick' && guard < 200) {
  engine.continueGame();
  guard += 1;
}
assert(engine.getPrompt().type === 'pick', 'expected a pick to become pending within 200 days');

const beforeRejection = engine.getView();
assert(beforeRejection.events.length > 0, 'the run should have a story by now');

const rejected = engine.continueGame(); // a pending pick blocks the day
assert(rejected.events.length === 0, 'the engine still reports no new events for a refused call');

const afterRejection = engine.getView();
assert(
  afterRejection.events.length === beforeRejection.events.length,
  'a refused call must not shorten the log the view reports',
);
assert(
  afterRejection.version === beforeRejection.version + 1,
  'a refused call still counts as a version: the UI has to re-read to show the refusal',
);
console.log('PASS refused calls keep the full log and still bump the version');

// --- Unsubscribe actually detaches ----------------------------------------

unsubscribe();
const notificationsBefore = notifications;
engine.skipPick();
assert(
  notifications === notificationsBefore,
  'an unsubscribed listener must not be called again',
);
console.log('PASS unsubscribe detaches the listener');
