import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import type { RootState } from '../store/store';
import { mediaService, type MediaItem } from '../services/mediaService';
import { communityService, type Rankings } from '../services/communityService';
import { availableFrom, episodeAirDate, formatDay, isUpcoming, todayIso } from '../utils/upcoming';
import TopList, { TopPoster as Poster } from '../components/TopList';
import SlowLoader from '../components/SlowLoader';
import { showFullTitle } from '../utils/fullTitle';
import { TOP100_TITLES, top100Items, type Top100Kind } from '../utils/top100';
import { onlineText, useOnlineUsers } from '../utils/onlineUsers';

const MAX_RELEASES = 12;
const RECENT_TITLE_DAYS = 30;   // film e serie usciti nell'ultimo mese
const RECENT_EPISODE_DAYS = 14; // nuovi episodi delle ultime due settimane

interface Release {
  key: string;
  media: MediaItem;
  date: string | null; // yyyy-mm-dd
  label: string;
  to: string;
}

const daysAgo = (days: number) => {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return todayIso(d);
};

const shortDay = (iso: string) => formatDay(iso, { day: 'numeric', month: 'short' });

const airDates = (media: MediaItem) => (media.episodeAirDates ?? '').split(',').map(d => d.trim());

// Prossime uscite: titoli in arrivo e prossimo episodio delle serie in corso
const upcomingReleases = (media: MediaItem[], today: string): Release[] => {
  const titles: Release[] = media.filter(m => isUpcoming(m, today)).map(m => {
    const date = availableFrom(m);
    return {
      key: `t-${m.id}`, media: m, date,
      label: m.releaseDate ? formatDay(m.releaseDate, { day: 'numeric', month: 'short', year: 'numeric' }) : `Nel ${m.releaseYear}`,
      to: `/media/${m.id}`,
    };
  });
  const episodes: Release[] = media.filter(m => m.type === 'SERIE_TV' && !isUpcoming(m, today) && m.episodeAirDates).flatMap(m => {
    const next = airDates(m).findIndex(d => d > today);
    if (next < 0) return [];
    const date = episodeAirDate(m, next + 1);
    return date ? [{ key: `e-${m.id}`, media: m, date, label: `Ep. ${next + 1} · ${shortDay(date)}`, to: `/media/${m.id}/episodes/${next + 1}` }] : [];
  });
  return [...titles, ...episodes]
    .sort((a, b) => (a.date ?? '9999').localeCompare(b.date ?? '9999'))
    .slice(0, MAX_RELEASES);
};

// Usciti da poco: titoli arrivati nell'ultimo mese e ultimo episodio uscito nelle ultime due settimane
const recentReleases = (media: MediaItem[], today: string): Release[] => {
  const titleSince = daysAgo(RECENT_TITLE_DAYS);
  const episodeSince = daysAgo(RECENT_EPISODE_DAYS);
  const titles: Release[] = media
    .filter(m => m.releaseDate && m.releaseDate >= titleSince && m.releaseDate <= today)
    .map(m => ({ key: `t-${m.id}`, media: m, date: m.releaseDate, label: `Uscito il ${shortDay(m.releaseDate!)}`, to: `/media/${m.id}` }));
  const withTitle = new Set(titles.map(t => t.media.id));
  const episodes: Release[] = media.filter(m => m.type === 'SERIE_TV' && m.episodeAirDates && !withTitle.has(m.id)).flatMap(m => {
    const dates = airDates(m);
    let last = -1;
    dates.forEach((d, i) => { if (d && d >= episodeSince && d <= today) last = i; });
    if (last < 0) return [];
    return [{ key: `e-${m.id}`, media: m, date: dates[last], label: `Nuovo ep. ${last + 1} · ${shortDay(dates[last])}`, to: `/media/${m.id}/episodes/${last + 1}` }];
  });
  return [...titles, ...episodes]
    .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''))
    .slice(0, MAX_RELEASES);
};

const ReleaseRow = ({ items, empty }: { items: Release[]; empty: string }) => (
  items.length === 0 ? <div className="empty-box">{empty}</div> : (
    <div className="release-row">
      {items.map(r => (
        <Link key={r.key} to={r.to} className="release-card" onMouseEnter={showFullTitle}>
          <Poster media={r.media} />
          <span className="release-title" data-clamp>{r.media.title}</span>
          <span className="release-label">{r.label}</span>
        </Link>
      ))}
    </div>
  )
);

