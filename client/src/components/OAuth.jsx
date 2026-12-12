import { GoogleAuthProvider, getAuth, signInWithPopup } from 'firebase/auth';
import { app } from '../firebase';
import { useDispatch } from 'react-redux';
import { signInSuccess } from '../redux/user/userSlice';
import { useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { FcGoogle } from 'react-icons/fc';
import { mergeGuestSaved } from '../utils/savedListings';

/* eslint-disable react/prop-types */
function OAuth({ onError, redirectTo = '/profile' }) {
    const dispatch = useDispatch();
    const navigate = useNavigate();
    const [loading, setLoading] = useState(false);
    const handleGoogleClick = async() => {
        try {
            setLoading(true);
            const provider = new GoogleAuthProvider();
            const auth = getAuth(app);

            const result = await signInWithPopup(auth, provider);
            const idToken = await result.user.getIdToken();
            
            const res = await fetch('/api/auth/google', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ idToken }),
            })
            const data = await res.json();
            if (!res.ok) throw new Error(data.message || 'Google sign-in failed');
            dispatch(signInSuccess(await mergeGuestSaved(data)));
            navigate(redirectTo);
            
        } catch (error) {
            if (error.code !== 'auth/popup-closed-by-user') onError?.('Google sign-in could not be completed. Please try again.');
        } finally {
            setLoading(false);
        }
    }
  return (
    <button onClick={handleGoogleClick} type='button' className='button auth-google' disabled={loading}><FcGoogle /> {loading ? 'Connecting to Google...' : 'Continue with Google'}</button>
  )
}

export default OAuth
