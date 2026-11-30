import { describe, expect, it } from 'vitest';
import type { MediaItem } from '../services/mediaService';
import { formatWatchTime, speakWatchTime } from './watchTime';
import { formatDuration } from './duration';
import { isValidEmail, isValidPassword } from './validation';
import { groupByChrono, groupByPhase, matchesVisionOrder, phaseRank } from './ordering';
import { computeRank } from './rank';
import { getProgressPercent, shortenOverview } from './progress';
import { availableFrom, isEpisodeOut, isFullyOut, isUpcoming } from './upcoming';

let nextId = 1;
const media = (overrides: Partial<MediaItem> = {}): MediaItem => ({
  id: nextId++,
  tmdbId: 0,
  title: 'Titolo',
  type: 'FILM',
  phase: 'Fase 1',
  visionOrder: 'MCU',
  posterPath: '',
  releaseYear: 2010,
  sortOrder: null,
  episodes: null,
  runtime: 120,
  upcoming: false,
  releaseDate: null,
  doomsday: null,
  tags: null,
  ...overrides,
});

describe('formatWatchTime', () => {
  it('mostra ore e minuti sotto le 24 ore', () => {
    expect(formatWatchTime(125)).toBe('2h 5m');
  });
  it('esattamente 24 ore restano ore', () => {
    expect(formatWatchTime(24 * 60)).toBe('24h');
  });
  it('oltre le 24 ore passa ai giorni', () => {
    expect(formatWatchTime(25 * 60)).toBe('1d 1h');
  });
  it('esattamente 30 giorni restano giorni', () => {
    expect(formatWatchTime(30 * 24 * 60)).toBe('30d');
  });
  it('oltre i 30 giorni passa ai mesi', () => {
    expect(formatWatchTime(2 * 30 * 24 * 60 + 3 * 24 * 60 + 4 * 60 + 5)).toBe('2mth 3d 4h 5m');
    expect(speakWatchTime(31 * 24 * 60)).toBe('1 mese 1 giorno');
  });
  it('zero minuti', () => {
    expect(formatWatchTime(0)).toBe('0m');
  });
  it('forma estesa per i lettori di schermo', () => {
    expect(speakWatchTime(25 * 60 + 1)).toBe('1 giorno 1 ora 1 minuto');
  });
});

describe('validazione registrazione', () => {
  it('email con dominio ed estensione', () => {
    expect(isValidEmail('tony@stark.it')).toBe(true);
    expect(isValidEmail('tony@stark')).toBe(false);
  });
  it('password di almeno 6 caratteri con un carattere speciale', () => {
    expect(isValidPassword('jarvis!')).toBe(true);
    expect(isValidPassword('jarvis1')).toBe(false);
    expect(isValidPassword('j!')).toBe(false);
  });
});

describe('ordine di visione', () => {
  it('Marvel Fan include MCU ma non GOD', () => {
    expect(matchesVisionOrder(media({ visionOrder: 'MCU' }), 'FAN')).toBe(true);
    expect(matchesVisionOrder(media({ visionOrder: 'GOD' }), 'FAN')).toBe(false);
    expect(matchesVisionOrder(media({ visionOrder: 'GOD' }), 'GOD')).toBe(true);
  });
  it('i Classici vengono prima della Fase 0 e le fasi sconosciute in fondo', () => {
    expect(phaseRank('Classici / Origini')).toBeLessThan(phaseRank('Fase 0'));
    expect(phaseRank('Fase 10')).toBeGreaterThan(phaseRank('Fase 2'));
    expect(phaseRank('Altro')).toBe(Number.MAX_SAFE_INTEGER);
  });
  it('raggruppa per fase rispettando sortOrder', () => {
    const groups = groupByPhase([
      media({ title: 'B', phase: 'Fase 2', sortOrder: 2 }),
      media({ title: 'A', phase: 'Fase 2', sortOrder: 1 }),
      media({ title: 'C', phase: 'Fase 1', sortOrder: 9 }),
    ]);
    expect([...groups.keys()]).toEqual(['Fase 1', 'Fase 2']);
    expect(groups.get('Fase 2')!.map(m => m.title)).toEqual(['A', 'B']);
  });
});

