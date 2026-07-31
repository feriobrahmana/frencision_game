import { neighbors, type State } from '../engine/index.ts';

export function casteIcon(category: string | null): string {
  if (category === 'The Privileged') return '⬢';
  if (category === 'The Stable') return '■';
  return '●';
}

const MAX_LISTED_FRIENDS = 8;

interface NodeTooltipProps {
  state: State;
  nodeId: number;
  x: number;
  y: number;
}

export function NodeTooltip({ state, nodeId, x, y }: NodeTooltipProps) {
  const node = state.graph.nodes.get(nodeId);
  if (!node) return null;

  const friends = neighbors(state.graph, nodeId)
    .map((id) => state.graph.nodes.get(id))
    .filter((n) => n !== undefined)
    .sort((a, b) => b.score - a.score);

  const listed = friends.slice(0, MAX_LISTED_FRIENDS);

  return (
    <div className="node-tooltip" style={{ left: x, top: y }}>
      <h4>
        {casteIcon(node.category)} {node.job || 'Unknown'}
        <span>#{node.id}</span>
      </h4>
      <div className="tooltip-stats">
        <div>
          Caste <strong>{node.category}</strong>
        </div>
        <div>
          Score <strong>{node.score.toFixed(1)}</strong>
        </div>
      </div>
      <div className="friends-list">
        <div className="friends-header">Connections</div>
        {listed.length === 0 ? (
          <div className="friend-item">
            <em>No connections</em>
          </div>
        ) : (
          listed.map((friend) => (
            <div className="friend-item" key={friend.id}>
              <span>
                #{friend.id} {friend.job || 'Unknown'}
              </span>
              <span className="score">{friend.score.toFixed(1)}</span>
            </div>
          ))
        )}
        {friends.length > listed.length && (
          <div className="friend-item justify-center opacity-50">
            + {friends.length - listed.length} more
          </div>
        )}
      </div>
    </div>
  );
}
