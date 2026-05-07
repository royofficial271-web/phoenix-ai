import React, { useState, useRef, useEffect } from 'react';
import { IWindow } from '../types.ts';

interface ChatInputProps {
  onSendMessage: (content: string, images?: string[]) => void;
  isLoading: boolean;
}

const ChatInput: React.FC<ChatInputProps> = ({ onSendMessage, isLoading }) => {
  const [content, setContent] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef<any>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []) as File[];
    if (files.length === 0) return;

    if (images.length + files.length > 10) {
      alert("You can only upload up to 10 images at a time.");
      return;
    }

    files.forEach((file: File) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        setImages(prev => [...prev, reader.result as string]);
      };
      reader.readAsDataURL(file);
    });
    
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const removeImage = (index: number) => {
    setImages(prev => prev.filter((_, i) => i !== index));
  };

  useEffect(() => {
    const CustomWindow = window as unknown as IWindow;
    const SpeechRecognition = CustomWindow.SpeechRecognition || CustomWindow.webkitSpeechRecognition;

    if (SpeechRecognition) {
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.continuous = false;
      recognitionRef.current.interimResults = false;
      recognitionRef.current.lang = 'en-US';

      recognitionRef.current.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        setContent(prev => (prev ? `${prev} ${transcript}` : transcript));
        setIsListening(false);
      };

      recognitionRef.current.onerror = (event: any) => {
        console.error('Speech recognition error:', event.error);
        setIsListening(false);
      };

      recognitionRef.current.onend = () => {
        setIsListening(false);
      };
    }
  }, []);

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 200)}px`;
    }
  }, [content]);

  const handleSend = () => {
    if ((content.trim() || images.length > 0) && !isLoading) {
      onSendMessage(content.trim(), images);
      setContent('');
      setImages([]);
    }
  };

  const toggleVoice = () => {
    if (isListening) {
      recognitionRef.current?.stop();
    } else {
      setIsListening(true);
      recognitionRef.current?.start();
    }
  };

  return (
    <div className="relative group w-full space-y-4">
      {images.length > 0 && (
        <div className="flex flex-wrap gap-2 animate-in fade-in slide-in-from-bottom-2 duration-300">
          {images.map((img, i) => (
            <div key={i} className="relative group/img">
              <img 
                src={img} 
                alt="Upload preview" 
                className="w-16 h-16 object-cover rounded-xl border border-white/10 shadow-lg"
              />
              <button 
                onClick={() => removeImage(i)}
                className="absolute -top-1.5 -right-1.5 bg-blue-500 text-white rounded-full p-0.5 shadow-lg opacity-0 group-hover/img:opacity-100 transition-opacity"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
              </button>
            </div>
          ))}
          <button 
            onClick={() => fileInputRef.current?.click()}
            className="w-16 h-16 flex items-center justify-center bg-white/5 border border-dashed border-white/20 rounded-xl hover:bg-white/10 transition-colors text-gray-500"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          </button>
        </div>
      )}

      <div className="bg-[#1a1a1a] rounded-[24px] p-2 flex items-end border border-white/10 shadow-2xl focus-within:border-white/30 transition-all duration-300">
        <input 
          type="file" 
          ref={fileInputRef} 
          className="hidden" 
          accept="image/*" 
          multiple 
          onChange={handleImageUpload}
        />
        
        <div className="pb-1 pl-1">
          <button 
            onClick={() => fileInputRef.current?.click()}
            className="p-2.5 text-gray-400 hover:text-white hover:bg-white/5 rounded-full transition-all"
            title="Upload images (max 10)"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="3" width="18" height="18" rx="2" ry="2"/>
              <circle cx="8.5" cy="8.5" r="1.5"/>
              <polyline points="21 15 16 10 5 21"/>
            </svg>
          </button>
        </div>

        <div className="flex-1 flex items-center px-1 md:px-2 mb-1">
          <textarea
            ref={textareaRef}
            rows={1}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            onKeyDown={(e) => {
              // Standard newline behavior for Enter is already handled by textarea
              // If we want to allow a shortcut to send, we could add one here,
              // but the user's request is specifically about not sending on Enter.
            }}
            placeholder="Ask Phoenix anything..."
            className="bg-transparent border-none focus:ring-0 text-gray-100 placeholder-gray-500 w-full resize-none py-2 md:py-3 text-[15px] md:text-[16px] font-medium outline-none max-h-[200px] overflow-y-auto"
            disabled={isLoading}
            style={{ lineHeight: '1.5' }}
          />
        </div>
        
        <div className="flex items-center space-x-2 pb-1 pr-1">
          <button 
            onClick={toggleVoice}
            className={`p-2.5 rounded-full transition-all duration-300 ${
              isListening ? 'text-white bg-blue-600 shadow-lg scale-110' : 'text-gray-400 hover:text-white hover:bg-white/5'
            }`}
            title="Voice input"
            disabled={isLoading}
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/>
              <path d="M19 10v2a7 7 0 0 1-14 0v-2"/>
              <line x1="12" y1="19" x2="12" y2="22"/>
            </svg>
          </button>

          <button
            onClick={handleSend}
            disabled={(!content.trim() && images.length === 0) || isLoading}
            className={`p-2.5 rounded-xl transition-all duration-300 flex items-center justify-center ${
              (!content.trim() && images.length === 0) || isLoading
                ? 'text-gray-600 bg-white/5'
                : 'bg-white text-black hover:bg-gray-200 active:scale-90 shadow-lg'
            }`}
          >
            {isLoading ? (
              <div className="w-5 h-5 border-2 border-black/30 border-t-black rounded-full animate-spin"></div>
            ) : (
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="m5 12 7-7 7 7"/><path d="M12 19V5"/>
              </svg>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ChatInput;