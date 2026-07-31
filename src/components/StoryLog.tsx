import { useEffect, useRef } from 'react';

/**
 * The log is plain strings, so its emphasis is inferred from wording. Ordered:
 * the first group that matches wins, exactly as the if/else chain it replaces.
 *
 * This is narrative text matching narrative text, which is fragile by nature —
 * rewording a line in narrative.ts can silently change its colour. It survives
 * the migration unchanged rather than being quietly redesigned; giving the
 * engine's events a real tag belongs with the Phase 2 work on rules.
 */
const LOG_STYLES: ReadonlyArray<{ className: string; markers: readonly string[] }> = [
  {
    className: 'danger',
    markers: ['Purge', 'eliminated', 'Eliminated', 'Council took', 'Erased'],
  },
  {
    className: 'shock',
    markers: ['fallout', 'blast radius', 'tremor', 'wave', 'surge of influence'],
  },
  { className: 'success', markers: ['alliance', 'sought', 'accepted'] },
  { className: 'highlight', markers: ['Day ', 'machinery'] },
];

function entryClass(line: string): string {
  const match = LOG_STYLES.find((style) => style.markers.some((marker) => line.includes(marker)));
  return match ? `log-entry ${match.className}` : 'log-entry';
}

export function StoryLog({ events }: { events: readonly string[] }) {
  const containerRef = useRef<HTMLDivElement>(null);

  // Follow the tail. Runs after paint, so scrollHeight already includes the
  // lines this update added.
  useEffect(() => {
    const container = containerRef.current;
    if (container) container.scrollTop = container.scrollHeight;
  }, [events]);

  return (
    <div className="log-container" ref={containerRef}>
      <div className="log-feed">
        {events.map((line, index) => (
          // The log is append-only, so a line's position is its identity.
          // eslint-disable-next-line react/no-array-index-key
          <div className={entryClass(line)} key={index}>
            {line}
          </div>
        ))}
      </div>
    </div>
  );
}
