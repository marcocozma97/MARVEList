import { api } from './api';

export interface ComicProgressEntry { comicKey: string; percent: number; readLater: boolean }
export interface ComicState { items: ComicProgressEntry[]; badge: string | null }

export const comicService = {
  getState: async (): Promise<ComicState> => (await api.get('/comics/progress')).data,

  update: async (comicKey: string, change: { percent?: number; readLater?: boolean }): Promise<ComicState> =>
    (await api.put(`/comics/progress/${comicKey}`, change)).data,

  setBadge: async (character: string | null): Promise<ComicState> => (await api.put('/comics/badge', { character })).data,
};
