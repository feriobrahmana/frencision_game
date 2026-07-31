import { useEffect, useState, type ReactNode } from 'react';
import { Dialog, DialogContent, DialogTitle } from './ui/dialog.tsx';
import { Button } from './ui/button.tsx';

interface Slide {
  icon: string;
  title: string;
  body: ReactNode;
}

const SLIDES: readonly Slide[] = [
  {
    icon: '✕',
    title: 'The System Purges the Weak',
    body: (
      <>
        <p>
          Power is not given. It is survived. The Network runs 13 Purges — each one a culling of
          those whose influence has decayed too far. The bottom is erased. The top endures.
        </p>
        <p>
          Your <strong>score</strong> is your political capital. Let it rot and you are forgotten.
          Grow it and you become untouchable.
        </p>
      </>
    ),
  },
  {
    icon: '⬢ ■ ●',
    title: 'Know Who Holds the Power',
    body: (
      <>
        <p>The Network is stratified. Who you know determines who you are:</p>
        <ul>
          <li>
            <strong>⬢ The Privileged</strong> — They control the levers. Align with them and rise.
            Cross them and fall hard.
          </li>
          <li>
            <strong>■ The Stable</strong> — The machinery that keeps it all running. Reliable,
            forgettable, survivable.
          </li>
          <li>
            <strong>● The Poor</strong> — Isolated, expendable, loud in numbers but weak alone.
          </li>
        </ul>
        <p>Your class is not fixed. It is negotiated — by every alliance you make or break.</p>
      </>
    ),
  },
  {
    icon: '⚡',
    title: 'Shockwaves Reshape Everything',
    body: (
      <>
        <p>
          No one rises or falls alone. A scandal at the top cascades down. A collapse at the bottom
          ripples outward. <strong>Shocks</strong> are the political events that move scores across
          the network — and you feel every one your connections feel.
        </p>
        <p>
          The Privileged send devastation far and deep. The Poor send tremors wide but faint. Every
          connection you hold is exposure — and leverage.
        </p>
      </>
    ),
  },
  {
    icon: '⊕',
    title: 'Build Your Coalition',
    body: (
      <>
        <p>
          Your <strong>Social Battery</strong> is finite. Every invitation is a political move. Spend
          it on those who elevate your standing, shield you from shocks, or drag your enemies down by
          proximity.
        </p>
        <p>
          Others will also court you. Let the right ones in. The Network rewards those who choose
          their allies before the next Purge — not after.
        </p>
      </>
    ),
  },
];

interface TutorialProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Uses shadcn's Dialog rather than the hand-rolled overlay it replaces. The
 * old one closed on backdrop click and nothing else — no Escape key, no focus
 * trap, no aria wiring. That is the kind of thing a component library is
 * actually for; the slide deck itself stays hand-written.
 */
export function Tutorial({ open, onOpenChange }: TutorialProps) {
  const [index, setIndex] = useState(0);

  // Reopening starts from the top, matching the old openTutorial().
  useEffect(() => {
    if (open) setIndex(0);
  }, [open]);

  const slide = SLIDES[index];
  const isLast = index === SLIDES.length - 1;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="tutorial-card" showCloseButton={false}>
        <div className="tutorial-content">
          <div className="tutorial-slide">
            <div className="tut-icon">{slide.icon}</div>
            <DialogTitle asChild>
              <h2>{slide.title}</h2>
            </DialogTitle>
            {slide.body}
          </div>
        </div>

        <div className="tutorial-footer">
          <Button
            unstyled
            type="button"
            className="btn tutorial-nav-btn"
            disabled={index === 0}
            onClick={() => setIndex((i) => Math.max(0, i - 1))}
          >
            ← Back
          </Button>
          <div className="tutorial-dots">
            {SLIDES.map((s, i) => (
              <span key={s.title} className={i === index ? 'tut-dot active' : 'tut-dot'} />
            ))}
          </div>
          <Button
            unstyled
            type="button"
            className="btn btn-primary tutorial-nav-btn"
            onClick={() => (isLast ? onOpenChange(false) : setIndex((i) => i + 1))}
          >
            {isLast ? 'Got it!' : 'Next →'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
