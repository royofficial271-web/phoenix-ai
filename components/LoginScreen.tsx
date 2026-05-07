import React, { useState } from 'react';
import { useAuth } from '../src/lib/AuthContext';
import { motion, AnimatePresence } from 'motion/react';
import Background from './Background';

const LoginScreen: React.FC = () => {
  const { signIn } = useAuth();
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSignIn = async () => {
    if (isSigningIn) return;
    
    setIsSigningIn(true);
    setError(null);
    try {
      await signIn();
    } catch (err: any) {
      console.error(err);
      if (err.message?.includes('ST_STORAGE_ERROR')) {
        setError(err.message.replace('ST_STORAGE_ERROR: ', ''));
      } else if (err.code === 'auth/network-request-failed') {
        setError('Network error: If you are in a preview iframe, try opening the app in a new tab.');
      } else if (err.code === 'auth/unauthorized-domain') {
        setError('Unauthorized Domain: Please add this domain to your Firebase Console under Authentication > Settings > Authorized domains.');
      } else if (err.code === 'auth/cancelled-popup-request' || err.code === 'auth/popup-closed-by-user') {
        setError('Sign-in cancelled. Please try again.');
      } else {
        setError(err.message || 'An unexpected error occurred during sign-in.');
      }
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleOpenInNewTab = () => {
    window.open(window.location.href, '_blank');
  };

  return (
    <div className="fixed inset-0 z-[100] bg-[#0a0a0a] flex items-center justify-center overflow-hidden font-inter">
      <Background />
      
      <div className="relative z-10 w-full max-w-md px-6 text-center">
        <motion.div
           initial={{ opacity: 0, y: 20 }}
           animate={{ opacity: 1, y: 0 }}
           transition={{ duration: 0.8, ease: "easeOut" }}
           className="space-y-8"
        >
          {/* Logo/Icon */}
          <div className="flex justify-center">
            <div className="w-20 h-20 bg-blue-500/10 rounded-3xl border border-blue-500/20 flex items-center justify-center shadow-[0_0_40px_rgba(59,130,246,0.15)]">
              <span className="text-3xl">🔥</span>
            </div>
          </div>

          <div className="space-y-3">
            <h1 className="text-3xl font-black text-white tracking-tight uppercase italic">Phoenix AI</h1>
            <p className="text-gray-400 text-lg font-medium tracking-wide">Intelligence Redefined.</p>
          </div>

          <div className="pt-8 space-y-4">
            <AnimatePresence>
              {error && (
                <motion.div 
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="space-y-4"
                >
                  <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-4 text-xs font-bold text-red-400 tracking-wider uppercase leading-relaxed">
                    {error}
                  </div>
                  
                  <button
                    onClick={handleOpenInNewTab}
                    className="w-full py-3 bg-blue-500/10 border border-blue-500/20 rounded-xl text-xs font-bold text-blue-400 tracking-wider uppercase hover:bg-blue-500/20 transition-all"
                  >
                    Open in New Tab
                  </button>
                </motion.div>
              )}
            </AnimatePresence>

            <button
              onClick={handleSignIn}
              disabled={isSigningIn}
              className={`w-full flex items-center justify-center space-x-3 bg-white text-black hover:bg-gray-200 py-4 rounded-2xl font-bold transition-all transform active:scale-95 shadow-xl ${isSigningIn ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              {isSigningIn ? (
                <div className="flex items-center space-x-2">
                  <div className="w-4 h-4 border-2 border-black/20 border-t-black rounded-full animate-spin"></div>
                  <span>Signing in...</span>
                </div>
              ) : (
                <>
                  <svg className="w-5 h-5" viewBox="0 0 24 24">
                    <path
                      fill="currentColor"
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    />
                    <path
                      fill="currentColor"
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    />
                    <path
                      fill="currentColor"
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                    />
                    <path
                      fill="currentColor"
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                    />
                  </svg>
                  <span>Continue with Google</span>
                </>
              )}
            </button>
          </div>

          <p className="text-[10px] text-gray-600 font-bold tracking-[0.2em] uppercase pt-4">
            Secured by Firebase Authentication
          </p>
        </motion.div>
      </div>
    </div>
  );
};

export default LoginScreen;
