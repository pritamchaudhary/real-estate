import { useCallback, useEffect, useState } from 'react';

const key = 'pritam-estate:saved-listings';
const changedEvent = 'pritam-estate:saved-changed';
const readSaved = () => {
  try {
    const value = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(value) ? value.filter((id) => typeof id === 'string') : [];
  } catch { return []; }
};

export function useSavedListings() {
  const [savedIds, setSavedIds] = useState(readSaved);
  useEffect(() => {
    const sync = () => setSavedIds(readSaved());
    window.addEventListener('storage', sync);
    window.addEventListener(changedEvent, sync);
    return () => { window.removeEventListener('storage', sync); window.removeEventListener(changedEvent, sync); };
  }, []);
  const toggleSaved = useCallback((id) => {
    const current = readSaved();
    const next = current.includes(id) ? current.filter((item) => item !== id) : [id, ...current].slice(0, 100);
    localStorage.setItem(key, JSON.stringify(next));
    window.dispatchEvent(new Event(changedEvent));
  }, []);
  return { savedIds, toggleSaved };
}
