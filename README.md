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

The engine is TypeScript; the UI layer is still plain JavaScript. Vite resolves
both, so imports name the real file (`./graph.ts`) — Node's type stripping does
not rewrite specifiers, and that is what lets the tests import engine sources
directly with no build.

- `index.html` — Static shell containing the layout, HUD, config form, and log region. Wires DOM IDs used by the client scripts. Also Vite's entry point.
- `src/app.js` — UI controller: reads form parameters, renders the prompt/choices, logs story text, and drives the engine lifecycle.
- `src/engine.ts` — Narrative and rules engine. Manages caste-specific behavior, spawn logic, shock diffusion, purge phases, and prompts for player choices. Exports the public shapes a caller sees: `Snapshot`, `Prompt`, `EngineUpdate`, `GameEngine`.
- `src/state.ts` — Authoritative game state: player node ID, run seed and RNG, timers, and recent events. Home of `Caste`, `Params` and `State`.
- `src/graph.ts` — Minimal undirected graph helpers (nodes/edges, neighbor lookups, connectivity checks). Pure data structure — no randomness, and no knowledge of castes. Keeps an adjacency index alongside the edge set so `neighbors()` is O(degree).
- `src/rng.ts` — Seeded random number generator. Every simulation draw comes from here.
- `src/narrative.ts` — Every string the player reads: job titles, log lines, prompts, endings. Decides nothing; rewrite it without touching the engine.
- `src/rendering.js` & `src/layout.js` — Canvas drawing and node positioning for the live network view.
- `src/analytics.js`, `src/charts.js` — Collect per-step metrics and render lightweight sparklines.
- `src/helpers.ts` — Shared math utilities.
- `src/styles.css` — Visual theme for the layout, buttons, and canvas.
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

- **Layout or styling:** Tweak `index.html` for structure and `src/styles.css` for presentation. The UI is plain HTML + CSS + vanilla JS, so refresh to iterate.
- **HUD/controls:** Add fields to the form in `index.html` and read them in `src/app.js` (update `readParams` and any defaults) to expose new mechanics.
- **Canvas visuals:** Update `src/rendering.js` for node/edge drawing and `src/layout.js` if you need different positioning heuristics.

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
- Maintain single-source parameters: add defaults to the form, propagate them through `readParams`, and store them in state so saves/logs remain consistent.
- Favor small, composable helpers in `engine.ts` rather than deep conditionals; most rules operate on sets of nodes or weighted choices.
- Test fast: the dev server hot-reloads on save. For deeper debugging, log snapshots from `engine.ts` or temporarily expose state via `window` in `app.js`.

## Exporting runs

- Use **Download CSV** to export per-step analytics (`network_analytics.csv`).
- Use **Download Charts** to save a composite PNG of the chart region for sharing.

## License

This project is licensed under the [MIT License](LICENSE).
