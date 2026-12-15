import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useSelector } from 'react-redux';
import type { RootState } from '../store/store';
import { mediaService, type MediaItem, type MediaProgress } from '../services/mediaService';
import { tmdbService, type TmdbDetails, type TmdbEpisode } from '../services/tmdbService';
import ShieldRating from '../components/ShieldRating';
import SeenCircle from '../components/SeenCircle';
import Community from '../components/Community';
import { episodeAirDate, formatDay, isEpisodeOut, isUpcoming, releaseLabel } from '../utils/upcoming';
import { seasonNumber, seriesTitle } from '../utils/community';
import { errorMessage } from '../utils/marathon';
import SlowLoader from '../components/SlowLoader';
import { MissingOverview } from '../components/SnapGauntlet';
import MarvelistVote from '../components/MarvelistVote';
import { useMarvelistRatings } from '../hooks/useMarvelistRatings';
import { formatDuration } from '../utils/duration';

const isEditable = (target: EventTarget | null) =>
  target instanceof HTMLElement && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));

const EpisodeDetail = () => {
  const { id, episode: episodeParam } = useParams<{ id: string; episode: string }>();
  const navigate = useNavigate();
  const isAuthenticated = useSelector((state: RootState) => state.auth.isAuthenticated);
  const episode = Number(episodeParam);

  const [media, setMedia] = useState<MediaItem | null>(null);
  const [series, setSeries] = useState<Partial<TmdbDetails>>({});
  const [loaded, setLoaded] = useState<{ episode: number; data: TmdbEpisode | null } | null>(null);
  const [progress, setProgress] = useState<MediaProgress | null>(null);
  const [ratings, setRatings] = useState<Record<number, number>>({});
  // Voto MARVEList dell'episodio: si ricarica quando cambia il tuo voto
  const marvelist = useMarvelistRatings(media?.id, ratings[episode]);
  const [isLoading, setIsLoading] = useState(true);
  const progressRequest = useRef(0);
  const [minutesDraft, setMinutesDraft] = useState<{ episode: number; value: number } | null>(null);
  const [isSavingMinutes, setIsSavingMinutes] = useState(false);
  const [minutesNote, setMinutesNote] = useState<string | null>(null);
  const [minutesError, setMinutesError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    mediaService.getMediaById(Number(id))
      .then(async m => {
        if (!active) return;
        setMedia(m);
        if (isAuthenticated) {
          mediaService.getProgress(m.id).then(p => active && setProgress(p)).catch(() => undefined);
          mediaService.getEpisodeRatings(m.id).then(r => active && setRatings(r)).catch(() => undefined);
        }
        if (m.tmdbId) tmdbService.getDetails(m.tmdbId, 'SERIE_TV').then(s => active && setSeries(s)).catch(() => undefined);
      })
      .catch(() => active && setMedia(null))
      .finally(() => active && setIsLoading(false));
    return () => { active = false; };
  }, [id, isAuthenticated]);

  useEffect(() => {
    if (!media?.tmdbId) return;
    let active = true;
    tmdbService.getEpisode(media.tmdbId, seasonNumber(media.title), episode)
      .then(data => { if (active) setLoaded({ episode, data }); });
    window.scrollTo({ top: 0 });
    return () => { active = false; };
  }, [media, episode]);

  const isDetailsLoading = !!media?.tmdbId && loaded?.episode !== episode;
  const details = loaded?.episode === episode ? loaded.data : null;

  const close = useCallback(() => {
    if ((window.history.state?.idx ?? 0) > 0) navigate(-1);
    else navigate(`/media/${id}`);
  }, [navigate, id]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !isEditable(e.target)) close(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [close]);

  if (isLoading) {
    return <SlowLoader />;
  }

  const total = media?.episodes ?? series.number_of_episodes ?? 0;
  if (!media || media.type !== 'SERIE_TV' || !Number.isInteger(episode) || episode < 1 || (total > 0 && episode > total)) {
    return (
      <div className="container page-empty">
        <h3>Episodio non trovato.</h3>
        <Link to={media ? `/media/${media.id}` : '/timeline'} className="btn-marvel btn-inline mt-3">Torna alla scheda</Link>
      </div>
    );
  }

  const upcoming = isUpcoming(media);
  const episodeOut = isEpisodeOut({ ...media, episodes: total || media.episodes }, episode);
  const plannedDate = episodeAirDate(media, episode);
  const season = seasonNumber(media.title);
  const show = series.name || seriesTitle(media.title);
  const watched = progress?.watchedEpisodes.includes(episode) ?? false;
  const watchCount = watched ? 1 + (progress?.episodeRewatches?.[episode] ?? 0) : 0;
  const rating = ratings[episode] ?? null;
  const name = details?.name && !/^Episodio \d+$/i.test(details.name) ? details.name : `Episodio ${episode}`;
  const overview = details?.overview?.trim();
  const airDate = details?.air_date ? new Date(details.air_date).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' }) : null;
  const tmdbVote = details?.vote_average && details.vote_average > 0 ? details.vote_average.toFixed(1) : null;
  const backdrop = details?.still_path || series.backdrop_path;
  const goTo = (n: number) => navigate(`/media/${media.id}/episodes/${n}`, { replace: true });

  const saveEpisodes = async (episodes: number[]) => {
    if (!progress) return;
    const previous = progress;
    const request = ++progressRequest.current;
    setProgress({ ...progress, watchedEpisodes: episodes, episodeRewatches: Object.fromEntries(Object.entries(progress.episodeRewatches ?? {}).filter(([ep]) => episodes.includes(Number(ep)))) , seen: total > 0 && episodes.length >= total });
    try {
      const saved = await mediaService.updateProgress(media.id, { watchedEpisodes: episodes });
      if (request === progressRequest.current) setProgress(saved);
    } catch {
      if (request === progressRequest.current) setProgress(previous);
    }
  };

  const toggleWatched = () => {
    if (!progress) return;
    const list = progress.watchedEpisodes;
    saveEpisodes(watched ? list.filter(e => e !== episode) : [...list, episode].sort((a, b) => a - b));
  };

  // "Rivisto": una visione in più o in meno dell'episodio
  const rewatch = async (delta: 1 | -1) => {
    if (!progress) return;
    const previous = progress;
    const request = ++progressRequest.current;
    const extra = Math.max(0, (progress.episodeRewatches?.[episode] ?? 0) + delta);
    setProgress({ ...progress, episodeRewatches: { ...progress.episodeRewatches, [episode]: extra } });
    try {
      const saved = await mediaService.rewatch(media.id, delta, episode);
      if (request === progressRequest.current) setProgress(saved);
    } catch {
      if (request === progressRequest.current) setProgress(previous);
    }
  };

  const runtime = details?.runtime || series.episode_run_time?.find(r => r > 0) || null;
  const savedMinutes = watched ? (runtime ?? 0) : (progress?.partialEpisodes?.[episode]?.minutes ?? 0);
  const shownMinutes = minutesDraft?.episode === episode ? minutesDraft.value : savedMinutes;
  const minutesDirty = minutesDraft?.episode === episode && minutesDraft.value !== savedMinutes;
  const clampMinutes = (value: number) => Math.max(0, Math.min(runtime ?? 0, Math.round(value || 0)));

  const changeMinutes = (value: number) => {
    setMinutesDraft({ episode, value: clampMinutes(value) });
    setMinutesNote(null);
    setMinutesError(null);
  };

  const saveMinutes = async (value = shownMinutes) => {
    if (!media || !runtime) return;
    const next = clampMinutes(value);
    setMinutesDraft({ episode, value: next });
    setIsSavingMinutes(true);
    setMinutesError(null);
    const request = ++progressRequest.current;
    try {
      const saved = await mediaService.updateEpisodeMinutes(media.id, episode, next, runtime);
      if (request === progressRequest.current) {
        setProgress(saved);
        setMinutesDraft(null);
        setMinutesNote(saved.watchedEpisodes.includes(episode) ? '✔ Episodio segnato come visto' : next > 0 ? '✔ Salvato: lo ritrovi in "Continua a guardare"' : '✔ Salvato');
      }
    } catch (e) {
      setMinutesNote(null);
      setMinutesError(errorMessage(e, 'Salvataggio non riuscito. Riprova tra poco.'));
    } finally {
      setIsSavingMinutes(false);
    }
  };

  const rate = async (value: number | null) => {
    const previous = ratings;
    setRatings(r => {
      const next = { ...r };
      if (value === null) delete next[episode];
      else next[episode] = value;
      return next;
    });
    try { setRatings(await mediaService.rateEpisode(media.id, episode, value)); }
    catch { setRatings(previous); }
  };

  return (
    <div className="detail-page episode-page">
      <div
        className={`detail-backdrop ${backdrop ? '' : 'is-empty'}`}
        style={backdrop ? { backgroundImage: `url(https://image.tmdb.org/t/p/w1280${backdrop})` } : undefined}
        aria-hidden="true"
      />

      <div className="container detail-container">
        <section className="detail-panel" aria-labelledby="episode-title">
          <div className="detail-top-actions">
            {progress && episodeOut && (
              <SeenCircle
                large
                count={watchCount}
                onMarkSeen={toggleWatched}
                onUnmark={toggleWatched}
                onRewatch={rewatch}
                subject="l'episodio"
              />
            )}
            <button type="button" className="close-btn" onClick={close} aria-label="Chiudi e torna alla stagione" title="Chiudi">×</button>
          </div>

          <div className="detail-body episode-body">
            <div className="episode-still-wrap">
              {details?.still_path ? (
                <img className="episode-still" src={`https://image.tmdb.org/t/p/w780${details.still_path}`} alt={`Immagine di ${name}`} />
              ) : (
                <div className={`episode-still is-empty ${isDetailsLoading ? 'is-loading' : ''}`} aria-hidden="true">
                  <span className="episode-still-number">{episode}</span>
                  <span className="episode-still-label">Episodio</span>
                </div>
              )}
            </div>

            <div className="detail-info">
              <span className="detail-kicker">
                <Link to={`/media/${media.id}`} className="episode-kicker-link">{show}</Link> · Stagione {season} · Episodio {episode}{total ? ` di ${total}` : ''}
              </span>
              <h1 id="episode-title" className="detail-title">{name}</h1>

              <div className="detail-chips">
                {airDate && <span className="chip chip-accent">{airDate}</span>}
                {upcoming && <span className="chip chip-upcoming">In arrivo · {releaseLabel(media)}</span>}
                {!upcoming && !episodeOut && <span className="chip chip-upcoming">In arrivo{plannedDate ? ` · ${formatDay(plannedDate)}` : ''}</span>}
                {details?.runtime ? <span className="chip">{formatDuration(details.runtime)}</span> : null}
                {tmdbVote && <span className="chip chip-gold">★ {tmdbVote} TMDB</span>}
                {episodeOut && <MarvelistVote rating={marvelist ? (marvelist.episodes[episode] ?? { average: null, count: 0 }) : null} />}
                {watched && <span className="chip chip-success">✔ Visto{watchCount > 1 ? ` ${watchCount} volte` : ''}</span>}
                {rating !== null && <span className="chip">Il tuo voto: {String(rating).replace('.', ',')}</span>}
              </div>

              {isDetailsLoading ? (
                <div className="episode-overview-skeleton" aria-busy="true"><span /><span /><span /></div>
              ) : (
                overview ? <p className="detail-overview">{overview}</p> : <MissingOverview />
              )}

              {!isAuthenticated && (
                <p className="detail-login-hint"><Link to="/login">Accedi</Link> per votare l'episodio e segnarlo come visto.</p>
              )}

              {upcoming && (
                <div className="upcoming-note">
                  <strong>In arrivo</strong>
                  <span>La stagione non è ancora uscita: quando sarà disponibile potrai segnare e votare i singoli episodi.</span>
                </div>
              )}

              {!upcoming && !episodeOut && (
                <div className="upcoming-note">
                  <strong>Episodio in arrivo</strong>
                  <span>{plannedDate ? `Esce ${formatDay(plannedDate, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}` : 'Non è ancora uscito'}: da quel giorno potrai segnarlo come visto e votarlo. Ti arriverà una notifica.</span>
                </div>
              )}

              {progress && episodeOut && (
                <div className="detail-block">
                  <h2 className="section-label">Il tuo voto all'episodio</h2>
                  <ShieldRating value={rating} onChange={rate} />
                </div>
              )}

              {progress && episodeOut && (
                <div className="detail-block">
                  <div className="section-label-row">
                    <h2 className="section-label">Minuti visti</h2>
                    <span className="minutes-readout"><strong>{formatDuration(shownMinutes)}</strong>{runtime ? ` / ${formatDuration(runtime)}` : ''}</span>
                  </div>
                  {runtime ? (
                    <>
                      <input
                        type="range"
                        className="minutes-range"
                        min={0}
                        max={runtime}
                        step={1}
                        value={shownMinutes}
                        onChange={(e) => changeMinutes(Number(e.target.value))}
                        style={{ '--fill': `${Math.round((shownMinutes / runtime) * 100)}%` } as React.CSSProperties}
                        aria-label="Minuti visti dell'episodio"
                      />
                      <div className="minutes-actions">
                        <span className="minutes-percent">
                          <input
                            type="number"
                            className="minutes-input"
                            min={0}
                            max={100}
                            value={Math.round((shownMinutes / runtime) * 100)}
                            onChange={(e) => changeMinutes((Number(e.target.value) / 100) * runtime)}
                            aria-label="Percentuale vista dell'episodio"
                          />
                          <span aria-hidden="true">%</span>
                        </span>
                        <button type="button" className="btn-chip" onClick={() => saveMinutes(0)} disabled={isSavingMinutes}>Azzera</button>
                        <button type="button" className="btn-chip" onClick={() => saveMinutes(runtime)} disabled={isSavingMinutes}>Visto tutto</button>
                        {minutesDirty && (
                          <button type="button" className="btn-marvel btn-inline btn-save-minutes" onClick={() => saveMinutes()} disabled={isSavingMinutes}>
                            {isSavingMinutes ? 'Salvo…' : 'Salva'}
                          </button>
                        )}
                      </div>
                      {minutesError && <p className="form-error mt-2" role="alert">{minutesError}</p>}
                      {minutesDirty && !isSavingMinutes && !minutesError && <p className="detail-hint">Modifica non ancora salvata.</p>}
                      {minutesNote && <p className="save-note" role="status">{minutesNote}</p>}
                    </>
                  ) : (
                    <p className="detail-hint">{isDetailsLoading ? 'Caricamento della durata…' : "Durata non disponibile: segna l'episodio come visto con il cerchio in alto."}</p>
                  )}
                </div>
              )}

              <nav className="episode-nav" aria-label="Episodi della stagione">
                <button type="button" className="btn-ghost episode-nav-btn" onClick={() => goTo(episode - 1)} disabled={episode <= 1}>
                  <span aria-hidden="true">←</span> Precedente
                </button>
                <button type="button" className="btn-ghost episode-nav-btn" onClick={() => goTo(episode + 1)} disabled={total > 0 && episode >= total}>
                  Successivo <span aria-hidden="true">→</span>
                </button>
                <Link to={`/media/${media.id}`} className="btn-ghost episode-nav-btn episode-nav-all">Tutti gli episodi</Link>
              </nav>
            </div>
          </div>
        </section>

        <Community key={`${media.id}-${episode}`} mediaId={media.id} episode={episode} kind="episode" seen={watched} />
      </div>
    </div>
  );
};

export default EpisodeDetail;
