import React, { useState } from 'react';
import { Message } from '../types.ts';
import { Copy, Check } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import ReactMarkdown from 'react-markdown';

interface MessageBubbleProps {
  message: Message;
}

const MessageBubble: React.FC<MessageBubbleProps> = ({ message }) => {
  const [copied, setCopied] = useState(false);
  const isUser = message.role === 'user';
  const isProcessing = !isUser && !message.content;

  const handleCopy = () => {
    if (!message.content) return;
    navigator.clipboard.writeText(message.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={`flex w-full mb-10 ${isUser ? 'justify-end' : 'justify-start'}`}
    >
      <div className={`max-w-[85%] md:max-w-[80%] ${isUser ? 'ml-4 md:ml-12' : 'mr-4 md:mr-12'}`}>
        {!isUser && (
          <div className="flex items-center mb-4 space-x-2">
            <div className="w-6 h-6 bg-white/10 rounded-full border border-white/10 flex items-center justify-center">
              <div className="w-2 h-2 bg-blue-500 rounded-full animate-pulse" />
            </div>
            <span className="text-[11px] font-display font-bold uppercase tracking-wider text-gray-400">Phoenix AI</span>
          </div>
        )}
        
        <div className="group relative">
          <AnimatePresence mode="wait">
            {isProcessing ? (
              <motion.div 
                key="loader"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="flex items-center space-x-2 py-2"
              >
                {[0, 1, 2].map((i) => (
                  <motion.div
                    key={i}
                    animate={{
                      y: [-2, 2, -2],
                      opacity: [0.3, 1, 0.3],
                    }}
                    transition={{
                      duration: 1.2,
                      repeat: Infinity,
                      delay: i * 0.15,
                      ease: "easeInOut"
                    }}
                    className="w-1.5 h-1.5 bg-blue-500 rounded-full"
                  />
                ))}
              </motion.div>
            ) : (
              <motion.div
                key="content"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="relative space-y-4"
              >
                {message.images && message.images.length > 0 && (
                  <div className={`grid gap-3 ${message.images.length === 1 ? 'grid-cols-1' : message.images.length === 2 ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-3'} mb-6`}>
                    {message.images.map((img, i) => (
                      <img 
                        key={i} 
                        src={img} 
                        alt="Uploaded" 
                        className="w-full h-auto max-h-[400px] object-cover rounded-2xl border border-white/10 shadow-2xl transition-all hover:scale-[1.01] cursor-pointer"
                        onClick={() => window.open(img, '_blank')}
                      />
                    ))}
                  </div>
                )}
                
                <div className={`markdown-content break-words ${isUser ? 'text-gray-100' : 'text-gray-200'} text-[15px] md:text-base`}>
                  <ReactMarkdown>{message.content}</ReactMarkdown>
                </div>
                
                {!isUser && message.content && (
                  <div className="pt-2 flex items-center justify-start opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                    <button
                      onClick={handleCopy}
                      className="p-2 rounded-full hover:bg-white/5 text-gray-500 hover:text-white transition-all border border-transparent hover:border-white/10"
                      title="Copy message"
                    >
                      {copied ? <Check size={14} className="text-green-500" /> : <Copy size={14} />}
                    </button>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </motion.div>
  );
};

export default MessageBubble;
