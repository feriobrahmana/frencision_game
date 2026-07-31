import { useRef } from 'react';
import { clamp, type Params, type StartParams } from '../engine/index.ts';
import { Button } from './ui/button.tsx';
import { ThemeToggle } from './ThemeToggle.tsx';
import type { Theme } from '../hooks/useTheme.ts';

/**
 * The lobby's knobs, as data. app.js spelled each of these out twice — once as
 * markup and once inside readParams — so a bound could be changed in one place
 * and not the other. One table, two consumers.
 */
interface NumericField {
  name: keyof Params;
  label: string;
  hint: string;
  title: string;
  min: number;
  max: number;
  fallback: number;
}

const FIELDS: readonly NumericField[] = [
  {
    name: 'zMax',
    label: 'Newcomers / Day',
    hint: 'Chaos Factor',
    title: 'Maximum number of new nodes entering the network each day. Higher means more chaos and opportunity.',
    min: 0,
    max: 10,
    fallback: 5,
  },
  {
    name: 'edgesPerNode',
    label: 'Initial Connections',
    hint: 'Network Density',
    title: 'How many existing nodes each newcomer connects to instantly.',
    min: 0,
    max: 5,
    fallback: 2,
  },
  {
    name: 'pickPeriod',
    label: 'Invitation Frequency',
    hint: 'Days between picks',
    title: 'How often you can spend budget to invite a new friend.',
    min: 1,
    max: 20,
    fallback: 7,
  },
  {
    name: 'shockPeriod',
    label: 'Volatility',
    hint: 'Days between shocks',
    title: 'How often random events (good or bad) ripple through the network.',
    min: 2,
    max: 30,
    fallback: 3,
  },
  {
    name: 'purgePeriod',
    label: 'Purge Frequency',
    hint: 'Days between purges',
    title: 'The Judgment Day. Nodes below the threshold are removed.',
    min: 2,
    max: 30,
    fallback: 10,
  },
  {
    name: 'budgetMax',
    label: 'Social Battery',
    hint: 'Max Invites',
    title: 'Total number of connections you can initiate in a lifetime.',
    min: 0,
    max: 50,
    fallback: 10,
  },
];

const HINT_CLASS = 'mt-1 block text-[10px] normal-case text-[color:var(--text-dim)]';

/** Pairs, to match the two-column .config-group rows. */
function inPairs<T>(items: readonly T[]): T[][] {
  const rows: T[][] = [];
  for (let i = 0; i < items.length; i += 2) rows.push(items.slice(i, i + 2));
  return rows;
}

function readParams(form: HTMLFormElement): StartParams {
  const data = new FormData(form);
  const params: StartParams = {};

  for (const field of FIELDS) {
    const parsed = Number.parseInt(String(data.get(field.name) ?? ''), 10);
    // A blank or unparseable box falls back rather than failing: the lobby is
    // a set of dials, not a validated form.
    params[field.name] = Number.isNaN(parsed)
      ? field.fallback
      : clamp(parsed, field.min, field.max);
  }

  // Blank means "pick a fresh seed" — the engine reports whichever it used.
  const seed = String(data.get('seed') ?? '').trim();
  if (seed) params.seed = seed;

  return params;
}

interface LobbyProps {
  theme: Theme;
  onToggleTheme: () => void;
  onShowTutorial: () => void;
  onStart: (params: StartParams) => void;
}

export function Lobby({ theme, onToggleTheme, onShowTutorial, onStart }: LobbyProps) {
  const formRef = useRef<HTMLFormElement>(null);

  const handleStart = () => {
    if (formRef.current) onStart(readParams(formRef.current));
  };

  return (
    <section className="view-lobby">
      <div className="lobby-card">
        <header className="lobby-header">
          <div className="mb-2 flex items-center justify-center gap-3">
            <h1 className="m-0">Conquer Your Social Network</h1>
            <ThemeToggle
              theme={theme}
              onToggle={onToggleTheme}
              style={{
                background: 'var(--bg-surface)',
                padding: '4px 8px',
                borderRadius: 'var(--radius-sm)',
                fontSize: 16,
              }}
            />
          </div>
          <p>
            Power is proximity. Influence is survival.
            <br />
            Build your network before they build their case against you.
          </p>
        </header>

        <div className="lobby-intro mb-6 border-b border-[color:var(--bg-surface)] pb-5 text-[13px] leading-relaxed text-[color:var(--text-dim)]">
          <strong>The Goal:</strong> Outlast 13 Purges. The Council eliminates those whose influence
          has decayed. Your job is to not be one of them — and to decide who is.
          <br />
          <br />
          <strong>How it Works:</strong>
          <ul className="my-2 pl-[18px]">
            <li>
              <strong>Influence (Score):</strong> Your political capital. It shifts with every Shock
              that moves through the network. Let it collapse and the Purge takes you.
            </li>
            <li>
              <strong>Castes:</strong> The network is stratified. Who you know defines your class.
              The Privileged hold power and expose you to its violence. The Stable keep the machine
              running. The Poor are the first to go.
            </li>
            <li>
              <strong>Alliances:</strong> Your Social Battery is a finite war chest. Every invitation
              is a political calculation — spend it on those who elevate you, shield you, or isolate
              your rivals.
            </li>
          </ul>
        </div>

        <form ref={formRef} className="config-grid" autoComplete="off">
          {inPairs(FIELDS).map((row) => (
            <div className="config-group" key={row[0].name}>
              {row.map((field) => (
                <label key={field.name} title={field.title}>
                  <span>{field.label}</span>
                  <input
                    type="number"
                    name={field.name}
                    min={field.min}
                    max={field.max}
                    defaultValue={field.fallback}
                  />
                  <small className={HINT_CLASS}>{field.hint}</small>
                </label>
              ))}
            </div>
          ))}

          <div className="config-group">
            <label
              title="Reuse a seed to replay the exact same run. Leave blank for a fresh one."
              style={{ gridColumn: '1 / -1' }}
            >
              <span>Seed</span>
              <input type="text" name="seed" placeholder="blank = random" autoComplete="off" />
              <small className={HINT_CLASS}>Same seed + same settings = identical run</small>
            </label>
          </div>

          <div className="form-actions flex gap-3">
            <Button
              unstyled
              type="button"
              className="btn btn-xl flex-1 bg-[color:var(--bg-surface)] text-[color:var(--text-main)]"
              onClick={onShowTutorial}
            >
              How to Play
            </Button>
            <Button
              unstyled
              type="button"
              className="btn btn-xl btn-primary flex-[2]"
              onClick={handleStart}
            >
              Initialize Network
            </Button>
          </div>
        </form>
      </div>
    </section>
  );
}
