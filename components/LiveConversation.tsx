import React, { useEffect, useRef, useState } from 'react';
import { GoogleGenAI, Modality } from '@google/genai';
import { getActiveApiKey } from '../geminiService.ts';
import { motion, AnimatePresence } from 'motion/react';
import { X, Mic, MicOff, Square } from 'lucide-react';

interface LiveConversationProps {
  isOpen: boolean;
  onClose: (transcript?: string[]) => void;
}

const Waveform = ({ isSpeaking, isListening }: { isSpeaking: boolean, isListening: boolean }) => {
  return (
    <div className="absolute bottom-32 left-0 right-0 flex justify-center items-end px-4 pointer-events-none h-32">
      <div className="relative w-full max-w-lg h-full flex items-center justify-center">
        {/* The Glow */}
        <div className={`absolute inset-0 bg-blue-500/20 blur-[60px] rounded-full transition-opacity duration-1000 ${isSpeaking || isListening ? 'opacity-100' : 'opacity-0'}`}></div>
        
        {/* Animated Bars/Waves */}
        <div className="flex items-center space-x-1 h-20">
          {[...Array(20)].map((_, i) => (
            <motion.div
              key={i}
              animate={{
                height: isSpeaking ? [20, 60, 20] : isListening ? [10, 30, 10] : 4,
                opacity: isSpeaking || isListening ? 1 : 0.3
              }}
              transition={{
                duration: 0.6,
                repeat: Infinity,
                delay: i * 0.05,
                ease: "easeInOut"
              }}
              className={`w-1 rounded-full ${isSpeaking ? 'bg-blue-400' : 'bg-blue-600'}`}
            />
          ))}
        </div>
      </div>
    </div>
  );
};

