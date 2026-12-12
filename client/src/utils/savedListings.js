export const guestSavedKey = 'pritam-estate:saved-listings';
export const guestSavedChangedEvent = 'pritam-estate:saved-changed';

export function readGuestSaved() {
  try {
    const value = JSON.parse(localStorage.getItem(guestSavedKey) || '[]');
    return Array.isArray(value) ? [...new Set(value.filter((id) => /^[a-f\d]{24}$/i.test(id)))].slice(0, 100) : [];
  } catch { return []; }
}

export async function mergeGuestSaved(user) {
  const ids = readGuestSaved();
  if (!ids.length) return user;
  try {
    const response = await fetch('/api/user/saved/import', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ids }),
    });
    if (!response.ok) return user;
    const savedListingIds = await response.json();
    localStorage.removeItem(guestSavedKey);
    window.dispatchEvent(new Event(guestSavedChangedEvent));
    return { ...user, savedListingIds };
  } catch { return user; }
}
