import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';

export const LoadingScreen: React.FC = () => {
  const [show, setShow] = useState(true);
  const [text, setText] = useState('Initializing Phoenix AI');

  useEffect(() => {
    const texts = [
      'Initializing Phoenix AI',
      'Establishing Neural Links',
      'Intelligence Redefined',
      'Ready'
    ];
    let currentIndex = 0;
    
    const interval = setInterval(() => {
      currentIndex++;
      if (currentIndex < texts.length) {
        setText(texts[currentIndex]);
      } else {
        clearInterval(interval);
        setTimeout(() => setShow(false), 800);
      }
    }, 1200);

    return () => clearInterval(interval);
  }, []);

  return (
    <AnimatePresence>
      {show && (
        <motion.div
           initial={{ opacity: 1 }}
           exit={{ opacity: 0 }}
           transition={{ duration: 1, ease: "easeInOut" }}
           className="fixed inset-0 z-[9999] bg-[#0a0a0a] flex flex-col items-center justify-center overflow-hidden"
        >
          {/* Background Glows */}
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-blue-500/10 blur-[120px] rounded-full animate-pulse"></div>
          
          <div className="relative flex flex-col items-center">
            {/* Animated Ring */}
            <motion.div
              animate={{ 
                rotate: 360,
                scale: [1, 1.05, 1],
              }}
              transition={{ 
                rotate: { duration: 4, repeat: Infinity, ease: "linear" },
                scale: { duration: 2, repeat: Infinity, ease: "easeInOut" }
              }}
              className="w-32 h-32 border-2 border-white/5 border-t-blue-500 border-r-blue-500/30 rounded-full mb-12 shadow-[0_0_50px_rgba(59,130,246,0.3)]"
            />

            {/* Status Text */}
            <motion.div
              key={text}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="flex flex-col items-center space-y-4"
            >
              <h2 className="text-sm font-bold tracking-[0.4em] text-white uppercase italic">Phoenix AI</h2>
              <p className="text-[11px] font-medium text-gray-500 tracking-widest uppercase">{text}...</p>
            </motion.div>
          </div>

          {/* Bottom Branding */}
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 1 }}
            className="absolute bottom-12"
          >
            <p className="text-[9px] text-gray-700 font-bold tracking-[0.3em] uppercase">Intelligence Redefined</p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
