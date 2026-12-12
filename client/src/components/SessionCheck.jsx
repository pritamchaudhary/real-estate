import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { signInSuccess, signOutUserSuccess } from '../redux/user/userSlice';

export default function SessionCheck() {
  const userId = useSelector((state) => state.user.currentUser?._id);
  const dispatch = useDispatch();
  useEffect(() => {
    if (!userId) return;
    const controller = new AbortController();
    fetch('/api/auth/session', { signal: controller.signal })
      .then(async (response) => {
        if (response.status === 401 || response.status === 403) { dispatch(signOutUserSuccess()); return; }
        if (response.ok) dispatch(signInSuccess(await response.json()));
      })
      .catch(() => {});
    return () => controller.abort();
  }, [userId, dispatch]);
  return null;
}
