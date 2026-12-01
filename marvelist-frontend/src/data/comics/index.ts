import spiderMan from './spider-man.json';
import spiderManImg from '../../assets/comics/spider-man.jpg';

export interface ComicEntry {
  posizione: number;
  fase: string;
  titolo_italiano: string;
  titolo_originale: string;
  autori: string[];
  formato_consigliato: string;
  livello_difficolta: string;
  conoscenze_pregresse_richieste: boolean;
  perche_leggerlo: string;
  copertina?: string;
}

export interface ComicGuide {
  personaggio: string;
  nome_reale: string;
  guida_lettura: ComicEntry[];
}

export interface ComicCharacter {
  id: string;
  guide: ComicGuide;
  image: string;
  theme: { accent: string; accentRgb: string; glow: string; badge: [string, string] };
}

export const COMIC_CHARACTERS: ComicCharacter[] = [
  {
    id: 'spider-man',
    guide: spiderMan,
    image: spiderManImg,
    theme: { accent: '#e62429', accentRgb: '230, 36, 41', glow: 'rgba(30, 91, 214, 0.6)', badge: ['#e62429', '#1e5bd6'] },
  },
];

export const comicKey = (characterId: string, entry: ComicEntry) => `${characterId}-${entry.posizione}`;

const COMICS_PREVIEW_EMAILS = ['marvelist.app@gmail.com'];

export const canSeeComics = (email?: string | null) => !!email && COMICS_PREVIEW_EMAILS.includes(email.toLowerCase());
