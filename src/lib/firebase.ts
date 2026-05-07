import { initializeApp } from 'firebase/app';
import { 
  initializeAuth,
  GoogleAuthProvider, 
  signInWithPopup, 
  signOut,
  browserLocalPersistence,
  indexedDBLocalPersistence,
  browserPopupRedirectResolver
} from 'firebase/auth';
import { getFirestore, doc, getDocFromServer } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

// Initialize auth explicitly with persistence and resolver for better iframe support
export const auth = initializeAuth(app, {
  persistence: [indexedDBLocalPersistence, browserLocalPersistence],
  popupRedirectResolver: browserPopupRedirectResolver
});

export const googleProvider = new GoogleAuthProvider();

// Add custom parameters to handle the cross-origin flow better
googleProvider.setCustomParameters({
  prompt: 'select_account'
});

export const signInWithGoogle = async () => {
  try {
    return await signInWithPopup(auth, googleProvider);
  } catch (error: any) {
    console.error("Firebase Sign-in Error:", error);
    
    // Check for the "missing initial state" error specifically
    if (error.message?.includes('missing initial state') || error.code === 'auth/internal-error') {
      throw new Error('ST_STORAGE_ERROR: Firebase storage is blocked in this iframe. Please open Phoenix AI in a new tab to sign in safely.');
    }
    
    throw error;
  }
};

export const logout = () => signOut(auth);

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    console.log("Firebase connection successful");
  } catch (error: any) {
    if (error.code === 'permission-denied') {
      console.log("Firebase connection successful (Rules active)");
      return;
    }
    
    console.error("Firebase connection test failed:", error);
    if (error.message?.includes('the client is offline')) {
      console.error("Please check your Firebase configuration or network. If you are in an iframe, try opening the app in a new tab.");
    }
  }
}

testConnection();
