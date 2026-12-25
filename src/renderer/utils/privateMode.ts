import { useSyncExternalStore } from 'react';

const { ipcRenderer } = window.require('electron');

// Main owns the flag, since it's where every recording IPC is turned away.
let on = false;
const listeners = new Set<() => void>();
const set = (value: unknown) => {
  on = value === true;
  listeners.forEach(l => l());
};
ipcRenderer
  .invoke('get-private-mode')
  .then(set)
  .catch(() => undefined);
ipcRenderer.on('private-mode', (_e: unknown, value: unknown) => set(value));

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const usePrivateMode = (): boolean => useSyncExternalStore(subscribe, () => on);

export const setPrivateMode = (value: boolean): void => ipcRenderer.send('set-private-mode', value);
