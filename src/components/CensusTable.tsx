import { useEffect, useMemo, useRef } from 'react';
import { neighbors, type State } from '../engine/index.ts';
import { cn } from '../lib/utils.ts';
import { casteIcon } from './NodeTooltip.tsx';

interface CensusTableProps {
  state: State;
  /** Re-read the mutable graph whenever this moves. */
  version: number;
  hoveredId: number | null;
  onHover: (id: number | null) => void;
}

export function CensusTable({ state, version, hoveredId, onHover }: CensusTableProps) {
  const bodyRef = useRef<HTMLTableSectionElement>(null);

  // `state` is mutated in place by the engine, so its identity never changes —
  // `version` is what says the contents did.
  const rows = useMemo(
    () =>
      [...state.graph.nodes.values()]
        .sort((a, b) => a.id - b.id)
        .map((node) => ({
          id: node.id,
          category: node.category,
          job: node.job,
          score: node.score,
          friendCount: neighbors(state.graph, node.id).length,
        })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state, version],
  );

  const friendsOfHovered = useMemo(
    () => (hoveredId === null ? new Set<number>() : new Set(neighbors(state.graph, hoveredId))),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state, hoveredId, version],
  );

  // Bring the hovered row into view — the point of the census/graph link is
  // that pointing at a node in one shows you the other.
  useEffect(() => {
    if (hoveredId === null) return;
    bodyRef.current
      ?.querySelector(`[data-node-id="${hoveredId}"]`)
      ?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [hoveredId]);

  return (
    <div className="census-panel">
      <table className="census-table">
        <thead>
          <tr>
            <th className="col-id">ID</th>
            <th className="col-caste">Caste</th>
            <th className="col-job">Job</th>
            <th className="col-score">Score</th>
            <th className="col-friends">Friends</th>
          </tr>
        </thead>
        <tbody ref={bodyRef}>
          {rows.map((row) => {
            return (
              <tr
                key={row.id}
                data-node-id={row.id}
                className={cn(
                  row.id === state.youId && 'row-you',
                  row.id === hoveredId && 'row-active',
                  friendsOfHovered.has(row.id) && 'row-friend',
                )}
                onMouseEnter={() => onHover(row.id)}
                onMouseLeave={() => onHover(null)}
              >
                <td className="col-id">#{row.id}</td>
                <td className="col-caste" title={row.category ?? ''}>
                  {casteIcon(row.category)} {(row.category ?? '').replace('The ', '')}
                </td>
                <td className="col-job">{row.job || 'Unknown'}</td>
                <td className="col-score">{row.score.toFixed(1)}</td>
                <td className="col-friends">{row.friendCount}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
