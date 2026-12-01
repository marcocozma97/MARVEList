import { useEffect, useRef, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import type { RootState } from '../store/store';
import { comicService, type ComicProgressEntry, type ComicState } from '../services/comicService';
import { COMIC_CHARACTERS, COMIC_GROUPS, canSeeComics, comicKey, type ComicCharacter, type ComicEntry } from '../data/comics';
import { errorMessage } from '../utils/marathon';
import { showFullTitle } from '../utils/fullTitle';
import SlowLoader from '../components/SlowLoader';

type ProgressMap = Record<string, ComicProgressEntry>;

const toMap = (state: ComicState): ProgressMap => Object.fromEntries(state.items.map(i => [i.comicKey, i]));

const characterStats = (character: ComicCharacter, progress: ProgressMap) => {
  const entries = character.guide.guida_lettura;
  const read = entries.filter(e => (progress[comicKey(character.id, e)]?.percent ?? 0) >= 100).length;
  return { total: entries.length, read, fraction: entries.length ? read / entries.length : 0 };
};

const groupStats = (characters: ComicCharacter[], progress: ProgressMap) => {
  const all = characters.map(c => characterStats(c, progress));
  const total = all.reduce((sum, s) => sum + s.total, 0);
  const read = all.reduce((sum, s) => sum + s.read, 0);
  return { total, read, fraction: total ? read / total : 0 };
};

const ALL_BADGE = { name: 'Tutti i personaggi', image: null, badge: ['#e62429', '#f2b705'] as [string, string] };

const ComicCard = ({ character, read, total, selected, dimmed, onSelect }: {
  character: ComicCharacter; read: number; total: number; selected: boolean; dimmed: boolean; onSelect: () => void;
}) => {
  const ref = useRef<HTMLButtonElement>(null);

  const onMove = (e: React.PointerEvent) => {
    const el = ref.current;
    if (!el || e.pointerType === 'touch') return;
    const rect = el.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    el.style.setProperty('--tilt-x', `${(-y * 14).toFixed(2)}deg`);
    el.style.setProperty('--tilt-y', `${(x * 18).toFixed(2)}deg`);
    el.style.setProperty('--shine-x', `${((x + 0.5) * 100).toFixed(1)}%`);
    el.style.setProperty('--px', x.toFixed(3));
    el.style.setProperty('--py', y.toFixed(3));
  };
  const onLeave = () => {
    ['--tilt-x', '--tilt-y'].forEach(v => ref.current?.style.setProperty(v, '0deg'));
    ['--px', '--py'].forEach(v => ref.current?.style.setProperty(v, '0'));
  };

  const percent = total ? Math.round((read / total) * 100) : 0;

  return (
    <button
      ref={ref}
      type="button"
      className={`road-card comic-card ${selected ? 'is-selected' : ''} ${dimmed ? 'is-dimmed' : ''}`}
      style={{ '--accent': character.theme.accent, '--accent-rgb': character.theme.accentRgb, '--road-glow': character.theme.glow } as React.CSSProperties}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      onClick={onSelect}
      aria-pressed={selected}
    >
      <span className="road-card-inner">
        <span className="road-card-bg" aria-hidden="true" />
        <img src={character.image} alt={character.guide.personaggio} className="comic-card-cover" draggable={false} />
        <span className="road-card-particles" aria-hidden="true"><i /><i /><i /><i /><i /><i /></span>
        <span className="road-card-shine" aria-hidden="true" />
        <span className="road-card-footer">
          <span className="road-card-kicker">Guida a</span>
          <span className="road-card-title">{character.guide.personaggio}</span>
          <span className="road-card-meta">{total} fumetti · {read} letti · {percent}%</span>
          <span className="road-card-progress"><span style={{ width: `${percent}%` }} /></span>
        </span>
      </span>
      {selected && <span className="road-card-pointer" aria-hidden="true">▼</span>}
    </button>
  );
};

const ComicBadge = ({ name, image, badge, fraction, read, total }: {
  name: string; image: string | null; badge: [string, string]; fraction: number; read: number; total: number;
}) => (
  <span
    className={`comic-badge ${fraction >= 1 ? 'is-complete' : ''}`}
    style={{
      '--badge-a': badge[0],
      '--badge-b': badge[1],
      '--badge-color': fraction.toFixed(3),
    } as React.CSSProperties}
  >
    <span className={`comic-badge-shield ${image ? '' : 'is-all'}`} aria-hidden="true">
      {image ? <img src={image} alt="" draggable={false} /> : '★'}
    </span>
    <span className="comic-badge-text">
      <span className="comic-badge-name">{name}</span>
      <span className="comic-badge-count">{read}/{total} letti{fraction >= 1 ? ' · completato' : ''}</span>
    </span>
  </span>
);

const ComicItem = ({ entry, progress, onChange }: {
  entry: ComicEntry;
  progress: ComicProgressEntry | undefined;
  onChange: (change: { percent?: number; readLater?: boolean }) => void;
}) => {
  const saved = progress?.percent ?? 0;
  const [draft, setDraft] = useState<number | null>(null);
  const percent = draft ?? saved;
  const read = saved >= 100;
  const readLater = !!progress?.readLater;

  const commit = () => {
    if (draft === null) return;
    if (draft !== saved) onChange({ percent: draft });
    setDraft(null);
  };

  return (
    <article className={`comic-item ${read ? 'is-read' : ''} ${readLater && !read ? 'is-later' : ''}`}>
      <div className="comic-item-cover">
        {entry.copertina
          ? <img src={entry.copertina} alt={`Copertina di ${entry.titolo_originale}`} loading="lazy" />
          : <span className="comic-item-cover-empty" aria-hidden="true">📖</span>}
        <span className="comic-item-number" aria-hidden="true">{entry.posizione}</span>
        {read && <span className="comic-item-done">✔ Letto</span>}
      </div>
      <div className="comic-item-body">
        <h4 className="comic-item-title" onMouseEnter={showFullTitle}><span data-clamp>{entry.titolo_italiano}</span></h4>
        <p className="comic-item-original">{entry.titolo_originale}</p>
        <p className="comic-item-authors">{entry.autori.join(', ')}</p>
        <div className="comic-item-chips">
          <span className="chip">{entry.livello_difficolta}</span>
          <span className="chip">{entry.formato_consigliato}</span>
          <span className={`chip ${entry.conoscenze_pregresse_richieste ? 'chip-later' : 'chip-success'}`}>
            {entry.conoscenze_pregresse_richieste ? 'Meglio leggere prima i precedenti' : 'Nessuna conoscenza richiesta'}
          </span>
        </div>
        <p className="comic-item-why"><strong>Perché leggerlo:</strong> {entry.perche_leggerlo}</p>
        <div className="comic-item-tracker">
          <div className="comic-item-actions">
            <button type="button" className={`btn-chip ${read ? 'is-on' : ''}`} onClick={() => onChange({ percent: read ? 0 : 100 })} aria-pressed={read}>
              {read ? '✔ Letto' : 'Segna come letto'}
            </button>
            <button type="button" className={`btn-chip ${readLater ? 'is-later' : ''}`} onClick={() => onChange({ readLater: !readLater })} aria-pressed={readLater}>
              {readLater ? '⏱ In "Leggi dopo"' : '⏱ Leggi dopo'}
            </button>
          </div>
          <label className="comic-item-percent">
            <span>Letto al <strong>{percent}%</strong></span>
            <input
              type="range"
              className="minutes-range"
              min={0}
              max={100}
              step={5}
              value={percent}
              style={{ '--fill': `${percent}%` } as React.CSSProperties}
              onChange={(e) => setDraft(Number(e.target.value))}
              onPointerUp={commit}
              onKeyUp={commit}
              onBlur={commit}
              aria-label={`Quanto hai letto di ${entry.titolo_italiano}`}
            />
          </label>
        </div>
      </div>
    </article>
  );
};

const Comics = () => {
  const isAuthenticated = useSelector((state: RootState) => state.auth.isAuthenticated);
  const profile = useSelector((state: RootState) => state.auth.profile);
  const allowed = canSeeComics(profile?.email);

  const [progress, setProgress] = useState<ProgressMap>({});
  const [badge, setBadge] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [choosingBadge, setChoosingBadge] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isAuthenticated || !allowed) return;
    comicService.getState()
      .then(state => { setProgress(toMap(state)); setBadge(state.badge); })
      .catch(e => setError(errorMessage(e, 'Impossibile caricare i tuoi fumetti. Riprova tra poco.')))
      .finally(() => setIsLoading(false));
  }, [isAuthenticated, allowed]);

  if (!isAuthenticated) return <Navigate to="/login" />;
  if (!profile) return <SlowLoader />;
  if (!allowed) return <Navigate to="/" />;

  const update = async (key: string, change: { percent?: number; readLater?: boolean }) => {
    const previous = progress;
    const current = progress[key] ?? { comicKey: key, percent: 0, readLater: false };
    setProgress({ ...progress, [key]: { ...current, ...change } });
    setError(null);
    try {
      setProgress(toMap(await comicService.update(key, change)));
    } catch (e) {
      setProgress(previous);
      setError(errorMessage(e, 'Salvataggio non riuscito. Riprova.'));
    }
  };

  const chooseBadge = async (id: string | null) => {
    setChoosingBadge(false);
    const previous = badge;
    setBadge(id);
    try { setBadge((await comicService.setBadge(id)).badge); }
    catch { setBadge(previous); }
  };

  const select = (id: string) => {
    setSelectedId(prev => prev === id ? null : id);
    setChoosingBadge(false);
    window.setTimeout(() => listRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 120);
  };

  const activeGroup = COMIC_GROUPS.find(g => g.id === badge) ?? null;
  const visible = activeGroup ? COMIC_CHARACTERS.filter(c => c.group === activeGroup.id) : COMIC_CHARACTERS;
  const allEntries = visible.flatMap(c => c.guide.guida_lettura.map(e => progress[comicKey(c.id, e)]));
  const readCount = allEntries.filter(p => (p?.percent ?? 0) >= 100).length;
  const readingCount = allEntries.filter(p => p && p.percent > 0 && p.percent < 100).length;
  const laterCount = allEntries.filter(p => p?.readLater && p.percent < 100).length;
  const totalComics = allEntries.length;
  const stats = Object.fromEntries(COMIC_CHARACTERS.map(c => [c.id, characterStats(c, progress)]));
  const startedCharacters = visible.filter(c => c.guide.guida_lettura.some(e => (progress[comicKey(c.id, e)]?.percent ?? 0) > 0)).length;
  const badgeInfo = activeGroup ?? ALL_BADGE;
  const options = [
    { id: null, info: ALL_BADGE, stats: groupStats(COMIC_CHARACTERS, progress) },
    ...COMIC_GROUPS.map(g => ({ id: g.id as string | null, info: g, stats: groupStats(COMIC_CHARACTERS.filter(c => c.group === g.id), progress) })),
  ];
  const selected = visible.find(c => c.id === selectedId) ?? null;
  const phaseKey = (fase: string) => fase.split(':')[0].trim();
  const phases = selected
    ? [...new Set(selected.guide.guida_lettura.map(e => phaseKey(e.fase)))].map(key => {
      const entries = selected.guide.guida_lettura.filter(e => phaseKey(e.fase) === key);
      return { fase: entries[0].fase, entries };
    })
    : [];

  return (
    <div className="road-page comics-page">
      <div className="container road-header">
        <h1 className="road-heading"><span>Fumetti</span></h1>
        <p className="road-subheading">Non sono tutti i fumetti Marvel: è una guida per iniziare. Scegli un personaggio, scopri da dove partire e segna quello che leggi.</p>
      </div>

      <div className="container">
        {error && <div className="alert-marvel" role="alert">{error}</div>}

        <section className="comic-summary glass-card" aria-label="Le tue letture">
          <div className="comic-badge-wrap">
            <button
              type="button"
              className="comic-badge-button"
              onClick={() => setChoosingBadge(v => !v)}
              aria-expanded={choosingBadge}
              title="Filtra per personaggio"
            >
              <ComicBadge name={badgeInfo.name} image={badgeInfo.image} badge={badgeInfo.badge} {...groupStats(visible, progress)} />
              <span className="comic-badge-change">Filtra per personaggio ▾</span>
            </button>
            {choosingBadge && (
              <div className="comic-badge-menu" role="menu">
                {options.map(o => (
                  <button key={o.id ?? 'all'} type="button" role="menuitemradio" aria-checked={o.id === (activeGroup?.id ?? null)} className="comic-badge-option" onClick={() => chooseBadge(o.id)}>
                    <ComicBadge name={o.info.name} image={o.info.image} badge={o.info.badge} {...o.stats} />
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="stats-grid comic-stats">
            <div className="stat-tile"><span className="stat-value text-accent">{readCount}<small>/{totalComics}</small></span><span className="stat-label">Fumetti letti</span></div>
            <div className="stat-tile"><span className="stat-value text-info-soft">{readingCount}</span><span className="stat-label">In lettura</span></div>
            <div className="stat-tile"><span className="stat-value text-gold">{laterCount}</span><span className="stat-label">Da leggere dopo</span></div>
            <div className="stat-tile"><span className="stat-value">{startedCharacters}<small>/{visible.length}</small></span><span className="stat-label">Personaggi iniziati</span></div>
          </div>
        </section>

        <div className="road-select comic-select" role="group" aria-label="Scegli un personaggio">
          {visible.map(c => (
            <ComicCard
              key={c.id}
              character={c}
              read={stats[c.id].read}
              total={stats[c.id].total}
              selected={selectedId === c.id}
              dimmed={selectedId !== null && selectedId !== c.id}
              onSelect={() => select(c.id)}
            />
          ))}
        </div>
      </div>

      <div ref={listRef} className="container road-list-anchor">
        {selected && (
          <section
            key={selected.id}
            className="road-list comic-list"
            style={{ '--accent': selected.theme.accent, '--accent-rgb': selected.theme.accentRgb } as React.CSSProperties}
          >
            <div className="road-list-header">
              <div className="road-list-heading">
                <h2>{selected.guide.personaggio}</h2>
                <p>{selected.guide.nome_reale} · {selected.guide.guida_lettura.length} fumetti consigliati, dal più semplice al più impegnativo</p>
              </div>
            </div>
            {isLoading
              ? <div className="page-loader-inline"><div className="spinner-border" role="status"></div></div>
              : phases.map(({ fase, entries }) => (
                <div key={fase} className="comic-phase">
                  <h3 className="comic-phase-title">{fase}</h3>
                  <div className="comic-phase-items">
                    {entries.map(entry => {
                      const key = comicKey(selected.id, entry);
                      return <ComicItem key={key} entry={entry} progress={progress[key]} onChange={change => update(key, change)} />;
                    })}
                  </div>
                </div>
              ))}
          </section>
        )}
      </div>
    </div>
  );
};

export default Comics;