describe('grado del profilo', () => {
  it('senza titoli visti si parte da Recluta', () => {
    expect(computeRank([media()], []).title).toBe('Recluta S.H.I.E.L.D.');
  });
  it("tutto l'MCU visto rende Eroe", () => {
    const list = [media(), media()];
    expect(computeRank(list, list.map(m => m.id)).title).toBe('Eroe');
  });
  it('i titoli in arrivo non contano', () => {
    const released = media();
    const list = [released, media({ upcoming: true })];
    expect(computeRank(list, [released.id]).title).toBe('Eroe');
  });

  const mcu1 = media(), mcu2 = media();
  const fan1 = media({ visionOrder: 'FAN' }), fan2 = media({ visionOrder: 'FAN' });
  const god1 = media({ visionOrder: 'GOD' }), god2 = media({ visionOrder: 'GOD' });
  const all = [mcu1, mcu2, fan1, fan2, god1, god2];

  it('un titolo Marvel Fan senza MCU completo non rende Avenger', () => {
    // Metà MCU vista: il titolo Fan non conta finché l'MCU non è completo
    expect(computeRank(all, [mcu1.id, fan1.id]).title).toBe('Generale S.H.I.E.L.D.');
  });
  it('MCU completo e un titolo solo Marvel Fan rendono Avenger', () => {
    const moreFan = [1, 2, 3].map(() => media({ visionOrder: 'FAN' })); // 1 Fan visto su 5 = 20%
    expect(computeRank([...all, ...moreFan], [mcu1.id, mcu2.id, fan1.id]).title).toBe('Avenger');
  });
  it('un titolo Marvel GOD senza Marvel Fan completo non rende Solar Avenger', () => {
    expect(computeRank(all, [mcu1.id, mcu2.id, fan1.id, god1.id]).title).toBe('Avenger OG');
  });
  it('Marvel Fan completo e un titolo solo Marvel GOD rendono Solar Avenger', () => {
    const moreGod = [1, 2, 3].map(() => media({ visionOrder: 'GOD' })); // 1 GOD visto su 5 = 20%
    expect(computeRank([...all, ...moreGod], [mcu1.id, mcu2.id, fan1.id, fan2.id, god1.id]).title).toBe('Solar Avenger');
  });
  it("gradi intermedi dell'MCU al 25% e al 75%", () => {
    const list = [1, 2, 3, 4, 5, 6, 7, 8].map(() => media());
    const ids = list.map(m => m.id);
    expect(computeRank(list, ids.slice(0, 1)).title).toBe('Soldato S.H.I.E.L.D.');
    expect(computeRank(list, ids.slice(0, 2)).title).toBe('Colonnello S.H.I.E.L.D.');
    expect(computeRank(list, ids.slice(0, 4)).title).toBe('Generale S.H.I.E.L.D.');
    expect(computeRank(list, ids.slice(0, 6)).title).toBe('Capo S.H.I.E.L.D.');
    expect(computeRank(list, ids).title).toBe('Eroe');
  });
  it('gradi intermedi di Marvel Fan al 25% e al 75%', () => {
    const mcu = media();
    const fan = [1, 2, 3, 4].map(() => media({ visionOrder: 'FAN' }));
    const list = [mcu, ...fan];
    const seen = (n: number) => [mcu.id, ...fan.slice(0, n).map(m => m.id)];
    expect(computeRank(list, seen(1)).title).toBe('New Avenger');
    expect(computeRank(list, seen(2)).title).toBe('Avenger OG');
    expect(computeRank(list, seen(3)).title).toBe('Continent Avenger');
    expect(computeRank(list, seen(4)).title).toBe('Planet Avenger');
  });
  it('Marvel Fan completo senza titoli GOD resta Planet Avenger', () => {
    expect(computeRank(all, [mcu1.id, mcu2.id, fan1.id, fan2.id]).title).toBe('Planet Avenger');
  });
});

