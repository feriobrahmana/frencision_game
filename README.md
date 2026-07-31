# Long Friendship Network Game

A text-forward survival story played on a living social graph. Each turn introduces new people, shocks ripple through the network, and purges reshape who remains. The game is deterministic per step but driven by probabilistic, network-aware rules—far beyond a simple chain of `if/else` checks. You tune the world, watch it evolve, and make strategic invitations to climb the social ladder.

## Quick start

```bash
npm install
npm start      # Vite dev server, prints the URL (default http://localhost:5173)
```

Adjust the parameters in the left panel and press **Start** to begin a new run.

The engine is TypeScript, so the browser needs a build step now. `npm run build`
emits `dist/`, `npm run preview` serves that build, and `npm run typecheck` runs
the compiler without emitting anything.

`npm run check` is the one to run before pushing — lint, typecheck and tests in
that order. Linting is [oxlint](https://oxc.rs) rather than ESLint for a version
reason, not a preference: no `typescript-eslint` release supports TypeScript 7
yet (its peer range stops below 6.1), and oxlint parses TypeScript itself. Its
job here is the class of bug the compiler is configured to let through — unused
imports, unreachable branches, dead bindings. Config lives in `.oxlintrc.json`.

## Gameplay loop

- **Daily ticks:** The engine advances one "day" at a time, applying growth, shocks, picks, and purges according to the timers you set.
- **Network-aware shocks:** Positive or negative cascades originate from castes with different hop ranges and magnitudes, spreading influence beyond immediate neighbors.
- **Invitations:** On pick days you can befriend reachable nodes within your caste-based range; your choices steer your caste alignment and score.
- **Purges:** Periodically the network trims itself based on median or top-percentage thresholds that tighten as the story progresses.
- **Failure/renewal:** If you lose all friends or fail purges, the run ends—restart to explore different parameter combinations.

### Tunable parameters (UI labels)

- **z (Max spawns per step):** Maximum newcomers per tick.
- **e (Edges per new node):** Links each newcomer attempts to make when spawning.
- **k (Pick period):** Days between mandatory friend invitations.
- **N (Shock period):** Frequency of shock events that propagate influence.
- **P (Purge period):** Interval between purge reviews.
- **B (Friend budget):** Total invitations you may extend this run.
- **Seed:** Leave blank for a fresh run. Enter a previous run's seed — shown in the log and in the snapshot — with the same settings to replay it move for move.
- **pₛ / nₛ:** Magnitude of positive/negative shocks.
- **p (Pr(negative)):** Odds that a shock is harmful rather than helpful.
- **D_score threshold:** Minimum score needed to dodge purges.
- **Display toggles:** Show friendliness/score labels and whether **YOU** can source shocks.

## Project structure

The repo has one hard boundary: **the simulation does not know the UI exists.**
Everything under `src/engine/` is plain TypeScript with no React and no DOM, and
the UI reaches it through exactly one file. That is what lets the balancing
harness run thousands of headless games in Node without touching a line of
engine code — and what lets the UI be replaced without touching one either.

Imports name the real file (`./graph.ts`, not `./graph.js`): Node's type
stripping does not rewrite specifiers, and that is what lets the tests import
engine sources directly with no build.

**The simulation** — no React, no `document`, no `window`:

- `src/engine/index.ts` — The engine's public surface. Everything outside the folder imports from here and nothing deeper.
- `src/engine/engine.ts` — Narrative and rules engine: caste behaviour, spawn logic, shock diffusion, purge phases, and the prompts the player answers. Exports the public shapes a caller sees: `Snapshot`, `Prompt`, `EngineUpdate`, `EngineView`, `GameEngine`.
- `src/engine/state.ts` — Authoritative game state: player node ID, run seed and RNG, timers, recent events. Home of `Caste`, `Params`, `State`.
- `src/engine/graph.ts` — Minimal undirected graph (nodes/edges, neighbour lookups). Pure data structure — no randomness, no knowledge of castes. Keeps an adjacency index alongside the edge set so `neighbors()` is O(degree).
- `src/engine/rng.ts` — Seeded random number generator. Every simulation draw comes from here.
- `src/engine/narrative.ts` — Every string the player reads: job titles, log lines, prompts, endings. Decides nothing; rewrite it without touching the engine.
- `src/engine/helpers.ts` — Shared math utilities. Deliberately RNG-free.

**The seam** — the only file that imports both React and the engine:

- `src/engine-adapter.ts` — Exposes the engine as a React store via `useSyncExternalStore`. There is no second store; the engine is the store.

**The interface** — React, and free to change:

- `index.html` — Vite's entry point. A `<div id="root">` and nothing else.
- `src/main.tsx` — Mounts the app.
- `src/components/` — `App.tsx` picks the screen; `Lobby`, `GameScreen`, `GameOver`, `Tutorial` are the screens; the rest are panels. `ui/` holds the shadcn components.
- `src/hooks/`, `src/lib/` — `useTheme`, and the `cn` class helper.

**The pixels** — plain JavaScript on purpose; this is canvas and measurement code, not components:

- `src/rendering.js` & `src/layout.js` — Canvas drawing and force-directed positioning, driven by `requestAnimationFrame` outside React's render cycle.
- `src/analytics.js`, `src/charts.js` — Per-step metrics and lightweight sparklines.
- `src/styles.css` — The design tokens and layout. Not merely decoration: `rendering.js` reads these custom properties every frame, so they are renderer input.
- `src/index.css` — Tailwind, plus the mapping from Tailwind's colour utilities onto the tokens above so shadcn components and hand-written panels cannot drift apart.

**Everything else:**

- `tests/` — Headless checks run by `npm test`, plus `tests/balance.js`, the balancing harness.

## Measuring rule changes

Rules are tuned against numbers, not intuition. `npm run balance` plays several
strategies across the *same* set of seeded worlds and reports how far each got,
so any difference between rows comes from the strategy rather than luck:

```bash
npm run balance                       # 200 worlds per strategy, ~6s
npm run balance -- --runs=500         # audit scale, ~15s
npm run balance -- --purgePeriod=15   # any lobby parameter can be overridden
```

Run it before and after a rule change. `npm test` pins current behaviour with
golden digests, so an intentional rule change will fail it — update the golden
values in the same commit, and the diff then records that the game changed.

## Extending the game

### UI/UX changes

- **Layout or styling:** Structure lives in the components under `src/components/`; presentation in `src/styles.css`. The dev server hot-reloads, so iterate in place.
- **HUD/controls:** Lobby knobs are a table at the top of `src/components/Lobby.tsx` — a field's label, bounds and default are declared once and drive both the markup and the parsing. Add a row to add a knob.
- **Canvas visuals:** Update `src/rendering.js` for node/edge drawing and `src/layout.js` if you need different positioning heuristics. Both run outside React; `src/components/NetworkCanvas.tsx` owns the loop.

### Story and tone

All player-facing text lives in `src/narrative.ts`, so wording can be reworked
without opening the engine. Keep each entry's name and parameters — the engine
calls them by name.

- **Job titles:** `JOBS`, grouped by caste.
- **Prompts/logging:** `NARRATIVE` — intro lines, the daily beat, alliance and shock wording.
- **Endings:** `NARRATIVE.endings`. Which ending fires is a rule (`checkEndgame` in `engine.ts`); how it reads is text.
- **Caste behaviour:** caste names and their shock/connection rules stay in `src/engine.ts` (`CASTE_LIST`, `CASTE_SHOCK_RULES`) — those are mechanics, not copy.

### Mechanics & systems

- **Spawn dynamics:** Adjust spawn probabilities and connection bias by editing the caste weights and `makeProb` entries in `engine.ts`.
- **Shock diffusion:** Tune hop distance and deltas in `CASTE_SHOCK_RULES`, or alter propagation in `applyShock`/`bfsWithin` (engine).
- **Purges:** Change thresholds/phases in `determinePurgePhase` and the median/percentile planners in `engine.ts`.
- **Analytics:** `src/analytics.js` collects degree, clustering, density, and purge statistics each tick; extend it to capture new mechanics and expose via `charts.js`.

## Contribution tips

- Keep the simulation reproducible: draw randomness from `state.rng` (`next`, `int`, `pick`) and never call `Math.random` inside the engine. `npm test` fails if the engine touches it. Presentation-only randomness, like the canvas jitter in `src/layout.js`, is exempt and must stay out of the simulation stream.
- Maintain single-source parameters: a lobby knob is one row in the `FIELDS` table in `src/components/Lobby.tsx`, which feeds both the markup and the parsing. Do not spell a bound out twice.
- Keep React out of `src/engine/`. If the UI needs something from the simulation, add it to `src/engine-adapter.ts`. The engine may notify observers (`subscribe`) but must never learn what they are.
- Favor small, composable helpers in `engine/engine.ts` rather than deep conditionals; most rules operate on sets of nodes or weighted choices.
- Test fast: the dev server hot-reloads on save. For deeper debugging, log snapshots from `engine/engine.ts`, or subscribe to the engine from a scratch script — no browser required.

## Exporting runs

- Use **Download CSV** to export per-step analytics (`network_analytics.csv`).
- Use **Download Charts** to save a composite PNG of the chart region for sharing.

## License

This project is licensed under the [MIT License](LICENSE).
