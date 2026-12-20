import { useEffect, useState } from 'react';
import { mediaService, PROGRESS_CHANGED_EVENT, type MediaItem, type MediaProgress } from '../services/mediaService';

// Stato di visione dell'utente condiviso da Timeline e Road To: catalogo, visti, preferiti, "guarda dopo", progressi
export const useWatchState = () => {
  const [mediaList, setMediaList] = useState<MediaItem[]>([]);
  const [seenItems, setSeenItems] = useState<number[]>([]);
  const [favoriteItems, setFavoriteItems] = useState<number[]>([]);
  const [watchLaterItems, setWatchLaterItems] = useState<number[]>([]);
  const [seenBeforeItems, setSeenBeforeItems] = useState<number[]>([]);
  const [progressById, setProgressById] = useState<Record<number, MediaProgress>>({});
  const [bulkPhase, setBulkPhase] = useState<string | null>(null); // fase in aggiornamento
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      try {
        // I dati personali falliscono se non si è loggati
        const [mediaData, seenData, favData, laterData, progressData, seenBeforeData] = await Promise.all([
          mediaService.getAllMedia(),
          mediaService.getSeenIds().catch((): number[] => []),
          mediaService.getFavorites().catch((): number[] => []),
          mediaService.getWatchLater().catch((): number[] => []),
          mediaService.getAllProgress().catch((): MediaProgress[] => []),
          mediaService.getSeenBefore().catch((): number[] => [])
        ]);
        setMediaList(mediaData);
        setSeenItems(seenData);
        setFavoriteItems(favData);
        setWatchLaterItems(laterData);
        setSeenBeforeItems(seenBeforeData);
        setProgressById(Object.fromEntries(progressData.map(p => [p.mediaId, p])));
      } catch (err) {
        console.error('Errore nel recupero del catalogo', err);
        setError('Impossibile contattare i database Stark. Protocolli offline.');
      } finally {
        setIsLoading(false);
      }
    };
    load();
  }, []);

  useEffect(() => {
    const refresh = () => {
      Promise.all([mediaService.getSeenIds(), mediaService.getAllProgress()])
        .then(([seen, progress]) => {
          setSeenItems(seen);
          setProgressById(Object.fromEntries(progress.map(p => [p.mediaId, p])));
        })
        .catch(() => {});
    };
    window.addEventListener(PROGRESS_CHANGED_EVENT, refresh);
    return () => window.removeEventListener(PROGRESS_CHANGED_EVENT, refresh);
  }, []);

  const toggleIn = (list: number[], id: number) => list.includes(id) ? list.filter(item => item !== id) : [...list, id];

  const applyProgress = (list: MediaProgress[]) => setProgressById(prev => {
    const next = { ...prev };
    list.forEach(p => { next[p.mediaId] = p; });
    return next;
  });

  const setSeenCount = (id: number, change: (count: number) => number) => setProgressById(prev => {
    const current = prev[id];
    return current ? { ...prev, [id]: { ...current, seenCount: change(current.seenCount ?? (current.seen ? 1 : 0)) } } : prev;
  });

  const toggleSeen = async (id: number) => {
    const willBeSeen = !seenItems.includes(id);
    setSeenItems(prev => toggleIn(prev, id));
    setSeenCount(id, () => (willBeSeen ? 1 : 0));
    try {
      applyProgress([await mediaService.toggleSeen(id)]);
    } catch {
      setSeenItems(prev => toggleIn(prev, id));
      mediaService.getProgress(id).then(p => applyProgress([p])).catch(() => {});
    }
  };

  // "Rivisto": una visione in più o in meno di un titolo già visto
  const rewatch = async (id: number, delta: 1 | -1) => {
    setSeenCount(id, count => Math.max(1, count + delta));
    try {
      applyProgress([await mediaService.rewatch(id, delta)]);
    } catch {
      mediaService.getProgress(id).then(p => applyProgress([p])).catch(() => {});
    }
  };

  const toggleFavorite = async (id: number) => {
    setFavoriteItems(prev => toggleIn(prev, id));
    try {
      await mediaService.toggleFavorite(id);
    } catch {
      setFavoriteItems(prev => toggleIn(prev, id));
    }
  };

  // Presa visione dell'intera fase: se è tutto visto la azzera (voti e preferiti restano)
  const toggleSeenPhase = async (phase: string, items: MediaItem[]) => {
    const ids = items.map(m => m.id);
    const markSeen = !ids.every(id => seenItems.includes(id));
    const previous = seenItems;
    setBulkPhase(phase);
    setSeenItems(prev => markSeen ? [...new Set([...prev, ...ids])] : prev.filter(id => !ids.includes(id)));
    try {
      applyProgress(await mediaService.setSeenBulk(ids, markSeen));
    } catch {
      setSeenItems(previous);
    } finally {
      setBulkPhase(null);
    }
  };

  // "Rivista" l'intera fase: una visione in più o in meno a ogni titolo
  const rewatchPhase = async (phase: string, items: MediaItem[], delta: 1 | -1) => {
    const ids = items.map(m => m.id);
    setBulkPhase(phase);
    ids.forEach(id => setSeenCount(id, count => Math.max(1, count + delta)));
    try {
      applyProgress(await mediaService.rewatchBulk(ids, delta));
    } catch {
      mediaService.getAllProgress().then(applyProgress).catch(() => {});
    } finally {
      setBulkPhase(null);
    }
  };

  // "Guarda dopo" non ancora visto: il titolo resta visibile ma non conta nel completamento della fase
  const isSkipped = (id: number) => watchLaterItems.includes(id) && !seenItems.includes(id);

  return { mediaList, seenItems, favoriteItems, watchLaterItems, seenBeforeItems, progressById, bulkPhase, isLoading, error, isSkipped, toggleSeen, rewatch, toggleFavorite, toggleSeenPhase, rewatchPhase };
};

export type WatchState = ReturnType<typeof useWatchState>;
