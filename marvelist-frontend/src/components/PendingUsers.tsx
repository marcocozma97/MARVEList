import { useEffect, useState } from 'react';
import { userService, type PendingUser } from '../services/userService';
import { errorMessage } from '../utils/marathon';

const sentLabel = (iso: string | null) => {
  if (!iso) return 'Nessuna mail registrata';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Nessuna mail registrata';
  return `Ultima mail: ${date.toLocaleString('it-IT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}`;
};

const PendingUsers = ({ onActivated }: { onActivated: () => void }) => {
  const [users, setUsers] = useState<PendingUser[] | null>(null);
  const [confirming, setConfirming] = useState<number | null>(null);
  const [busy, setBusy] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  useEffect(() => {
    userService.getPendingUsers().then(setUsers).catch(() => setUsers([]));
  }, []);

  const activate = async (user: PendingUser) => {
    setBusy(user.id);
    setError(null);
    setDone(null);
    try {
      await userService.activatePendingUser(user.id);
      setUsers(list => (list ?? []).filter(u => u.id !== user.id));
      setDone(`${user.email} è stato attivato: ora può accedere con la sua password.`);
      onActivated();
    } catch (e) {
      setError(errorMessage(e, 'Attivazione non riuscita. Riprova.'));
    } finally {
      setBusy(null);
      setConfirming(null);
    }
  };

  if (users === null) return null;

  return (
    <div className="pending-users">
      <h3 className="pending-title">Account in attesa di conferma</h3>
      {done && <div className="form-success" role="status">{done}</div>}
      {error && <div className="form-error" role="alert">{error}</div>}
      {users.length === 0 ? (
        <p className="pending-empty">Nessun account in attesa: tutti hanno confermato la mail.</p>
      ) : (
        <>
          <p className="pending-hint">Prima di attivare un account controlla che l'indirizzo sia scritto bene: se è sbagliato, l'utente non potrà mai ricevere le mail (per esempio per il recupero della password).</p>
          <ul className="pending-list">
            {users.map(u => (
              <li key={u.id} className="pending-row">
                <div className="pending-info">
                  <span className="pending-name">{u.name} {u.surname}</span>
                  <span className="pending-email">{u.email}</span>
                  {!u.knownDomain && <span className="pending-warning">⚠ Dominio poco comune: verifica che non ci sia un errore di battitura</span>}
                  <span className="pending-sent">{sentLabel(u.lastMailAt)}</span>
                </div>
                <div className="pending-actions">
                  {confirming === u.id ? (
                    <>
                      <button type="button" className="btn-marvel btn-inline" onClick={() => activate(u)} disabled={busy !== null}>
                        {busy === u.id ? 'Attivo…' : 'Conferma'}
                      </button>
                      <button type="button" className="btn-chip" onClick={() => setConfirming(null)} disabled={busy !== null}>Annulla</button>
                    </>
                  ) : (
                    <button type="button" className="btn-chip" onClick={() => { setConfirming(u.id); setDone(null); setError(null); }} disabled={busy !== null}>Attiva</button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
};

export default PendingUsers;
