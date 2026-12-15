import { useEffect, useState } from 'react';
import { userService, type PendingUser } from '../services/userService';
import { errorMessage } from '../utils/marathon';

const sentLabel = (iso: string | null) => {
  if (!iso) return 'Nessuna mail registrata';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Nessuna mail registrata';
  return `Ultima mail: ${date.toLocaleString('it-IT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}`;
};

const accounts = (n: number) => (n === 1 ? '1 account' : `${n} account`);

type Action = 'activate' | 'delete';

const PendingUsers = ({ onActivated, onDeleted }: { onActivated: (count: number) => void; onDeleted: (count: number) => void }) => {
  const [users, setUsers] = useState<PendingUser[] | null>(null);
  const [confirming, setConfirming] = useState<{ id: number; action: Action } | null>(null);
  const [busy, setBusy] = useState<number | null>(null);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [bulkConfirm, setBulkConfirm] = useState<Action | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  useEffect(() => {
    userService.getPendingUsers().then(setUsers).catch(() => setUsers([]));
  }, []);

  const dropUsers = (ids: number[]) => {
    setUsers(list => (list ?? []).filter(u => !ids.includes(u.id)));
    setSelected(prev => {
      const next = new Set(prev);
      ids.forEach(id => next.delete(id));
      return next;
    });
  };

  const activate = async (user: PendingUser) => {
    setBusy(user.id);
    setError(null);
    setDone(null);
    try {
      await userService.activatePendingUser(user.id);
      dropUsers([user.id]);
      setDone(`${user.email} è stato attivato: ora può accedere con la sua password.`);
      onActivated(1);
    } catch (e) {
      setError(errorMessage(e, 'Attivazione non riuscita. Riprova.'));
    } finally {
      setBusy(null);
      setConfirming(null);
    }
  };

  const remove = async (user: PendingUser) => {
    setBusy(user.id);
    setError(null);
    setDone(null);
    try {
      await userService.deletePendingUser(user.id);
      dropUsers([user.id]);
      setDone(`La richiesta di ${user.email} è stata cancellata: con quell'indirizzo ci si può registrare di nuovo.`);
      onDeleted(1);
    } catch (e) {
      setError(errorMessage(e, 'Cancellazione non riuscita. Riprova.'));
    } finally {
      setBusy(null);
      setConfirming(null);
    }
  };

  // Azione su tutte le richieste selezionate in una sola chiamata
  const runBulk = async (action: Action) => {
    const ids = [...selected];
    if (!ids.length) return;
    setBulkBusy(true);
    setError(null);
    setDone(null);
    try {
      if (action === 'activate') {
        const count = await userService.activatePendingUsers(ids);
        setDone(`${accounts(count)} ${count === 1 ? 'attivato' : 'attivati'}: ora possono accedere con la loro password.`);
        onActivated(count);
      } else {
        const count = await userService.deletePendingUsers(ids);
        setDone(`${count === 1 ? 'Cancellata 1 richiesta' : `Cancellate ${count} richieste`}: con quegli indirizzi ci si può registrare di nuovo.`);
        onDeleted(count);
      }
      dropUsers(ids);
    } catch (e) {
      setError(errorMessage(e, action === 'activate' ? 'Attivazione non riuscita. Riprova.' : 'Cancellazione non riuscita. Riprova.'));
      userService.getPendingUsers().then(list => {
        setUsers(list);
        setSelected(prev => new Set(list.filter(u => prev.has(u.id)).map(u => u.id)));
      }).catch(() => {});
    } finally {
      setBulkBusy(false);
      setBulkConfirm(null);
    }
  };

  const ask = (id: number, action: Action) => {
    setConfirming({ id, action });
    setBulkConfirm(null);
    setDone(null);
    setError(null);
  };

  const toggleOne = (id: number) => {
    setBulkConfirm(null);
    setSelected(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  if (users === null) return null;

  const allSelected = users.length > 0 && users.every(u => selected.has(u.id));
  const toggleAll = () => {
    setBulkConfirm(null);
    setSelected(allSelected ? new Set() : new Set(users.map(u => u.id)));
  };
  const working = busy !== null || bulkBusy;
  const count = selected.size;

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

          <div className={`pending-bulk ${count ? 'has-selection' : ''}`}>
            <label className="check-row pending-select-all">
              <input type="checkbox" checked={allSelected} onChange={toggleAll} disabled={working} />
              <span className="check-box" aria-hidden="true" />
              <span>{allSelected ? 'Deseleziona tutti' : `Seleziona tutti (${users.length})`}</span>
            </label>
            {count > 0 && (
              <div className="pending-bulk-actions">
                {bulkConfirm ? (
                  <>
                    <span className="pending-question">
                      {bulkConfirm === 'delete' ? `Cancellare le richieste di ${accounts(count)}?` : `Attivare ${accounts(count)}?`}
                    </span>
                    <button
                      type="button"
                      className={`btn-marvel btn-inline ${bulkConfirm === 'delete' ? 'is-danger' : ''}`}
                      onClick={() => runBulk(bulkConfirm)}
                      disabled={working}
                    >
                      {bulkBusy ? (bulkConfirm === 'delete' ? 'Cancello…' : 'Attivo…') : (bulkConfirm === 'delete' ? 'Sì, cancella' : 'Sì, attiva')}
                    </button>
                    <button type="button" className="btn-chip" onClick={() => setBulkConfirm(null)} disabled={working}>Annulla</button>
                  </>
                ) : (
                  <>
                    <span className="pending-count">{count} {count === 1 ? 'selezionato' : 'selezionati'}</span>
                    <button type="button" className="btn-chip" onClick={() => { setConfirming(null); setBulkConfirm('activate'); }} disabled={working}>Attiva selezionati</button>
                    <button type="button" className="btn-chip pending-trash" onClick={() => { setConfirming(null); setBulkConfirm('delete'); }} disabled={working}>
                      <span aria-hidden="true">🗑️</span> Cancella selezionati
                    </button>
                  </>
                )}
              </div>
            )}
          </div>

          <ul className="pending-list">
            {users.map(u => (
              <li key={u.id} className={`pending-row ${selected.has(u.id) ? 'is-selected' : ''}`}>
                <label className="check-row pending-check">
                  <input type="checkbox" checked={selected.has(u.id)} onChange={() => toggleOne(u.id)} disabled={working} />
                  <span className="check-box" aria-hidden="true" />
                  <span className="visually-hidden">Seleziona {u.email}</span>
                </label>
                <div className="pending-info">
                  <span className="pending-name">{u.name} {u.surname}</span>
                  <span className="pending-email">{u.email}</span>
                  {!u.knownDomain && <span className="pending-warning">⚠ Dominio poco comune: verifica che non ci sia un errore di battitura</span>}
                  <span className="pending-sent">{sentLabel(u.lastMailAt)}</span>
                </div>
                <div className="pending-actions">
                  {confirming?.id === u.id ? (
                    <>
                      <span className="pending-question">{confirming.action === 'delete' ? 'Cancellare la richiesta?' : 'Attivare questo account?'}</span>
                      <button
                        type="button"
                        className={`btn-marvel btn-inline ${confirming.action === 'delete' ? 'is-danger' : ''}`}
                        onClick={() => (confirming.action === 'delete' ? remove(u) : activate(u))}
                        disabled={working}
                      >
                        {busy === u.id ? (confirming.action === 'delete' ? 'Cancello…' : 'Attivo…') : (confirming.action === 'delete' ? 'Sì, cancella' : 'Sì, attiva')}
                      </button>
                      <button type="button" className="btn-chip" onClick={() => setConfirming(null)} disabled={working}>Annulla</button>
                    </>
                  ) : (
                    <>
                      <button type="button" className="btn-chip" onClick={() => ask(u.id, 'activate')} disabled={working}>Attiva</button>
                      <button
                        type="button"
                        className="btn-chip pending-trash"
                        onClick={() => ask(u.id, 'delete')}
                        disabled={working}
                        aria-label={`Cancella la richiesta di ${u.email}`}
                        title="Cancella la richiesta"
                      ><span aria-hidden="true">🗑️</span></button>
                    </>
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
