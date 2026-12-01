import struttura from './struttura.json';

export interface ComicEntry {
  posizione: number;
  fase?: string;
  titolo_italiano: string;
  titolo_originale?: string;
  autori?: string[];
  formato_consigliato?: string;
  livello_difficolta?: string;
  conoscenze_pregresse_richieste?: boolean;
  dipende_da_precedente?: boolean;
  perche_leggerlo?: string;
  perche_serve?: string;
  autore?: string;
  disegnatore?: string;
  anno?: number;
  numeri_originali?: string;
  tipologia?: string;
  cosa_imparerai?: string;
  prerequisiti?: string;
  copertina?: string;
}

export interface ComicGuide {
  id_card?: string;
  personaggio: string;
  nome_reale?: string;
  descrizione_breve_card?: string;
  cosa_leggere_prima?: (ComicEntry | string)[];
  guida_lettura: ComicEntry[];
}

export type EmblemType = 'letter' | 'shield' | 'reactor' | 'web' | 'x' | 'hammer' | 'hourglass' | 'claws' | 'mask';

export interface ComicEmblem {
  type: EmblemType;
  text?: string;
  shape?: 'circle' | 'hex' | 'diamond';
}

export interface ComicCard {
  id: string;
  category: string;
  name: string;
  planned: number;
  guide: ComicGuide | null;
  image: string | null;
  colors: [string, string];
  emblem: ComicEmblem;
}

export interface ComicCategory {
  id: string;
  name: string;
  description: string;
  glyph: string;
  colors: [string, string];
  cards: ComicCard[];
}

interface GuideFile extends Partial<ComicGuide> {
  soggetto?: string;
  fumetti?: ComicEntry[];
}

const guideFiles = import.meta.glob<GuideFile>('./guide/*.json', { eager: true, import: 'default' });

const toGuide = (file: GuideFile): ComicGuide => ({
  ...file,
  personaggio: file.personaggio ?? file.soggetto ?? '',
  guida_lettura: file.guida_lettura ?? file.fumetti ?? [],
});
const imageFiles = import.meta.glob<string>('../../assets/comics/*.{jpg,jpeg,png,webp}', { eager: true, import: 'default' });

const byFileName = <T>(files: Record<string, T>) =>
  Object.fromEntries(Object.entries(files).map(([path, value]) => [path.split('/').pop()!.replace(/\.[^.]+$/, ''), value]));

const GUIDES = Object.fromEntries(Object.entries(byFileName(guideFiles)).map(([id, file]) => [id, toGuide(file)]));
const IMAGES = byFileName(imageFiles);

const CATEGORY_STYLE: Record<string, { glyph: string; colors: [string, string] }> = {
  avengers: { glyph: 'A', colors: ['#c8102e', '#1c3f94'] },
  'spider-verse': { glyph: '✦', colors: ['#e62429', '#1e5bd6'] },
  mutanti: { glyph: 'X', colors: ['#f2b705', '#1d3c8f'] },
  'eroi-urbani': { glyph: '◆', colors: ['#9b0d14', '#2b2b2b'] },
  'cosmo-fantascienza': { glyph: '4', colors: ['#2f80ed', '#9b51e0'] },
  'grandi-villain': { glyph: '☠︎', colors: ['#2e7d32', '#6a1b9a'] },
  'grandi-eventi': { glyph: '∞', colors: ['#f2b705', '#7b1fa2'] },
};

