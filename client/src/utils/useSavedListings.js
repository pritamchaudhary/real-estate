import { useCallback, useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { setSavedListing } from '../redux/user/userSlice';
import { guestSavedChangedEvent, guestSavedKey, readGuestSaved } from './savedListings';

export function useSavedListings() {
  const currentUser = useSelector((state) => state.user.currentUser);
  const dispatch = useDispatch();
  const [guestIds, setGuestIds] = useState(readGuestSaved);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    const sync = () => setGuestIds(readGuestSaved());
    window.addEventListener('storage', sync);
    window.addEventListener(guestSavedChangedEvent, sync);
    return () => { window.removeEventListener('storage', sync); window.removeEventListener(guestSavedChangedEvent, sync); };
  }, []);
  const savedIds = currentUser ? (currentUser.savedListingIds || []) : guestIds;
  const toggleSaved = useCallback(async (id) => {
    if (pending || !/^[a-f\d]{24}$/i.test(id)) return;
    setError('');
    if (!currentUser) {
      try {
        const current = readGuestSaved();
        const next = current.includes(id) ? current.filter((item) => item !== id) : [id, ...current].slice(0, 100);
        localStorage.setItem(guestSavedKey, JSON.stringify(next));
        window.dispatchEvent(new Event(guestSavedChangedEvent));
      } catch { setError('Could not save this home on this device.'); }
      return;
    }
    const saved = !(currentUser.savedListingIds || []).includes(id);
    setPending(true);
    try {
      const response = await fetch('/api/user/saved/' + id, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ saved }),
      });
      if (!response.ok) throw new Error(response.status === 401 || response.status === 403 ? 'Your session has expired. Sign in again to save homes.' : 'Could not update this saved home. Try again.');
      dispatch(setSavedListing({ id, saved }));
    } catch (cause) { setError(cause.message); }
    finally { setPending(false); }
  }, [currentUser, dispatch, pending]);
  return { savedIds, toggleSaved, pending, error, isGuest: !currentUser };
}
