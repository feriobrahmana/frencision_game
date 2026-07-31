// Every string the player reads. Nothing here decides anything — the engine owns
// the rules and calls in for wording, never the other way round.
//
// Writers can rework this whole file without opening engine.ts. The one contract
// is the shape: each entry keeps its name and its parameters, because the engine
// calls them by name.
//
// `npm test` pins the current wording through golden digests, so edits here will
// fail the suite on purpose — update the golden values in the same commit and the
// diff records that the text changed.

import type { Caste } from './state.ts';

export const JOBS: Record<Caste, readonly string[]> = {
  'The Privileged': [
    'Minister of Trade',
    'Central Bank Governor',
    'Biotech Tycoon',
    'Shipping Magnate',
    'Defense Contractor Chair',
    'Media Empire Director',
    'Global Real Estate Baron',
    'Venture Capital Overlord',
    'Tech Conglomerate Founder',
    'Oil Dynasty Heir',
  ],
  'The Stable': [
    'Community Doctor',
    'High School Teacher',
    'Civil Rights Lawyer',
    'Bridge Engineer',
    'Local Restaurateur',
    'City Librarian',
    'Nurse Practitioner',
    'Social Worker',
    'Urban Planner',
    'Small Business Owner',
  ],
  'The Poor': [
    'Street Vendor',
    'Alley Mechanic',
    'Night Shift Guard',
    'Waste Sorter',
    'Subway Busker',
    'Day Laborer',
    'Subsistence Farmer',
    'Petty Thief',
    'Sewing Floor Hand',
    'Office Cleaner',
  ],
};

/** Stable name of a purge phase. The engine picks it; this file words it. */
export type PurgePhaseId = 'median' | 'top25' | 'top10';

/** Display wording for each purge phase, keyed by the engine's stable phase id. */
export const PURGE_RULE_LABELS: Record<PurgePhaseId, string> = {
  median: 'median',
  top25: 'top 25%',
  top10: 'top 10%',
};

export function formatCasteName(caste: string | null): string {
  if (!caste) return 'the network';
  return caste.startsWith('The ') ? caste : `the ${caste}`;
}

export const NARRATIVE = {
  // --- Opening ---
  intro: [
    'The network is live. Power moves through it like current — silent, until it strikes.',
    '13 Purges stand between you and the top. The Council eliminates those whose influence has decayed. Do not be among them.',
    'Shocks are the political tremors that reshape scores across the network. Your Caste determines your exposure — and your reach.',
  ],
  seedNotice: (seed: string) => `Seed: ${seed} — reuse it to replay this exact run.`,

  // --- Daily rhythm ---
  dayDivider: '--------------------------',
  dayHeading: (day: number) => `Day ${day}. The machinery turns.`,
  arrivals: (names: string[]) => `New players entered the arena: ${names.join(', ')}.`,
  noArrivals: 'No new arrivals. The factions consolidated in silence.',
  alliancesBrokered: (count: number) => `${count} new alliances were quietly brokered.`,
  noAlliances: 'The factions held their ground. No one reached across today.',
  quietDay: 'The Council held its hand. A quiet day is rarely a safe one.',
  newcomerName: (job: string | null, id: number) => `${job || 'Newcomer'} (#${id})`,

  // --- Alliances ---
  soughtYouOut: (job: string, caste: string | null) =>
    `${job} of ${formatCasteName(caste)} sought you out. A voluntary alliance — the rarest kind.`,
  allianceAccepted: (job: string, caste: string | null, budget: number) =>
    `You extended an alliance to ${job} of ${formatCasteName(caste)}. They accepted. `
    + `Influence budget remaining: ${budget}.`,
  allianceRefused: (id: number) => `Your approach to #${id} was refused. No alliance formed.`,
  pickSkipped: 'You let the window close. Strategic patience — or a missed opportunity. Only the outcome will tell.',

  // --- Prompts ---
  prompt: {
    start: 'Begin the tale',
    continue: 'Continue to next day',
    gameOverTitle: 'Game Over',
    gameOverFallback: 'Game over.',
    optionLabel: (job: string | null, id: number, caste: string | null, score: number) =>
      `${job || `#${id}`} (#${id}) · ${caste} · influence ${score.toFixed(1)}`,
    initialPick: 'Your first move defines your trajectory. Choose someone to stand in your corner.',
    laterPick: 'A seat at the table opens. Choose your next ally — reach is finite, and so is time.',
  },

  // --- Shocks ---
  shock: (
    kind: 'pos' | 'neg',
    caste: string | null,
    job: string | null,
    delta: number,
    hops: number,
    affectedCount: number,
    youHit: boolean,
  ) => {
    let source;
    if (job === 'You') source = 'You';
    else source = job ? `${job} of ${formatCasteName(caste)}` : formatCasteName(caste);
    const mood = kind === 'pos' ? 'a surge of influence' : 'political fallout';
    const scope = hops === 1 ? 'their immediate circle' : `${hops} degrees of the network`;
    const impactLine = youHit
      ? 'You were in the blast radius.'
      : affectedCount === 0
        ? 'The tremor found no one.'
        : `${affectedCount} figures were caught in the wave.`;
    const deltaLabel = delta >= 0 ? `+${delta}` : `${delta}`;
    return `${source} sent ${mood} (${deltaLabel}) across ${scope}. ${impactLine}`;
  },

  // --- Purges ---
  purgeRuleName: (phaseId: PurgePhaseId, threshold: number) =>
    (phaseId === 'median' ? `median ${threshold.toFixed(2)}` : PURGE_RULE_LABELS[phaseId]),
  purge: (count: number, ruleName: string, youRemoved: boolean) => {
    if (count === 0) {
      return 'The Council convened — then stood down. Every faction held enough sway to survive this round '
        + `(${ruleName}).`;
    }
    if (youRemoved) {
      return 'The Purge found you. Your coalition scattered. You are gone from the network.';
    }
    return `${count} figures were eliminated under the ${ruleName} threshold. `
      + 'Power consolidated among those who remain.';
  },

  // --- Endings ---
  endings: {
    purged: {
      reason: 'Eliminated by the Council',
      text: 'The Council took you. Your name will not appear in the final record.',
    },
    erased: {
      reason: 'Erased from the Record',
      text: 'You fell before the final reckoning. Your name was removed from the ledger.',
    },
    supreme: {
      reason: (caste: Caste) => `Supreme Command (${caste})`,
      text: 'Thirteen Purges. When the last one settled, you towered above all who remained. '
        + 'You did not merely survive — you conquered.',
    },
    survivorPrivileged: {
      reason: 'Survivor (Privileged): A Gilded Cage',
      text: 'You endured every Purge and rose to the upper tier — but someone climbed higher. '
        + 'The throne passed to another. Power has a way of humbling even the privileged.',
    },
    survivorStable: {
      reason: 'Survivor (Stable): The Apparatus',
      text: 'You played it steady, stayed in the middle, and kept the machine running around you. '
        + 'Thirteen Purges could not touch you. Unremarkable, perhaps — but alive.',
    },
    survivorPoor: {
      reason: 'Survivor (Poor): Against All Odds',
      text: 'They counted you out at every Purge. You survived each one from the bottom. '
        + 'That kind of endurance is its own form of power.',
    },
  },

  // --- Run summary ---
  friendSummary: {
    none: 'Friends made: 0.',
    entry: (label: string, percent: string) => `${label}: ${percent}%`,
    otherLabel: 'Other',
    full: (total: number, parts: string[]) => `Friends made: ${total}. Caste mix: ${parts.join(', ')}.`,
  },
};
