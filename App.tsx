import React, { useState, useEffect, useRef } from 'react';
import Background from './components/Background.tsx';
import ChatHistorySidebar from './components/ChatHistorySidebar.tsx';
import MessageBubble from './components/MessageBubble.tsx';
import ChatInput from './components/ChatInput.tsx';
import LoginScreen from './components/LoginScreen.tsx';
import { LiveConversation } from './components/LiveConversation.tsx';
import { LoadingScreen } from './components/LoadingScreen.tsx';
import { Message, Conversation } from './types.ts';
import { sendMessageToPhoenixStream } from './geminiService.ts';
import { useAuth } from './src/lib/AuthContext.tsx';
import { 
  subscribeToConversations, 
  subscribeToMessages, 
  createConversation, 
  addMessageToFirestore,
  deleteConversationFromFirestore,
  togglePinConversation 
} from './src/lib/FirebaseService.ts';
import { MoreVertical, Share2, Trash2, Pin, Check } from 'lucide-react';

const SUGGESTIONS = [
  { icon: "💡", text: "Brainstorm creative ideas for a new project" },
  { icon: "🧾", text: "Generate a professional invoice for Roy Groups company" },
  { icon: "📝", text: "Help me draft a professional email" },
  { icon: "🚀", text: "Suggest ways to improve my productivity" }
];

