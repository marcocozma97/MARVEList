import { useSyncExternalStore } from 'react';

// Utenti online in questo momento: lo aggiorna la barra in alto a ogni controllo delle notifiche (una volta al minuto),
// così la pagina Community legge lo stesso numero senza altre richieste al server
let online: number | null = null;
const listeners = new Set<() => void>();

export const setOnlineUsers = (value: number | null) => {
  if (value === online) return;
  online = value;
  listeners.forEach(listener => listener());
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};

export const useOnlineUsers = () => useSyncExternalStore(subscribe, () => online);

export const onlineText = (count: number) => (count <= 1 ? "Sei l'unico online ora" : `${count} utenti online ora`);
