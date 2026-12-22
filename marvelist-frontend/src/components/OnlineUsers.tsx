import { useEffect, useId, useRef, useState } from 'react';
import { onlineText, useOnlineUsers } from '../utils/onlineUsers';

// Pallino verde con il numero di utenti online. Spiega se stesso come il badge del grado:
// da PC passandoci sopra col mouse, da telefono e tablet toccandolo. Si chiude togliendo il mouse, toccando fuori o con Esc
const OnlineUsers = ({ className = '' }: { className?: string }) => {
  const online = useOnlineUsers();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLSpanElement>(null);
  const lastPointer = useRef('mouse');
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (online === null) return null;
  const count = Math.max(1, online);
  const text = onlineText(count);
  const label = count > 1 ? `${text}, te compreso` : text;

  return (
    <span
      ref={wrapRef}
      className={`online-users ${className}`}
      onPointerEnter={(e) => { if (e.pointerType === 'mouse') setOpen(true); }}
      onPointerLeave={(e) => { if (e.pointerType === 'mouse') setOpen(false); }}
    >
      <button
        type="button"
        className="online-users-btn"
        aria-label={label}
        aria-expanded={open}
        aria-controls={panelId}
        onPointerDown={(e) => { lastPointer.current = e.pointerType; }}
        onClick={() => {
          // Col mouse il fumetto è già aperto dal passaggio sopra: il click non lo deve richiudere
          if (lastPointer.current === 'mouse' && open) return;
          setOpen(v => !v);
          lastPointer.current = 'keyboard';
        }}
      >
        <span className="online-users-dot" aria-hidden="true" />
        <span className="online-users-count" aria-hidden="true">{count > 99 ? '99+' : count}</span>
      </button>
      {open && (
        <span id={panelId} className="online-users-popover">
          <span className="online-users-popover-title">{text}</span>
          {count > 1 && <span className="online-users-popover-text">Te compreso. Il numero si aggiorna ogni minuto.</span>}
          {count <= 1 && <span className="online-users-popover-text">Il numero si aggiorna ogni minuto.</span>}
        </span>
      )}
    </span>
  );
};

export default OnlineUsers;