const App: React.FC = () => {
  const { user, loading: authLoading, signOut } = useAuth();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [currentConvId, setCurrentConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isLiveOpen, setIsLiveOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);
  
  const scrollRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const currentConversation = conversations.find(c => c.id === currentConvId);

  // Close menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Subscribe to conversations
  useEffect(() => {
    if (user) {
      const unsubscribe = subscribeToConversations(user.uid, (convs) => {
        setConversations(convs);
        if (convs.length > 0 && !currentConvId) {
          setCurrentConvId(convs[0].id);
        }
      });
      return () => unsubscribe();
    }
  }, [user]);

  // Subscribe to messages
  useEffect(() => {
    if (user && currentConvId) {
      const unsubscribe = subscribeToMessages(user.uid, currentConvId, (msgs) => {
        setMessages(msgs);
      });
      return () => unsubscribe();
    } else {
      setMessages([]);
    }
  }, [user, currentConvId]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isLoading]);

  const handleNewChat = () => {
    setCurrentConvId(null);
    setMessages([]);
    setError(null);
  };

  const handleSelectConv = (id: string) => {
    if (id !== currentConvId) {
      setCurrentConvId(id);
      setError(null);
    }
  };

  const handleDeleteConv = async (id: string) => {
    if (!user) return;
    if (!confirm("Are you sure you want to delete this chat?")) return;
    try {
      await deleteConversationFromFirestore(user.uid, id);
      if (currentConvId === id) {
        setCurrentConvId(null);
        setMessages([]);
      }
      setIsMenuOpen(false);
    } catch (err) {
      console.error("Delete error", err);
    }
  };

  const handleTogglePin = async () => {
    if (!user || !currentConvId) return;
    const isPinned = currentConversation?.isPinned || false;
    try {
      await togglePinConversation(user.uid, currentConvId, isPinned);
      setIsMenuOpen(false);
    } catch (err) {
      console.error("Pin error", err);
    }
  };

  const handleShare = async () => {
    if (!messages.length) return;
    
    const chatText = messages.map(m => `${m.role.toUpperCase()}: ${m.content}`).join('\n\n');
    try {
      await navigator.clipboard.writeText(chatText);
      setShareCopied(true);
      setTimeout(() => setShareCopied(false), 2000);
    } catch (err) {
      console.error("Share error", err);
    }
  };

  const handleWhatsAppShare = () => {
    if (!messages.length) return;
    
    const chatText = messages.map(m => `${m.role.toUpperCase()}: ${m.content}`).join('\n\n');
    const encodedText = encodeURIComponent(chatText);
    window.open(`https://wa.me/?text=${encodedText}`, '_blank');
    setIsMenuOpen(false);
  };

  const onSendMessage = async (content: string, images: string[] = []) => {
    if (!user || isLoading) return;
    
    let activeId = currentConvId;
    
    setIsLoading(true);
    setError(null);

    try {
      if (!activeId) {
        const title = content ? (content.slice(0, 30) + (content.length > 30 ? "..." : "")) : "New Image Conversation";
        const newConv = await createConversation(user.uid, title);
        activeId = newConv.id;
        setCurrentConvId(activeId);
      }

      // 1. Save user message to Firestore
      const userMessage = {
        role: 'user' as const,
        content,
        images,
        timestamp: Date.now()
      };
      await addMessageToFirestore(user.uid, activeId, userMessage);

      // 2. Start AI streaming
      const stream = sendMessageToPhoenixStream(content, messages, images);
      
      let fullResponseText = '';
      // We'll manage the AI reply locally while streaming, then save it once done
      // Or we could save it chunk by chunk, but that's expensive.
      // Better: Create a local placeholder for the UI while streaming.
      
      const aiMessageId = "temp-ai-" + Date.now();
      const aiMessagePlaceholder: Message = {
        id: aiMessageId,
        role: 'assistant',
        content: '',
        timestamp: Date.now()
      };

      setMessages(prev => [...prev, aiMessagePlaceholder]);

      for await (const chunk of stream) {
        fullResponseText += chunk;
        setMessages(prev => prev.map(m => 
          m.id === aiMessageId ? { ...m, content: fullResponseText } : m
        ));
      }

      // 3. Save final AI message to Firestore
      await addMessageToFirestore(user.uid, activeId, {
        role: 'assistant',
        content: fullResponseText,
        timestamp: Date.now()
      });

    } catch (err: any) {
      console.error(err);
      
      let displayError = "I had a bit of trouble connecting to the network. Please try again.";
      
      if (err.message?.includes('ST_ERROR_QUOTA')) {
        displayError = err.message.replace('ST_ERROR_QUOTA: ', '');
      } else if (err.message?.includes('ST_ERROR_SAFETY')) {
        displayError = err.message.replace('ST_ERROR_SAFETY: ', '');
      } else if (err.message?.includes('ST_ERROR_NETWORK')) {
        displayError = err.message.replace('ST_ERROR_NETWORK: ', '');
      } else if (err.message?.includes('ST_ERROR_GENERIC')) {
        displayError = "I encountered an error while processing your request. Please try again.";
      }
      
      setError(displayError);
    } finally {
      setIsLoading(false);
    }
  };

  if (authLoading) return <LoadingScreen />;
  if (!user) return <LoginScreen />;

  return (
    <div className="fixed inset-0 flex overflow-hidden bg-[#0a0a0a] text-gray-100 font-inter selection:bg-blue-500/30">
      <Background />
      
      <ChatHistorySidebar 
        conversations={conversations}
        currentId={currentConvId}
        user={user}
        onSelect={handleSelectConv}
        onDelete={handleDeleteConv}
        onNewChat={handleNewChat}
        onSignOut={signOut}
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
      />

      <LiveConversation isOpen={isLiveOpen} onClose={() => setIsLiveOpen(false)} />

      <main className="flex-1 flex flex-col relative lg:ml-72 transition-all duration-300 h-full">
        <header className="h-[64px] flex-shrink-0 flex items-center justify-between px-4 md:px-6 bg-[#0a0a0a]/60 backdrop-blur-xl border-b border-white/5 z-30">
          <div className="flex items-center">
            <button 
              onClick={() => setIsSidebarOpen(true)}
              className="p-2 text-gray-400 hover:text-white transition-colors rounded-lg mr-4 lg:hidden"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="18" x2="21" y2="18"/></svg>
            </button>
            <div className="flex items-center space-x-3 md:space-x-5">
              <span className="text-base md:text-lg font-bold tracking-tight text-white">Phoenix AI</span>
              <button 
                onClick={() => setIsLiveOpen(true)}
                className="flex items-center space-x-2 px-3 py-1 bg-white/5 hover:bg-white/10 rounded-full border border-white/10 transition-all text-[10px] font-bold tracking-widest group"
              >
                <div className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-pulse group-hover:scale-125 transition-all"></div>
                <span className="text-gray-300 uppercase tracking-tighter">PRO</span>
              </button>
            </div>
          </div>

          <div className="flex items-center space-x-3 md:space-x-6">
            {currentConvId && (
              <div className="relative" ref={menuRef}>
                <button 
                  onClick={() => setIsMenuOpen(!isMenuOpen)}
                  className="p-2.5 text-gray-400 hover:text-white active:scale-95 transition-all rounded-xl bg-white/5 border border-white/10 shadow-sm ml-2"
                >
                  <MoreVertical size={22} />
                </button>

                {isMenuOpen && (
                  <div className="absolute right-0 mt-2 w-48 bg-[#121212] border border-white/10 rounded-xl shadow-2xl z-50 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200">
                    <div className="p-1.5 flex flex-col space-y-1">
                      <button 
                        onClick={handleShare}
                        className="flex items-center space-x-3 px-3 py-2 text-sm text-gray-300 hover:bg-white/10 rounded-lg transition-colors w-full text-left"
                      >
                        {shareCopied ? <Check size={16} className="text-green-500" /> : <Share2 size={16} />}
                        <span>{shareCopied ? 'Copied!' : 'Copy Text'}</span>
                      </button>

                      <button 
                        onClick={handleWhatsAppShare}
                        className="flex items-center space-x-3 px-3 py-2 text-sm text-gray-300 hover:bg-white/10 rounded-lg transition-colors w-full text-left"
                      >
                        <svg className="w-4 h-4 text-[#25D366] fill-current" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                          <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.414 0 .018 5.393 0 12.03a11.794 11.794 0 001.574 5.961L0 24l6.128-1.608a11.774 11.774 0 005.915 1.598h.005c6.637 0 12.032-5.395 12.035-12.033a11.763 11.763 0 00-3.487-8.487z"/>
                        </svg>
                        <span>WhatsApp Chat</span>
                      </button>
                      
                      <button 
                        onClick={handleTogglePin}
                        className="flex items-center space-x-3 px-3 py-2 text-sm text-gray-300 hover:bg-white/10 rounded-lg transition-colors w-full text-left"
                      >
                        <Pin size={16} className={currentConversation?.isPinned ? 'fill-current text-blue-400' : ''} />
                        <span>{currentConversation?.isPinned ? 'Unpin' : 'Pin Chat'}</span>
                      </button>

                      <div className="h-px bg-white/5 my-1" />

                      <button 
                        onClick={() => handleDeleteConv(currentConvId)}
                        className="flex items-center space-x-3 px-3 py-2 text-sm text-red-400 hover:bg-red-500/10 rounded-lg transition-colors w-full text-left"
                      >
                        <Trash2 size={16} />
                        <span>Delete Chat</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </header>

        <div 
          ref={scrollRef}
          className="flex-1 overflow-y-auto px-3 md:px-8 py-6 md:py-8 space-y-2 scroll-smooth"
        >
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center max-w-2xl mx-auto text-center space-y-8 animate-in fade-in zoom-in duration-700">
              <div className="space-y-3">
                <h1 className="text-2xl md:text-3xl font-bold text-white tracking-tight">How can I help you, {user.displayName?.split(' ')[0]}?</h1>
                <p className="text-gray-400 text-lg font-normal italic opacity-80">"Your intelligence companion is ready."</p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 w-full max-w-xl">
                {SUGGESTIONS.map((s, i) => (
                  <button 
                    key={i}
                    onClick={() => onSendMessage(s.text)}
                    className="flex items-center space-x-3 p-4 bg-white/5 hover:bg-white/10 border border-white/10 rounded-2xl transition-all group text-left shadow-lg hover:shadow-white/5"
                  >
                    <span className="text-xl group-hover:scale-110 transition-transform">{s.icon}</span>
                    <span className="text-sm font-semibold text-gray-300 leading-tight">{s.text}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="max-w-3xl mx-auto w-full">
              {messages.map((msg) => (
                <MessageBubble key={msg.id} message={msg} />
              ))}
              {error && (
                <div className="flex justify-center mb-8">
                  <div className="px-4 py-2 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-sm font-medium">
                    {error}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="p-3 md:p-8 max-w-3xl mx-auto w-full relative z-20">
          <ChatInput onSendMessage={onSendMessage} isLoading={isLoading} />
          <p className="text-[10px] text-gray-600 text-center mt-3 font-bold tracking-widest uppercase opacity-60">
            Phoenix AI by Roy Groups company.
          </p>
        </div>
      </main>
    </div>
  );
};

export default App;