import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

interface SeenCircleProps {
  count: number;                       // volte in cui è stato visto (0 = non visto)
  onMarkSeen: () => void;              // da non visto a visto
  onUnmark: () => void;                // torna non visto (azzera anche le visioni in più)
  onRewatch: (delta: 1 | -1) => void;  // una visione in più o in meno
  large?: boolean;
  subject?: string;                    // "il film", "la serie", "l'episodio"
  feminine?: boolean;                  // "rivista", "non vista" (serie, fase)
  // Per usarlo su un altro pulsante (es. presa visione della fase): classi, stile e contenuto propri
  className?: string;
  style?: CSSProperties;
  disabled?: boolean;
  markLabel?: string;                  // etichetta quando non è ancora visto
  unmarkHint?: string;                 // sotto "Segna come non visto"
  children?: ReactNode;                // contenuto del pulsante quando non compare il numero
}

const times = (n: number) => (n === 1 ? '1 volta' : `${n} volte`);

// "x2", "x15", "x100": il testo si stringe dentro al cerchio qualunque sia la sua misura
const SeenCount = ({ count }: { count: number }) => {
  const text = `x${count > 999 ? '999+' : count}`;
  const fontSize = text.length <= 2 ? 50 : text.length === 3 ? 42 : text.length === 4 ? 36 : 32;
  const textLength = text.length <= 2 ? undefined : Math.min(76, 44 + text.length * 7);
  return (
    <svg className="seen-count" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      <text
        x="50"
        y="52"
        textAnchor="middle"
        dominantBaseline="middle"
        fontSize={fontSize}
        textLength={textLength}
        lengthAdjust={textLength ? 'spacingAndGlyphs' : undefined}
      >{text}</text>
    </svg>
  );
};

// Cerchio "visto": al primo tocco segna come visto; se è già visto chiede se l'hai rivisto o se va tolto
const SeenCircle = ({
  count, onMarkSeen, onUnmark, onRewatch, large = false, subject = 'il titolo', feminine = false,
  className, style, disabled = false, markLabel = 'Segna come visto', unmarkHint, children
}: SeenCircleProps) => {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const seen = count > 0;
  const end = feminine ? 'a' : 'o';

  // Menu sotto il cerchio (o sopra, se in fondo allo schermo), sempre dentro la finestra
  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const button = buttonRef.current;
      const menu = menuRef.current;
      if (!button || !menu) return;
      const rect = button.getBoundingClientRect();
      const margin = 8;
      const width = menu.offsetWidth;
      const height = menu.offsetHeight;
      const left = Math.max(margin, Math.min(rect.right - width, window.innerWidth - width - margin));
      const below = rect.bottom + margin;
      const top = below + height > window.innerHeight - margin && rect.top - height - margin >= margin
        ? rect.top - height - margin
        : Math.max(margin, Math.min(below, window.innerHeight - height - margin));
      menu.style.left = `${left}px`;
      menu.style.top = `${top}px`;
      menu.style.visibility = 'visible';
    };
    place();
    menuRef.current?.querySelector<HTMLButtonElement>('button')?.focus({ preventScroll: true });
    window.addEventListener('resize', place);
    return () => window.removeEventListener('resize', place);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    const onPointer = (e: PointerEvent) => {
      const target = e.target as Node;
      if (menuRef.current?.contains(target) || buttonRef.current?.contains(target)) return;
      close();
    };
    // Esc chiude solo il menu (non la scheda); le frecce non cambiano titolo mentre è aperto
    const onKey = (e: KeyboardEvent) => {
      if (!['Escape', 'ArrowLeft', 'ArrowRight'].includes(e.key)) return;
      e.stopPropagation();
      if (e.key === 'Escape') {
        close();
        buttonRef.current?.focus();
      }
    };
    const onScroll = (e: Event) => {
      if (menuRef.current?.contains(e.target as Node)) return;
      close();
    };
    document.addEventListener('pointerdown', onPointer);
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('scroll', onScroll, true);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('scroll', onScroll, true);
    };
  }, [open]);

  const click = () => {
    if (seen) setOpen(v => !v);
    else onMarkSeen();
  };

  const choose = (action: () => void) => {
    setOpen(false);
    action();
  };

  const label = seen
    ? `Vist${end} ${times(count)}: segna come rivist${end} o come non vist${end}`
    : markLabel;

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className={`${className ?? `seen-circle ${large ? 'seen-circle-lg' : ''}`} ${seen ? 'active' : ''} ${count > 1 ? 'has-count' : ''}`}
        style={style}
        disabled={disabled}
        onClick={click}
        aria-pressed={seen}
        aria-haspopup={seen ? 'menu' : undefined}
        aria-expanded={seen ? open : undefined}
        aria-label={label}
        title={seen ? `Vist${end} ${times(count)}` : markLabel}
      >
        {count > 1 ? <SeenCount count={count} /> : children}
      </button>

      {open && createPortal(
        <div ref={menuRef} className="seen-menu" role="menu" aria-label={`Hai visto ${subject} ${times(count)}`} style={{ visibility: 'hidden' }}>
          <p className="seen-menu-title">Hai visto {subject} <strong>{times(count)}</strong></p>
          <button type="button" role="menuitem" className="seen-menu-item is-primary" onClick={() => choose(() => onRewatch(1))}>
            <span className="seen-menu-icon" aria-hidden="true">↻</span>
            <span>L'ho rivist{end} <small>diventa x{count + 1}</small></span>
          </button>
          {count > 1 && (
            <button type="button" role="menuitem" className="seen-menu-item" onClick={() => choose(() => onRewatch(-1))}>
              <span className="seen-menu-icon" aria-hidden="true">−</span>
              <span>Una visione in meno <small>{count - 1 > 1 ? `torna x${count - 1}` : `vist${end} una volta`}</small></span>
            </button>
          )}
          <button type="button" role="menuitem" className="seen-menu-item is-danger" onClick={() => choose(onUnmark)}>
            <span className="seen-menu-icon" aria-hidden="true">✕</span>
            <span>Segna come non vist{end} <small>{unmarkHint ?? (count > 1 ? 'azzera anche le visioni' : 'toglie il visto')}</small></span>
          </button>
        </div>,
        document.body
      )}
    </>
  );
};

export default SeenCircle;