describe('avanzamento e trama', () => {
  it('percentuale di un film dai minuti visti', () => {
    const film = media({ runtime: 200 });
    expect(getProgressPercent(film, { mediaId: film.id, seen: false, favorite: false, inWatchlist: false, watchLater: false, rating: null, minutesWatched: 50, watchedEpisodes: [] })).toBe(25);
  });
  it('percentuale di una serie dagli episodi visti', () => {
    const serie = media({ type: 'SERIE_TV', episodes: 4, runtime: null });
    expect(getProgressPercent(serie, { mediaId: serie.id, seen: false, favorite: false, inWatchlist: false, watchLater: false, rating: null, minutesWatched: 0, watchedEpisodes: [1, 2, 3] })).toBe(75);
  });
  it('la trama breve si ferma a fine frase', () => {
    expect(shortenOverview('Prima frase. Seconda frase molto lunga.', 20)).toBe('Prima frase.');
  });
});

describe('titoli in arrivo', () => {
  it('senza data TMDB si assume il 31 dicembre', () => {
    expect(availableFrom(media({ upcoming: true, releaseYear: 2028 }))).toBe('2028-12-31');
    expect(availableFrom(media({ upcoming: false }))).toBeNull();
  });
});

describe('episodi in uscita', () => {
  const today = '2026-11-08';
  const season = (episodeAirDates: string | null, episodes = 4, extra: Partial<MediaItem> = {}) =>
    media({ type: 'SERIE_TV', runtime: null, episodes, episodeAirDates, ...extra });

  it('una stagione in arrivo si sblocca alla data di uscita', () => {
    expect(isUpcoming(media({ upcoming: true, releaseDate: '2026-11-09' }), today)).toBe(true);
    expect(isUpcoming(media({ upcoming: true, releaseDate: today }), today)).toBe(false);
  });

  it('gli episodi futuri non sono ancora disponibili', () => {
    const s = season('2026-10-25,2026-11-01,2026-11-08,2026-11-15');
    expect(isEpisodeOut(s, 3, today)).toBe(true);
    expect(isEpisodeOut(s, 4, today)).toBe(false);
    expect(isFullyOut(s, today)).toBe(false);
    expect(isFullyOut(s, '2026-11-15')).toBe(true);
  });

  it('senza date note tutti gli episodi di una stagione uscita sono disponibili', () => {
    expect(isEpisodeOut(season(null), 4, today)).toBe(true);
    expect(isEpisodeOut(season('2026-11-01,2026-11-15,', 3), 3, today)).toBe(false);
  });
});

describe('ordine cronologico della Timeline MCU', () => {
  it('ordina per posizione cronologica e raggruppa per epoca, con i titoli senza posizione in fondo', () => {
    const groups = groupByChrono([
      media({ title: 'Iron Man', phase: 'Fase 1', sortOrder: 1, chronoOrder: 3, chronoEra: "L'ascesa degli Avengers" }),
      media({ title: 'Captain Marvel', phase: 'Fase 3', sortOrder: 20, chronoOrder: 2, chronoEra: 'Le origini' }),
      media({ title: 'Senza posizione', phase: 'Fase 6', sortOrder: 50 }),
      media({ title: 'Captain America', phase: 'Fase 1', sortOrder: 5, chronoOrder: 1, chronoEra: 'Le origini' }),
    ]);
    expect([...groups.keys()]).toEqual(['Le origini', "L'ascesa degli Avengers", 'Altri universi']);
    expect(groups.get('Le origini')!.map(m => m.title)).toEqual(['Captain America', 'Captain Marvel']);
  });
});

describe('formatDuration', () => {
  it('resta in minuti fino a 59 e poi passa a ore e minuti', () => {
    expect(formatDuration(0)).toBe('0 min');
    expect(formatDuration(45)).toBe('45 min');
    expect(formatDuration(59)).toBe('59 min');
    expect(formatDuration(60)).toBe('1h0m');
    expect(formatDuration(73)).toBe('1h13m');
    expect(formatDuration(105)).toBe('1h45m');
    expect(formatDuration(181)).toBe('3h1m');
  });
});
