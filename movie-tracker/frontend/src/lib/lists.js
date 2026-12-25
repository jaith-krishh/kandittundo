import { useSyncExternalStore } from 'react';
import * as api from '../api';
import { useData } from './useData';

// Goes up with every change to a list, so every view of the lists loads again
let version = 0;
const listeners = new Set();
const subscribe = (listener) => { listeners.add(listener); return () => listeners.delete(listener); };
const thenRefresh = (request) => async (...args) => {
  const result = await request(...args);
  version++;
  listeners.forEach(listener => listener());
  return result;
};

export const createList = thenRefresh((body) => api.createList(body));
export const updateList = thenRefresh((id, body) => api.updateList(id, body));
export const addToList = thenRefresh((id, movie) => api.addToList(id, movie));
export const removeFromList = thenRefresh((id, movie) => api.removeFromList(id, movie));

const useVersion = () => useSyncExternalStore(subscribe, () => version);
export const useLists = () => useData('lists', api.getLists, useVersion());
export const useList = (id) => useData(`list:${id}`, () => api.getList(id), useVersion());

export const shareUrl = (list) => `${window.location.origin}/list/${list.shareId}`;
export const titleCount = (n) => `${n} ${n === 1 ? 'title' : 'titles'}`;