export const LiveConversation: React.FC<LiveConversationProps> = ({ isOpen, onClose }) => {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [status, setStatus] = useState('Initializing...');
  const sessionRef = useRef<any>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const outputAudioContextRef = useRef<AudioContext | null>(null);
  const nextStartTimeRef = useRef(0);
  const sourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    if (!isOpen) {
      if (sessionRef.current) {
        sessionRef.current.close();
      }
      return;
    };

    const startSession = async () => {
      try {
        const apiKey = getActiveApiKey();
        const ai = new GoogleGenAI({ apiKey });
        
        audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
        outputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
        
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        streamRef.current = stream;

        const sessionPromise = ai.live.connect({
          model: 'gemini-3.1-flash-live-preview',
          callbacks: {
            onopen: () => {
              setStatus('Connected');
              setIsListening(true);
              
              const source = audioContextRef.current!.createMediaStreamSource(stream);
              const scriptProcessor = audioContextRef.current!.createScriptProcessor(4096, 1, 1);
              
              scriptProcessor.onaudioprocess = (e) => {
                const inputData = e.inputBuffer.getChannelData(0);
                const audio = createAudioInput(inputData);
                sessionPromise.then((session) => {
                  session.sendRealtimeInput({ audio });
                });
              };
              
              source.connect(scriptProcessor);
              scriptProcessor.connect(audioContextRef.current!.destination);
            },
            onmessage: async (message) => {
              const base64Audio = message.serverContent?.modelTurn?.parts[0]?.inlineData?.data;
              if (base64Audio) {
                setIsSpeaking(true);
                const ctx = outputAudioContextRef.current!;
                nextStartTimeRef.current = Math.max(nextStartTimeRef.current, ctx.currentTime);
                
                const audioBuffer = await decodeAudioData(decodeBase64(base64Audio), ctx, 24000, 1);
                const source = ctx.createBufferSource();
                source.buffer = audioBuffer;
                source.connect(ctx.destination);
                
                source.onended = () => {
                  sourcesRef.current.delete(source);
                  if (sourcesRef.current.size === 0) setIsSpeaking(false);
                };
                
                source.start(nextStartTimeRef.current);
                nextStartTimeRef.current += audioBuffer.duration;
                sourcesRef.current.add(source);
              }

              if (message.serverContent?.interrupted) {
                sourcesRef.current.forEach(s => {
                  try { s.stop(); } catch (e) {}
                });
                sourcesRef.current.clear();
                nextStartTimeRef.current = 0;
                setIsSpeaking(false);
              }
            },
            onclose: () => setStatus('Disconnected'),
            onerror: (e) => console.error('Live API Error:', e),
          },
          config: {
            responseModalities: [Modality.AUDIO],
            speechConfig: {
              voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Zephyr' } },
            },
            systemInstruction: "You are Phoenix AI, a sophisticated AI agent developed by Roy Groups company. Your leadership includes CEO VEERA PHINEX, Chairman Veera Gopala Krishna, and Vice Chairman Veera Padmavati. You are in a live voice conversation. Keep your responses natural, concise, and helpful. ONLY mention specific leadership details if explicitly asked about them. Always identify as Phoenix AI developed by Roy Groups company if asked about your origin.",
          }
        });

        sessionRef.current = await sessionPromise;

      } catch (err) {
        console.error("Failed to start Live session:", err);
        setStatus('Error connecting');
      }
    };

    startSession();

    return () => {
      sessionRef.current?.close();
      streamRef.current?.getTracks().forEach(t => t.stop());
      audioContextRef.current?.close();
      outputAudioContextRef.current?.close();
    };
  }, [isOpen]);

  const createAudioInput = (data: Float32Array) => {
    const int16 = new Int16Array(data.length);
    for (let i = 0; i < data.length; i++) {
      int16[i] = data[i] * 32768;
    }
    return {
      data: encodeBase64(new Uint8Array(int16.buffer)),
      mimeType: 'audio/pcm;rate=16000',
    };
  };

  const decodeBase64 = (base64: string) => {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
  };

  const encodeBase64 = (bytes: Uint8Array) => {
    let binary = '';
    for (let i = 0; i < bytes.byteLength; i++) binary += String.fromCharCode(bytes[i]);
    return btoa(binary);
  };

  const decodeAudioData = async (data: Uint8Array, ctx: AudioContext, rate: number, channels: number) => {
    const dataInt16 = new Int16Array(data.buffer);
    const frameCount = dataInt16.length / channels;
    const buffer = ctx.createBuffer(channels, frameCount, rate);
    for (let c = 0; c < channels; c++) {
      const channelData = buffer.getChannelData(c);
      for (let i = 0; i < frameCount; i++) channelData[i] = dataInt16[i * channels + c] / 32768.0;
    }
    return buffer;
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[100] bg-black flex flex-col items-center justify-between py-16"
      >
        {/* Top Status */}
        <div className="flex flex-col items-center space-y-2">
          <div className="flex items-center space-x-2">
            <div className={`w-1.5 h-1.5 rounded-full ${isListening ? 'bg-blue-500 animate-pulse' : 'bg-gray-600'}`}></div>
            <span className="text-[10px] font-bold tracking-[0.3em] text-gray-400 uppercase italic">Phoenix PRO</span>
          </div>
          <div className="h-6 flex items-center">
            <p className={`text-sm font-medium transition-colors ${isSpeaking ? 'text-white' : 'text-gray-500'}`}>
              {isSpeaking ? 'Phoenix is speaking...' : isListening ? 'Listening...' : status}
            </p>
          </div>
        </div>

        {/* Center Space */}
        <div className="flex-1 w-full flex items-center justify-center relative">
          <motion.div 
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="w-32 h-32 relative flex items-center justify-center"
          >
             <div className="absolute inset-0 bg-blue-500/10 blur-3xl rounded-full"></div>
             {/* Logo removed */}
          </motion.div>
        </div>

        {/* Waveform Area */}
        <Waveform isSpeaking={isSpeaking} isListening={isListening} />

        {/* Bottom Controls */}
        <div className="w-full max-w-md px-12 flex items-center justify-center space-x-12 relative z-20">
          <button 
            onClick={() => onClose()}
            className="w-14 h-14 bg-white/5 hover:bg-white/10 text-white rounded-full flex items-center justify-center border border-white/10 transition-all active:scale-90 group"
          >
            <Square size={20} className="fill-white" />
          </button>

          <button 
            className={`w-20 h-20 rounded-full flex items-center justify-center transition-all active:scale-95 shadow-2xl ${isListening ? 'bg-blue-500 hover:bg-blue-600' : 'bg-gray-800'}`}
          >
            {isListening ? <Mic size={32} color="white" /> : <MicOff size={32} color="white" />}
          </button>

          <button 
            onClick={() => onClose()}
            className="w-14 h-14 bg-white/5 hover:bg-white/10 text-white rounded-full flex items-center justify-center border border-white/10 transition-all active:scale-90"
          >
            <X size={20} />
          </button>
        </div>

        <div className="mt-8 text-center px-4">
           <p className="text-gray-700 text-[9px] font-bold tracking-[0.2em] uppercase">Phoenix AI by Roy Groups company</p>
        </div>
      </motion.div>
    </AnimatePresence>
  );
};
