import { useNavigate } from 'react-router-dom';
import type { MediaItem } from '../services/mediaService';
import MediaPoster from './MediaPoster';
import SeenCircle from './SeenCircle';
import { isFullyOut, isUpcoming, releaseLabel } from '../utils/upcoming';
import { showFullTitle } from '../utils/fullTitle';

interface MediaCardProps {
  media: MediaItem;
  seen?: boolean;
  seenCount?: number; // volte in cui è stato visto: da 2 in su compare "x2" nel cerchio
  favorite?: boolean;
  watchLater?: boolean; // "Guarda dopo": bordo giallo attorno alla locandina
  seenBefore?: boolean;
  rating?: number | null;
  progress?: number | null; // 0-100, per la watchlist
  onToggleSeen?: () => void;
  onRewatch?: (delta: 1 | -1) => void;
  onToggleFavorite?: () => void;
}

// Card locandina in stile "vetro": titolo sopra la sfumatura, cuore a sinistra, cerchio visto a destra
const MediaCard = ({ media, seen = false, seenCount, favorite = false, watchLater = false, seenBefore = false, rating, progress, onToggleSeen, onRewatch, onToggleFavorite }: MediaCardProps) => {
  const navigate = useNavigate();
  const open = () => navigate(`/media/${media.id}`);
  // Titolo non ancora uscito: fascia "IN ARRIVO" e niente cerchio visto/barra di avanzamento
  const upcoming = isUpcoming(media);

  return (
    <article data-media-id={media.id} className={`media-card ${seen ? 'is-seen' : ''} ${upcoming ? 'is-upcoming' : ''} ${watchLater ? 'is-watch-later' : ''}`}>
      <button type="button" className="media-card-open" onClick={open} aria-label={`Apri ${media.title}`} onMouseEnter={showFullTitle}>
        <MediaPoster media={media} className="media-card-poster" />
        <span className="media-card-overlay" />
        {upcoming && (
          <span className="media-card-upcoming">
            <span className="media-card-upcoming-band">In arrivo</span>
            {/* Sotto la fascia: data precisa se TMDB la conosce, altrimenti l'anno */}
            <span className="media-card-upcoming-date">{releaseLabel(media)}</span>
          </span>
        )}
        <span className="media-card-content">
          {rating != null && <span className="media-card-rating">🛡 {String(rating).replace('.', ',')}</span>}
          {watchLater && <span className="media-card-later">{seenBefore ? 'Guarda dopo · già visto' : 'Guarda dopo'}</span>}
          <span className="media-card-title" data-clamp>{media.title}</span>
          <span className="media-card-meta">{media.type === 'FILM' ? 'Film' : 'Serie TV'} · {media.releaseYear}</span>
        </span>
      </button>

      {onToggleFavorite && (
        <button
          type="button"
          className={`favorite-circle ${favorite ? 'active' : ''}`}
          onClick={onToggleFavorite}
          aria-pressed={favorite}
          aria-label={favorite ? 'Rimuovi dai preferiti' : 'Aggiungi ai preferiti'}
          title={favorite ? 'Rimuovi dai preferiti' : 'Aggiungi ai preferiti'}
        >♥</button>
      )}

      {onToggleSeen && !upcoming && isFullyOut(media) && (
        <SeenCircle
          count={seen ? Math.max(1, seenCount ?? 1) : 0}
          onMarkSeen={onToggleSeen}
          onUnmark={onToggleSeen}
          onRewatch={delta => onRewatch?.(delta)}
          subject={media.type === 'FILM' ? 'il film' : 'la serie'}
          feminine={media.type !== 'FILM'}
        />
      )}

      {progress != null && !upcoming && (
        <span className="media-card-progress" aria-label={`Visto al ${progress}%`}>
          <span style={{ width: `${progress}%` }} />
        </span>
      )}
    </article>
  );
};

export default MediaCard;