const CARD_STYLE: Record<string, { colors: [string, string]; emblem: ComicEmblem }> = {
  'avengers-team': { colors: ['#c8102e', '#1c3f94'], emblem: { type: 'letter', text: 'A', shape: 'circle' } },
  'capitan-america-steve-rogers': { colors: ['#1f4fa3', '#d62828'], emblem: { type: 'shield', text: '★' } },
  'capitan-america-sam-wilson': { colors: ['#d62828', '#1f4fa3'], emblem: { type: 'shield', text: '★' } },
  'iron-man': { colors: ['#b3121a', '#f2b705'], emblem: { type: 'reactor' } },
  thor: { colors: ['#9fb4c7', '#1f4fa3'], emblem: { type: 'hammer' } },
  hulk: { colors: ['#2e9e44', '#6a1b9a'], emblem: { type: 'letter', text: 'H', shape: 'hex' } },
  'she-hulk': { colors: ['#43c463', '#8e24aa'], emblem: { type: 'letter', text: 'SH', shape: 'hex' } },
  'captain-marvel': { colors: ['#c8102e', '#f2b705'], emblem: { type: 'letter', text: '★', shape: 'circle' } },
  'ms-marvel': { colors: ['#1f4fa3', '#e53935'], emblem: { type: 'letter', text: 'K', shape: 'diamond' } },
  'moon-knight': { colors: ['#e8e8e8', '#3a3a46'], emblem: { type: 'letter', text: '☾', shape: 'circle' } },
  hawkeye: { colors: ['#7b1fa2', '#1a1a1a'], emblem: { type: 'shield', text: '' } },
  'black-panther': { colors: ['#8e5cf7', '#151515'], emblem: { type: 'claws' } },
  'black-widow': { colors: ['#e53935', '#111111'], emblem: { type: 'hourglass' } },
  'doctor-strange': { colors: ['#f39c12', '#16a085'], emblem: { type: 'letter', text: '✧', shape: 'circle' } },
  'scarlet-witch': { colors: ['#c2185b', '#4a0d1f'], emblem: { type: 'letter', text: 'W', shape: 'diamond' } },
  visione: { colors: ['#43a047', '#c62828'], emblem: { type: 'letter', text: 'V', shape: 'diamond' } },
  'spider-man-peter-parker': { colors: ['#e62429', '#1e5bd6'], emblem: { type: 'web' } },
  'spider-man-miles-morales': { colors: ['#e62429', '#151515'], emblem: { type: 'web' } },
  'spider-verse-eventi': { colors: ['#ff2e93', '#00d4ff'], emblem: { type: 'web' } },
  venom: { colors: ['#f5f5f5', '#0d0d0d'], emblem: { type: 'web' } },
  'nemici-spider-man': { colors: ['#4caf50', '#7b1fa2'], emblem: { type: 'letter', text: '6', shape: 'hex' } },
  'x-men-team': { colors: ['#f2b705', '#1d3c8f'], emblem: { type: 'x' } },
  wolverine: { colors: ['#f2b705', '#1d3c8f'], emblem: { type: 'claws' } },
  deadpool: { colors: ['#c62828', '#111111'], emblem: { type: 'mask' } },
  daredevil: { colors: ['#b71c1c', '#3e0a0a'], emblem: { type: 'letter', text: 'DD', shape: 'circle' } },
  punisher: { colors: ['#eeeeee', '#151515'], emblem: { type: 'letter', text: '☠︎', shape: 'circle' } },
  'jessica-jones': { colors: ['#8e24aa', '#1a1a2e'], emblem: { type: 'letter', text: 'JJ', shape: 'diamond' } },
  'luke-cage-iron-fist': { colors: ['#f2b705', '#2e7d32'], emblem: { type: 'letter', text: 'H4H', shape: 'hex' } },
  'fantastici-quattro': { colors: ['#1e88e5', '#eeeeee'], emblem: { type: 'letter', text: '4', shape: 'circle' } },
  'guardiani-della-galassia': { colors: ['#ff7043', '#26a69a'], emblem: { type: 'letter', text: 'G', shape: 'hex' } },
  'doctor-doom': { colors: ['#2e7d32', '#78909c'], emblem: { type: 'letter', text: 'D', shape: 'hex' } },
  thanos: { colors: ['#7b1fa2', '#f2b705'], emblem: { type: 'letter', text: 'T', shape: 'hex' } },
  loki: { colors: ['#2e7d32', '#f2b705'], emblem: { type: 'letter', text: 'L', shape: 'diamond' } },
  magneto: { colors: ['#c62828', '#6a1b9a'], emblem: { type: 'letter', text: 'M', shape: 'hex' } },
  'guanto-dell-infinito': { colors: ['#f2b705', '#7b1fa2'], emblem: { type: 'letter', text: '∞', shape: 'circle' } },
  'civil-war': { colors: ['#1f4fa3', '#c8102e'], emblem: { type: 'letter', text: 'VS', shape: 'diamond' } },
  'secret-wars-2015': { colors: ['#f2b705', '#1a237e'], emblem: { type: 'letter', text: 'SW', shape: 'hex' } },
  'house-of-m': { colors: ['#c2185b', '#f2b705'], emblem: { type: 'letter', text: 'M', shape: 'diamond' } },
  'secret-invasion': { colors: ['#43a047', '#4a148c'], emblem: { type: 'letter', text: 'SI', shape: 'hex' } },
  'planet-world-war-hulk': { colors: ['#2e9e44', '#b71c1c'], emblem: { type: 'letter', text: 'H', shape: 'circle' } },
  annihilation: { colors: ['#7b1fa2', '#ff9800'], emblem: { type: 'letter', text: 'A', shape: 'hex' } },
};

const FALLBACK_STYLE = { colors: ['#e62429', '#333333'] as [string, string], emblem: { type: 'letter', shape: 'circle' } as ComicEmblem };

const initials = (name: string) => name.replace(/\(.*\)/, '').trim().split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase();

export const COMIC_CATEGORIES: ComicCategory[] = struttura.categorie.map(cat => ({
  id: cat.id_categoria,
  name: cat.nome_categoria,
  description: cat.descrizione,
  ...(CATEGORY_STYLE[cat.id_categoria] ?? { glyph: '★', colors: FALLBACK_STYLE.colors }),
  cards: cat.sottocategorie.map(sub => {
    const style = CARD_STYLE[sub.id_card] ?? { ...FALLBACK_STYLE, emblem: { ...FALLBACK_STYLE.emblem, text: initials(sub.nome) } };
    return {
      id: sub.id_card,
      category: cat.id_categoria,
      name: sub.nome,
      planned: sub.numero_consigli_previsti,
      guide: GUIDES[sub.id_card] ?? null,
      image: IMAGES[sub.id_card] ?? null,
      ...style,
    };
  }),
}));

export const COMIC_CARDS: ComicCard[] = COMIC_CATEGORIES.flatMap(c => c.cards);

export const prereqEntry = (item: ComicEntry | string, index: number): ComicEntry =>
  typeof item === 'string' ? { posizione: index + 1, titolo_italiano: item } : { ...item, posizione: item.posizione ?? index + 1 };

export interface TrackedComic { key: string; entry: ComicEntry; prerequisite: boolean }

export const trackedComics = (card: ComicCard): TrackedComic[] => {
  if (!card.guide) return [];
  const before = (card.guide.cosa_leggere_prima ?? []).map((item, i) => ({ key: `${card.id}-prima-${i + 1}`, entry: prereqEntry(item, i), prerequisite: true }));
  const main = card.guide.guida_lettura.map(entry => ({ key: `${card.id}-${entry.posizione}`, entry, prerequisite: false }));
  return [...before, ...main];
};

export const hexToRgb = (hex: string) => {
  const value = hex.replace('#', '');
  const full = value.length === 3 ? value.split('').map(c => c + c).join('') : value;
  const n = parseInt(full, 16);
  return `${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}`;
};