const CommunityPage = () => {
  const isAuthenticated = useSelector((state: RootState) => state.auth.isAuthenticated);
  const online = useOnlineUsers();
  const [media, setMedia] = useState<MediaItem[]>([]);
  const [rankings, setRankings] = useState<Rankings>({ topWatched: [], topRated: [], top100: [], updatedAt: null });
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!isAuthenticated) return;
    let active = true;
    Promise.all([
      mediaService.getAllMedia(),
      communityService.getRankings().catch((): Rankings => ({ topWatched: [], topRated: [], top100: [], updatedAt: null })),
    ]).then(([all, ranks]) => {
      if (!active) return;
      setMedia(all);
      setRankings(ranks);
    }).catch(err => console.error('Errore nel caricamento della Community', err))
      .finally(() => active && setIsLoading(false));
    return () => { active = false; };
  }, [isAuthenticated]);

  if (!isAuthenticated) return <Navigate to="/login" />;
  if (isLoading) return <SlowLoader text="Collegamento con la rete degli Avengers..." />;

  const today = todayIso();
  const byId = new Map(media.map(m => [m.id, m]));
  const watchedItems = rankings.topWatched.flatMap(t => {
    const m = byId.get(t.mediaId);
    return m ? [{ media: m, detail: t.users === 1 ? '1 persona' : `${t.users} persone` }] : [];
  });
  const ratedItems = rankings.topRated.flatMap(t => {
    const m = byId.get(t.mediaId);
    return m ? [{
      media: m,
      detail: <><strong className="top-vote">★ {t.average.toFixed(1).replace('.', ',')}</strong> · {t.count === 1 ? '1 voto' : `${t.count} voti`}</>,
    }] : [];
  });

  const ofType = <T extends { media: MediaItem }>(items: T[], type: MediaItem['type']) => items.filter(i => i.media.type === type).slice(0, 10);
  const watchedHint = 'Persone che negli ultimi 7 giorni hanno segnato il titolo come visto';
  const ratedHint = 'Voto MARVEList di ogni titolo, solo con almeno 5 voti';
  const TOP_SECTIONS = [
    { key: 'watched-films', title: 'Top 10 film più visti della settimana', hint: watchedHint, items: ofType(watchedItems, 'FILM'), empty: 'Ancora nessun film visto questa settimana: segna qualcosa come visto e apri la classifica!' },
    { key: 'watched-series', title: 'Top 10 serie TV più viste della settimana', hint: watchedHint, items: ofType(watchedItems, 'SERIE_TV'), empty: 'Ancora nessuna serie vista questa settimana: segna qualche episodio e apri la classifica!' },
    { key: 'rated-films', title: 'Top 10 film più votati', hint: ratedHint, items: ofType(ratedItems, 'FILM'), empty: 'Ancora nessun film con almeno 5 voti: vota con gli scudi i film che hai visto!' },
    { key: 'rated-series', title: 'Top 10 serie TV più votate', hint: ratedHint, items: ofType(ratedItems, 'SERIE_TV'), empty: 'Ancora nessuna serie con almeno 5 voti: vota con gli scudi le serie che hai visto!' },
  ];
  // Top 100: qui solo i primi 10, poi la card "Continua a vedere" apre la classifica intera
  const TOP100_SECTIONS = (['films', 'series'] as Top100Kind[]).map(kind => {
    const all = top100Items(rankings, byId, kind);
    return {
      key: `top100-${kind}`,
      title: TOP100_TITLES[kind],
      all,
      empty: kind === 'films' ? 'Ancora nessun film votato: vota con gli scudi i film che hai visto!' : 'Ancora nessuna serie votata: vota con gli scudi le serie che hai visto!',
      to: `/community/top-100/${kind}`,
    };
  });

  return (
    <div className="container page community-page">
      <h1 className="page-title">Community</h1>
      {online !== null && (
        <p className="online-now">
          <span className="online-users-dot" aria-hidden="true" />
          {onlineText(online)}{online > 1 ? ', te compreso' : ''}
        </p>
      )}

      <section className="profile-section">
        <div className="section-heading">
          <h2 className="section-title">Prossime uscite</h2>
          <span className="section-hint">Film, serie e nuovi episodi in arrivo</span>
        </div>
        <ReleaseRow items={upcomingReleases(media, today)} empty="Nessuna uscita in programma per ora." />
      </section>

      <section className="profile-section">
        <div className="section-heading">
          <h2 className="section-title">Usciti da poco</h2>
          <span className="section-hint">Titoli dell'ultimo mese e nuovi episodi delle ultime due settimane</span>
        </div>
        <ReleaseRow items={recentReleases(media, today)} empty="Nessuna novità nelle ultime settimane." />
      </section>

      <p className="rankings-updated">
        Classifiche aggiornate ogni 24 ore{rankings.updatedAt ? ` · ultimo aggiornamento il ${new Date(rankings.updatedAt).toLocaleString('it-IT', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}` : ''}
      </p>
      {TOP_SECTIONS.map(({ key, title, hint, empty, items }) => (
        <section key={key} className="profile-section">
          <div className="section-heading">
            <h2 className="section-title">{title}</h2>
            <span className="section-hint">{hint}</span>
          </div>
          <TopList items={items} label={title} empty={empty} />
        </section>
      ))}
      {TOP100_SECTIONS.map(({ key, title, all, empty, to }) => (
        <section key={key} className="profile-section">
          <div className="section-heading">
            <h2 className="section-title">{title}</h2>
            <span className="section-hint">Voto e numero di votanti insieme</span>
          </div>
          <TopList items={all.slice(0, 10)} label={title} empty={empty} more={{ to, label: all.length > 10 ? `Tutti i ${all.length} posti` : 'Classifica completa' }} />
        </section>
      ))}
    </div>
  );
};

export default CommunityPage;
