import type { MediaItem } from '../services/mediaService';
import type { Rankings } from '../services/communityService';
import type { TopListItem } from '../components/TopList';

export type Top100Kind = 'films' | 'series';

export const TOP100_TYPES: Record<Top100Kind, MediaItem['type']> = { films: 'FILM', series: 'SERIE_TV' };
export const TOP100_TITLES: Record<Top100Kind, string> = { films: 'Top 100 film Marvel', series: 'Top 100 serie TV Marvel' };

// Posizioni della Top 100 di un tipo, già nell'ordine del server, con voto MARVEList e numero di votanti
export const top100Items = (rankings: Rankings, byId: Map<number, MediaItem>, kind: Top100Kind): TopListItem[] =>
  (rankings.top100 ?? [])
    .filter(t => (t.type ?? byId.get(t.mediaId)?.type) === TOP100_TYPES[kind])
    .flatMap(t => {
      const media = byId.get(t.mediaId);
      return media ? [{
        media,
        detail: <><strong className="top-vote">★ {t.average.toFixed(1).replace('.', ',')}</strong> · {t.count === 1 ? '1 voto' : `${t.count} voti`}</>,
      }] : [];
    })
    .map((item, i) => ({ ...item, rank: i + 1 }));
