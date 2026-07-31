import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { createRenderer } from '../rendering.js';
import { layoutGraph } from '../layout.js';
import { engine } from '../engine-adapter.ts';
import type { PurgedNode } from '../engine/index.ts';
import { NodeTooltip } from './NodeTooltip.tsx';

interface NetworkCanvasProps {
  /** Bumped by the engine on every call; used to spot new purges. */
  version: number;
  purgedNodes: readonly PurgedNode[];
  hoveredId: number | null;
  onHover: (id: number | null) => void;
  pickableIds: ReadonlySet<number>;
  onPick: (id: number) => void;
}

/**
 * The graph view, and the one place in the app where React deliberately does
 * not drive the pixels.
 *
 * The physics and the draw call run on requestAnimationFrame at whatever rate
 * the browser offers, reading the engine's live state object directly. Routing
 * that through React state would mean a full render pass per frame to produce
 * an identical DOM — the canvas element never changes — and would couple the
 * simulation's redraw rate to React's scheduler.
 *
 * So: the canvas element is a ref, the renderer is a ref, the loop handle is a
 * ref, and the only things crossing back into React are the two events a human
 * generates — hovering a node and clicking one.
 */
export function NetworkCanvas({
  version,
  purgedNodes,
  hoveredId,
  onHover,
  pickableIds,
  onPick,
}: NetworkCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<ReturnType<typeof createRenderer> | null>(null);
  const lastGhostedVersion = useRef(version);
  const [tooltipAt, setTooltipAt] = useState<{ x: number; y: number } | null>(null);

  // Mount once per run. The engine's state object is stable for the engine's
  // lifetime and mutated in place, so the loop can hold onto it: reading
  // `state.graph` each frame always sees the current graph, including the fresh
  // one a restart installs.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const state = engine.getRawState();
    const renderer = createRenderer(canvas, state);
    rendererRef.current = renderer;
    renderer.resize();

    let frame = requestAnimationFrame(function tick() {
      // clientWidth/Height, not width/height: physics has to run in the same
      // logical pixels the mouse reports, or hit-testing drifts on HiDPI.
      layoutGraph(state.graph, state.youId, canvas.clientWidth, canvas.clientHeight);
      renderer.draw();
      frame = requestAnimationFrame(tick);
    });

    const handleResize = () => renderer.resize();
    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', handleResize);
      rendererRef.current = null;
    };
  }, []);

  // Hover is React state because the census table and the choice buttons
  // highlight from it too; the renderer just gets told.
  useEffect(() => {
    rendererRef.current?.setHovered(hoveredId);
  }, [hoveredId]);

  // Purge animation. Driven off `version` rather than the array's identity so a
  // re-render with the same update cannot replay the ghosts.
  useEffect(() => {
    if (version === lastGhostedVersion.current) return;
    lastGhostedVersion.current = version;
    if (purgedNodes.length) rendererRef.current?.addGhosts(purgedNodes);
  }, [version, purgedNodes]);

  const handleMouseMove = (event: MouseEvent<HTMLCanvasElement>) => {
    const renderer = rendererRef.current;
    const canvas = canvasRef.current;
    if (!renderer || !canvas) return;

    const rect = canvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    const hitId = renderer.getHitNode(x, y);

    // Only lift state when the answer changes. Mousemove fires far faster than
    // the node under the cursor changes, and every setState here would re-render
    // the census table as well.
    if (hitId !== hoveredId) onHover(hitId);
    setTooltipAt(hitId === null ? null : { x, y });
  };

  const handleMouseLeave = () => {
    onHover(null);
    setTooltipAt(null);
  };

  const handleClick = () => {
    if (hoveredId !== null && pickableIds.has(hoveredId)) onPick(hoveredId);
  };

  const canPickHovered = hoveredId !== null && pickableIds.has(hoveredId);

  return (
    <>
      <canvas
        id="networkCanvas"
        ref={canvasRef}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        onClick={handleClick}
        style={{ cursor: canPickHovered ? 'pointer' : 'default' }}
      />
      {hoveredId !== null && tooltipAt && (
        <NodeTooltip
          state={engine.getRawState()}
          nodeId={hoveredId}
          x={tooltipAt.x}
          y={tooltipAt.y}
        />
      )}
    </>
  );
}
