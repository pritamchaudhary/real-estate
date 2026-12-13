import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { signInSuccess, signOutUserSuccess } from '../redux/user/userSlice';
import { useLocation, useNavigate } from 'react-router-dom';
import { mergeGuestSaved } from '../utils/savedListings';

export default function SessionCheck() {
  const userId = useSelector((state) => state.user.currentUser?._id);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  useEffect(() => {
    if (!userId) return;
    const controller = new AbortController();
    fetch('/api/auth/session', { signal: controller.signal })
      .then(async (response) => {
        if (response.status === 401 || response.status === 403) {
          if (['/profile', '/create-listing'].includes(location.pathname) || location.pathname.startsWith('/update-listing/')) {
            navigate('/sign-in', { state: { from: location.pathname + location.search, sessionExpired: true }, replace: true });
          }
          dispatch(signOutUserSuccess());
          return;
        }
        if (response.ok) dispatch(signInSuccess(await mergeGuestSaved(await response.json())));
      })
      .catch(() => {});
    return () => controller.abort();
  }, [userId, dispatch, navigate, location.pathname, location.search]);
  return null;
}
