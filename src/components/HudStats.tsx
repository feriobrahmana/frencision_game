import type { Snapshot } from '../engine/index.ts';

export function HudStats({ snapshot }: { snapshot: Snapshot }) {
  const stats: ReadonlyArray<[string, string | number]> = [
    ['DAY', snapshot.day],
    ['SCORE', snapshot.youScore.toFixed(1)],
    ['BUDGET', snapshot.friendBudget],
    ['CASTE', snapshot.youCaste],
    ['NEXT PURGE', `${snapshot.daysUntilPurge}d`],
    ['SIZE', snapshot.totalNodes],
  ];

  return (
    <div className="hud-stats">
      {stats.map(([label, value]) => (
        <div className="hud-stat-item" key={label}>
          <span>{label}</span>
          <strong>{value}</strong>
        </div>
      ))}
    </div>
  );
}
