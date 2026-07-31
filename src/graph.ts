// Pure data structure: no randomness lives here. Callers decide what a node
// looks like, so the graph never draws from the simulation's RNG stream.
//
// Edges are stored twice, on purpose:
//   - `edges`: a Set of "u-v" keys. Canonical membership and iteration order,
//     read directly by the renderer, the layout solver and analytics.
//   - `adj`:   id -> array of neighbour ids. An index over the same data, so
//     neighbours(x) is O(degree) instead of a scan over every edge.
//
// Both are maintained together by addEdge/removeNode and must never drift.
// `adj` lists are kept in edge-insertion order, matching the order a scan of
// `edges` would have produced — the simulation consumes randomness in neighbour
// order, so changing that order would change seeded runs.
//
// `category` stays a bare string here rather than the engine's `Caste` union:
// the graph is deliberately ignorant of the rules, and the engine's defensive
// paths for unknown categories are covered by tests that inject one.

/** Named `GraphNode`, not `Node` — the DOM already owns that name. */
export interface GraphNode {
  id: number;
  x: number;
  y: number;
  friendly: number;
  type: string;
  score: number;
  category: string | null;
  job: string | null;
}

/** Everything a caller may supply when spawning a node; the rest is defaulted. */
export interface NodeInit {
  friendly?: number;
  type?: string;
  score?: number;
  category?: string | null;
  job?: string | null;
}

export interface Graph {
  nodes: Map<number, GraphNode>;
  edges: Set<string>;
  adj: Map<number, number[]>;
  nextId: number;
}

const edgeKey = (u: number, v: number): string => (u < v ? `${u}-${v}` : `${v}-${u}`);

export function createGraph(): Graph {
  return {
    nodes: new Map(),
    edges: new Set(),
    adj: new Map(),
    nextId: 0,
  };
}

export function clearGraph(graph: Graph): void {
  graph.nodes.clear();
  graph.edges.clear();
  graph.adj.clear();
  graph.nextId = 0;
}

export function addNode(
  graph: Graph,
  { friendly = 0, type = 'normal', score = 0, category = null, job = null }: NodeInit = {},
): number {
  const id = graph.nextId++;
  graph.nodes.set(id, {
    id,
    x: 0,
    y: 0,
    friendly,
    type,
    score,
    category,
    job,
  });
  graph.adj.set(id, []);
  return id;
}

export function addEdge(graph: Graph, u: number, v: number): boolean {
  if (u === v) return false;
  const key = edgeKey(u, v);
  if (graph.edges.has(key) || !graph.nodes.has(u) || !graph.nodes.has(v)) return false;
  graph.edges.add(key);
  // Both nodes exist, so both have an adjacency list. Asserting rather than
  // guarding is deliberate: a missing list means the two stores have drifted,
  // and that should surface loudly instead of silently dropping the edge.
  graph.adj.get(u)!.push(v);
  graph.adj.get(v)!.push(u);
  return true;
}

export function hasEdge(graph: Graph, u: number, v: number): boolean {
  if (u === v) return false;
  const key = edgeKey(u, v);
  return graph.edges.has(key);
}

export function removeNode(
  graph: Graph,
  id: number,
): { removed: boolean; neighbors: number[] } {
  if (!graph.nodes.has(id)) return { removed: false, neighbors: [] };
  const attached = graph.adj.get(id) ?? [];
  for (const nb of attached) {
    graph.edges.delete(edgeKey(id, nb));
    const nbList = graph.adj.get(nb);
    if (!nbList) continue;
    const at = nbList.indexOf(id);
    if (at !== -1) nbList.splice(at, 1);
  }
  graph.adj.delete(id);
  graph.nodes.delete(id);
  return { removed: true, neighbors: attached };
}

export function neighbors(graph: Graph, id: number): number[] {
  const list = graph.adj.get(id);
  // Copy: callers treat this as their own array, and the graph mutates under
  // them (removeNode splices these lists in place).
  return list ? list.slice() : [];
}

export function edgeEntries(graph: Graph): number[][] {
  return [...graph.edges].map((key) => key.split('-').map(Number));
}
