import spiderMan from './spider-man.json';
import spiderManImg from '../../assets/comics/spider-man.jpg';
import ironMan from './iron-man.json';
import ironManImg from '../../assets/comics/iron-man.webp';
import captainAmerica from './captain-america.json';
import captainAmericaImg from '../../assets/comics/captain-america.webp';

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

export interface ComicGroup {
  id: string;
  name: string;
  image: string;
  badge: [string, string];
}

export interface ComicCharacter {
  id: string;
  group: string;
  guide: ComicGuide;
  image: string;
  theme: { accent: string; accentRgb: string; glow: string; badge: [string, string] };
}

export const COMIC_CHARACTERS: ComicCharacter[] = [
  {
    id: 'spider-man',
    group: 'spider-man',
    guide: spiderMan,
    image: spiderManImg,
    theme: { accent: '#e62429', accentRgb: '230, 36, 41', glow: 'rgba(30, 91, 214, 0.6)', badge: ['#e62429', '#1e5bd6'] },
  },
  {
    id: 'iron-man',
    group: 'iron-man',
    guide: ironMan,
    image: ironManImg,
    theme: { accent: '#e8a317', accentRgb: '232, 163, 23', glow: 'rgba(196, 22, 28, 0.6)', badge: ['#b3121a', '#f2b705'] },
  },
  {
    id: 'captain-america',
    group: 'captain-america',
    guide: captainAmerica,
    image: captainAmericaImg,
    theme: { accent: '#2f6fd6', accentRgb: '47, 111, 214', glow: 'rgba(214, 40, 40, 0.55)', badge: ['#1f4fa3', '#d62828'] },
  },
];

export const COMIC_GROUPS: ComicGroup[] = [
  { id: 'spider-man', name: 'Spider-Man', image: spiderManImg, badge: ['#e62429', '#1e5bd6'] },
  { id: 'iron-man', name: 'Iron Man', image: ironManImg, badge: ['#b3121a', '#f2b705'] },
  { id: 'captain-america', name: 'Capitan America', image: captainAmericaImg, badge: ['#1f4fa3', '#d62828'] },
];

export const comicKey = (characterId: string, entry: ComicEntry) => `${characterId}-${entry.posizione}`;

const COMICS_PREVIEW_EMAILS = ['marvelist.app@gmail.com'];

export const canSeeComics = (email?: string | null) => !!email && COMICS_PREVIEW_EMAILS.includes(email.toLowerCase());
