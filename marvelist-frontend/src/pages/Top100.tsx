import { useEffect, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { useSelector } from 'react-redux';
import type { RootState } from '../store/store';
import { mediaService, type MediaItem } from '../services/mediaService';
import { communityService, type Rankings } from '../services/communityService';
import TopList from '../components/TopList';
import SlowLoader from '../components/SlowLoader';
import { usePageState } from '../hooks/usePageMemory';
import { TOP100_TITLES, top100Items, type Top100Kind } from '../utils/top100';

// Classifica intera: tutte le posizioni dalla prima alla centesima, oppure al contrario
const Top100 = () => {
  const { kind } = useParams<{ kind: string }>();
  const isAuthenticated = useSelector((state: RootState) => state.auth.isAuthenticated);
  const [media, setMedia] = useState<MediaItem[]>([]);
  const [rankings, setRankings] = useState<Rankings | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [descending, setDescending] = usePageState<boolean>('top100_reverse', false);

  useEffect(() => {
    if (!isAuthenticated) return;
    let active = true;
    Promise.all([mediaService.getAllMedia(), communityService.getRankings()])
      .then(([all, ranks]) => {
        if (!active) return;
        setMedia(all);
        setRankings(ranks);
      })
      .catch(err => console.error('Errore nel caricamento della classifica', err))
      .finally(() => active && setIsLoading(false));
    return () => { active = false; };
  }, [isAuthenticated]);

  if (!isAuthenticated) return <Navigate to="/login" />;
  if (kind !== 'films' && kind !== 'series') return <Navigate to="/community" replace />;
  if (isLoading) return <SlowLoader text="Collegamento con la rete degli Avengers..." />;

  const top: Top100Kind = kind;
  const title = TOP100_TITLES[top];
  const items = rankings ? top100Items(rankings, new Map(media.map(m => [m.id, m])), top) : [];
  const shown = descending ? [...items].reverse() : items;

  return (
    <div className="container page top100-page">
      <Link to="/community" className="back-link">← Community</Link>
      <h1 className="page-title">{title}</h1>
      <p className="rankings-updated">
        Aggiornata ogni giorno con una media ponderata, come su IMDb: conta il voto ma anche quanti lo hanno dato, così pochi voti altissimi non scavalcano titoli votati da tanti e pochi voti bassi non vengono alzati. I titoli con 9 voti o meno vengono dopo tutti gli altri. Accanto a ogni titolo vedi il suo voto reale.
      </p>

      {items.length > 1 && (
        <div className="top100-sort">
          <div className="segmented" role="radiogroup" aria-label="Ordine della classifica">
            <button type="button" role="radio" aria-checked={!descending} className={`segmented-option ${!descending ? 'active' : ''}`} onClick={() => setDescending(false)}>
              Dal 1° al {items.length}°
            </button>
            <button type="button" role="radio" aria-checked={descending} className={`segmented-option ${descending ? 'active' : ''}`} onClick={() => setDescending(true)}>
              Dal {items.length}° al 1°
            </button>
          </div>
          <span className="section-hint">{items.length} {top === 'films' ? 'film' : items.length === 1 ? 'serie o stagione' : 'serie e stagioni'} in classifica</span>
        </div>
      )}

      <TopList
        grid
        items={shown}
        label={title}
        empty={top === 'films' ? 'Ancora nessun film votato: vota con gli scudi i film che hai visto!' : 'Ancora nessuna serie votata: vota con gli scudi le serie che hai visto!'}
      />
    </div>
  );
};

export default Top100;
