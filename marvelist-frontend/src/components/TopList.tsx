import { Link } from 'react-router-dom';
import type { MediaItem } from '../services/mediaService';
import { getPosterUrl } from '../utils/poster';
import PosterFallback from './PosterFallback';
import { showFullTitle } from '../utils/fullTitle';

export const TopPoster = ({ media, size = 'w342' }: { media: MediaItem; size?: string }) => {
  const url = getPosterUrl(media.posterPath, size);
  return url
    ? <img src={url} alt="" loading="lazy" className="cm-poster-img" />
    : <PosterFallback title={media.title} className="cm-poster-img" />;
};

export interface TopListItem { media: MediaItem; detail: React.ReactNode; rank?: number }

// grid: tutte le locandine a griglia invece della riga a scorrimento; more: ultima card vuota che apre la classifica intera
const TopList = ({ items, empty, label, size = 0, grid = false, more }: {
  items: TopListItem[]; empty: React.ReactNode; label: string; size?: number; grid?: boolean; more?: { to: string; label: string };
}) => (
  items.length === 0 ? <div className="empty-box">{empty}</div> : (
    <ol className={`release-row top-row-list ${grid ? 'top-grid' : ''}`} aria-label={label}>
      {items.map(({ media, detail, rank: position }, i) => {
        const rank = position ?? i + 1;
        return (
        <li key={media.id}>
          <Link to={`/media/${media.id}`} className="release-card top-card" aria-label={`${rank}° posto: ${media.title}`} onMouseEnter={showFullTitle}>
            <span className="top-card-poster">
              <TopPoster media={media} />
              <span className={`top-card-rank ${rank <= 3 ? 'is-podium' : ''} ${rank >= 100 ? 'is-long' : ''}`} aria-hidden="true">{rank}</span>
            </span>
            <span className="release-title" data-clamp>{media.title}</span>
            <span className="top-detail">{detail}</span>
          </Link>
        </li>
        );
      })}
      {Array.from({ length: Math.max(0, size - items.length) }, (_, k) => items.length + k + 1).map(rank => (
        <li key={`free-${rank}`}>
          <div className="release-card top-card is-free" aria-label={`${rank}° posto: libero`}>
            <span className="top-card-poster">
              <span className="cm-poster-img top-card-free" />
              <span className={`top-card-rank ${rank <= 3 ? 'is-podium' : ''}`} aria-hidden="true">{rank}</span>
            </span>
            <span className="release-title">Posto libero</span>
            <span className="top-detail">Vota un titolo</span>
          </div>
        </li>
      ))}
      {more && (
        <li>
          <Link to={more.to} className="release-card top-card top-card-more">
            <span className="top-card-poster">
              <span className="cm-poster-img top-card-free top-card-more-poster">
                <span className="top-card-more-icon" aria-hidden="true">→</span>
              </span>
            </span>
            <span className="release-title">Continua a vedere</span>
            <span className="top-detail">{more.label}</span>
          </Link>
        </li>
      )}
    </ol>
  )
);

export default TopList;
