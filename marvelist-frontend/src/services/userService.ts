import { api } from './api';
import type { VisionOrder } from '../utils/ordering';

export interface UserProfile {
  id: number;
  name: string;
  surname: string;
  email: string;
  nickname: string;
  avatar: string | null;
  followers: number;
  following: number;
  nicknameChosen: boolean;
  nicknameChangeableFrom: string | null;
  official?: boolean;
  privacyAccepted?: boolean; // ha accettato la versione attuale dell'informativa sulla privacy
}

// Contatore degli utenti, solo per l'account ufficiale
export interface UserStats {
  active: number;
  pending: number;
  watching: number;
}

export interface UserCard {
  id: number;
  nickname: string;
  avatar: string | null;
  followedByMe: boolean;
  me: boolean;
}

export interface PublicList {
  id: number;
  name: string;
  background: string | null;
  visionOrder: VisionOrder;
  startDate: string;
  endDate: string;
  mediaIds: number[];
}

export interface PublicProfile {
  id: number;
  nickname: string;
  avatar: string | null;
  followers: number;
  following: number;
  followedByMe: boolean;
  me: boolean;
  visible: boolean;
  rankTitle: string | null;
  rankTone: string | null;
  moviesSeen: number;
  seriesSeen: number;
  minutesWatched: number;
  favoriteIds: number[];
  watchingIds: number[];
  lists: PublicList[];
}

export interface FollowState {
  following: boolean;
  followers: number;
}

export interface PendingUser { id: number; name: string; surname: string; email: string; knownDomain: boolean; lastMailAt: string | null }

export interface TopTenEntry { mediaId: number; rating: number }
export interface TopTenTie { rating: number; slots: number; mediaIds: number[]; confirmed: boolean }
export interface TopTen { items: TopTenEntry[]; needsConfirmation: boolean; ties: TopTenTie[] }
export interface TopTens { films: TopTen; series: TopTen; needsConfirmation: boolean }
export type TopTenKind = 'films' | 'series';

export const userService = {
  getPendingUsers: async (): Promise<PendingUser[]> => (await api.get('/users/me/pending-users')).data,

  activatePendingUser: async (id: number): Promise<void> => { await api.post(`/users/me/pending-users/${id}/activate`); },

  deletePendingUser: async (id: number): Promise<void> => { await api.delete(`/users/me/pending-users/${id}`); },

  activatePendingUsers: async (ids: number[]): Promise<number> => (await api.post('/users/me/pending-users/activate', { ids })).data.count,

  deletePendingUsers: async (ids: number[]): Promise<number> => (await api.post('/users/me/pending-users/delete', { ids })).data.count,

  getTopTen: async (): Promise<TopTens> => (await api.get('/users/me/top-ten')).data,

  confirmTopTen: async (order: number[]): Promise<TopTens> => (await api.put('/users/me/top-ten', { order })).data,

  getMe: async (): Promise<UserProfile> => {
    const response = await api.get('/users/me');
    return response.data;
  },

  updateMe: async (data: { nickname?: string; avatar?: string }): Promise<UserProfile> => {
    const response = await api.put('/users/me', data);
    return response.data;
  },

  // Accetta la versione attuale dell'informativa sulla privacy
  acceptPrivacy: async (): Promise<UserProfile> => (await api.post('/users/me/privacy')).data,

  // Restituisce un nuovo token: le sessioni aperte prima del cambio vengono chiuse
  changePassword: async (currentPassword: string, newPassword: string): Promise<string> =>
    (await api.put('/users/me/password', { currentPassword, newPassword })).data.token,

  getStats: async (): Promise<UserStats> => (await api.get('/users/me/stats')).data,

  isNicknameAvailable: async (name: string): Promise<boolean> =>
    (await api.get('/users/nickname-available', { params: { name } })).data.available,

  getPublic: async (id: number): Promise<PublicProfile> => (await api.get(`/users/${id}`)).data,

  followers: async (id: number): Promise<UserCard[]> => (await api.get(`/users/${id}/followers`)).data,

  following: async (id: number): Promise<UserCard[]> => (await api.get(`/users/${id}/following`)).data,

  search: async (q: string): Promise<UserCard[]> => (await api.get('/users/search', { params: { q } })).data,

  follow: async (id: number): Promise<FollowState> => (await api.post(`/users/${id}/follow`)).data,

  unfollow: async (id: number): Promise<FollowState> => (await api.delete(`/users/${id}/follow`)).data
};
