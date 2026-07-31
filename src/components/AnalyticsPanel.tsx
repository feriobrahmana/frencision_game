import { useEffect, useRef } from 'react';
import { createCharts } from '../charts.js';
import { createAnalyticsStore } from '../analytics.js';
import { engine } from '../engine-adapter.ts';

const CHARTS = [
  ['avgDeg', 'Avg Degree'],
  ['density', 'Density'],
  ['cluster', 'Clustering'],
  ['gini', 'Gini'],
  ['affected', 'Shock Affected'],
  ['purged', 'Purged'],
] as const;

type ChartKey = (typeof CHARTS)[number][0];

interface AnalyticsPanelProps {
  version: number;
  day: number;
}

/**
 * Measurement, not gameplay: the store samples the graph once per engine update
 * and the charts redraw from the accumulated series. Like the graph view, the
 * charts are canvases behind refs — React owns the panel, not the pixels.
 *
 * The store is created on mount, which is also when a run begins, so a new run
 * always starts from an empty series without anyone having to remember to reset.
 */
export function AnalyticsPanel({ version, day }: AnalyticsPanelProps) {
  const canvasRefs = useRef<Partial<Record<ChartKey, HTMLCanvasElement | null>>>({});
  const chartsRef = useRef<ReturnType<typeof createCharts> | null>(null);
  const storeRef = useRef<ReturnType<typeof createAnalyticsStore> | null>(null);

  useEffect(() => {
    const charts = createCharts(canvasRefs.current);
    chartsRef.current = charts;
    storeRef.current = createAnalyticsStore((data: unknown) => charts.draw(data));

    return () => {
      chartsRef.current = null;
      storeRef.current = null;
    };
  }, []);

  useEffect(() => {
    storeRef.current?.measure(engine.getRawState().graph, day);
  }, [version, day]);

  const downloadCSV = () => {
    const store = storeRef.current;
    if (!store) return;
    const blob = new Blob([store.toCSV()], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'network-analytics.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="analytics-panel">
      <div className="analytics-header">
        <span className="analytics-title">Network Analytics</span>
        <button
          type="button"
          className="btn-icon px-2 py-1 text-[11px]"
          title="Download CSV"
          onClick={downloadCSV}
        >
          ↓ CSV
        </button>
        <button
          type="button"
          className="btn-icon px-2 py-1 text-[11px]"
          title="Download Charts"
          onClick={() => chartsRef.current?.downloadPNG()}
        >
          ↓ PNG
        </button>
      </div>
      <div className="analytics-charts">
        {CHARTS.map(([key, label]) => (
          <div className="chart-item" key={key}>
            <canvas
              ref={(element) => {
                canvasRefs.current[key] = element;
              }}
            />
            <span>{label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
