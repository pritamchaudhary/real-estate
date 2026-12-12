import { initializeApp } from "firebase/app";

// Firebase is used only for Google sign-in. Images are uploaded through the API to Cloudinary.
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: "real-estate-ccd60.firebaseapp.com",
  projectId: "real-estate-ccd60",
  messagingSenderId: "808990322337",
  appId: "1:808990322337:web:4feaf33a57dbe11598cae0"
};

export const app = initializeApp(firebaseConfig);
