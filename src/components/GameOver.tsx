import { Button } from './ui/button.tsx';

interface GameOverProps {
  title: string;
  body: string;
  stats: string;
  onRestart: () => void;
}

export function GameOver({ title, body, stats, onRestart }: GameOverProps) {
  return (
    <section className="view-lobby">
      <div className="lobby-card text-center">
        <header className="lobby-header">
          <h1 className="text-[color:var(--accent)]">{title}</h1>
          <p className="mb-6 text-base">{body}</p>
        </header>

        <div className="lobby-intro mb-8 rounded-[var(--radius-md)] bg-[color:var(--bg-dark)] p-5 text-left">
          <strong className="mb-2 block text-xs uppercase tracking-wide text-[color:var(--text-muted)]">
            Network Analysis
          </strong>
          <div className="font-mono text-[13px] text-[color:var(--text-main)]">{stats}</div>
        </div>

        <div className="form-actions">
          <Button unstyled type="button" className="btn btn-xl btn-primary" onClick={onRestart}>
            Initialize New Run
          </Button>
        </div>
      </div>
    </section>
  );
}
